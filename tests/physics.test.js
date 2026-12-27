import test from 'node:test'
import assert from 'node:assert/strict'
import { PITCHES, ZONE, makePitch, evaluateSwing, releasePoint } from '../src/physics.js'
import { barrel } from '../src/practice.js'

function near(actual, expected, tolerance = 0.001) {
  assert.ok(Math.abs(actual - expected) < tolerance, actual + ' differs from ' + expected)
}

test('all presets reach their target continuously under drag', () => {
  assert.equal(new Set(PITCHES.map(p => p.id)).size, PITCHES.length)
  const target = { x: 7.5, y: -11 }
  for (const preset of PITCHES) {
    const p = makePitch({ ...preset, seed: 1, target })
    assert.ok(p.duration > 0.35 && p.duration < 0.85)
    assert.ok(p.plateMph < p.mph && p.plateMph > p.mph * 0.85)
    assert.deepEqual(p.position(0), p.release)
    let z = p.release.z
    for (let frame = 1; frame < 100; frame++) {
      const point = p.position(p.duration * frame / 100)
      assert.ok(point.z < z && point.z > 0)
      z = point.z
    }
    const before = p.position(p.duration - 1e-7)
    near(before.x, target.x)
    near(before.y, target.y)
    assert.deepEqual(p.position(p.duration), { ...target, z: 0 })
    assert.ok(p.position(p.duration + 0.02).z < 0)
  }
})

test('speed affects flight time, spin rate and direction affect break', () => {
  const p = makePitch()
  near(p.duration, 0.412, 0.01)
  assert.ok(makePitch({ mph: 85 }).duration > p.duration)
  near(p.breakY, 16.5, 1.5)
  assert.ok(p.breakX < 0)
  assert.ok(makePitch({ rpm: 3500 }).breakY > p.breakY)
  assert.ok(makePitch({ axis: 180 }).breakY < 0)
  assert.ok(makePitch({ id: 'sweeper' }).breakX > 12)
  assert.ok(makePitch({ id: 'sinker' }).breakX < -10)
  const unspun = makePitch({ rpm: 0 })
  near(unspun.breakX, 0)
  near(unspun.breakY, 0)
})

test('arm slot changes release and axis, handedness mirrors the whole path', () => {
  assert.ok(releasePoint('R', -30).y < 0)
  assert.ok(releasePoint('R', 90).y > releasePoint('R', 0).y)
  const low = makePitch({ armSlot: 0 })
  assert.equal(low.effectiveAxis, 290)
  assert.ok(low.breakX < makePitch().breakX)
  for (const armSlot of [-30, 0, 55, 90]) {
    const right = makePitch({ armSlot, hand: 'R' })
    const left = makePitch({ armSlot, hand: 'L' })
    near(left.breakX, -right.breakX)
    near(left.breakY, right.breakY)
    for (const t of [0, 0.1, 0.2, 0.4]) {
      near(left.position(t).x, -right.position(t).x)
      near(left.position(t).y, right.position(t).y)
    }
  }
})

test('extreme speed, arm slot and spin combinations still cross the chosen point', () => {
  for (const armSlot of [-30, 90]) {
    for (const mph of [45, 105]) {
      for (const axis of [0, 90, 180, 270]) {
        const p = makePitch({ armSlot, mph, rpm: 4000, axis, target: { x: 12, y: 18 } })
        const at = p.position(p.duration - 1e-7)
        near(at.x, 12)
        near(at.y, 18)
      }
    }
  }
})

test('knuckleballs vary by seed and are reproducible', () => {
  const flutter = seed => makePitch({ id: 'knuckleball', seed }).position(0.3)
  assert.deepEqual(flutter(23), flutter(23))
  assert.notDeepEqual(flutter(23), flutter(24))
})

test('a take uses ball radius against the strike zone, including its corners', () => {
  const take = (x, y) => evaluateSwing(makePitch({ target: { x, y } }))
  assert.equal(take(0, 0).outcome, 'Called strike')
  assert.ok(take(ZONE.width / 2 + 1, 0).strike)
  assert.ok(!take(ZONE.width / 2 + 1.3, ZONE.height / 2 + 1.3).strike)
  assert.ok(take(0, -ZONE.height / 2 - 1).strike)
  const ball = take(0, -ZONE.height / 2 - 2)
  assert.equal(ball.outcome, 'Ball')
  assert.equal(ball.timingMs, null)
  assert.equal(ball.exitMph, null)
  assert.equal(ball.swung, false)
})

test('chasing, poor aim, timing errors, and foul contact count as strikes', () => {
  const p = makePitch({ target: { x: 0, y: 15 } })
  const chase = evaluateSwing(p, { time: p.duration })
  assert.ok(!chase.inZone && chase.strike && chase.swung && !chase.contact)
  assert.equal(chase.description, 'Aim higher')
  const late = evaluateSwing(p, { ...p.target, time: p.duration + 0.125 })
  assert.equal(late.timingMs, 125)
  assert.equal(late.outcome, 'Swing and miss')
  const foul = evaluateSwing(p, { ...p.target, time: p.duration - 0.07 })
  assert.ok(foul.contact && foul.strike && !foul.fair)
  assert.equal(foul.outcome, 'Foul ball')
})

test('bat speed, aim, timing, and batting side alter the contact result', () => {
  const p = makePitch()
  const swing = options => evaluateSwing(p, { time: p.duration, ...options })
  const centered = swing()
  assert.equal(centered.battedType, 'Line drive')
  assert.ok(centered.fair && !centered.clearsWall)
  assert.ok(centered.distance < centered.wallDistance)
  assert.ok(centered.exitMph > 100 && centered.exitMph < 115)
  assert.ok(swing({ batMph: 65 }).exitMph < centered.exitMph)
  assert.equal(swing({ y: 4 }).battedType, 'Ground ball')
  assert.equal(swing({ y: -5 }).outcome, 'Popout')
  const early = swing({ time: p.duration - 0.04 })
  assert.ok(early.sprayAngle < 0 && early.exitMph < centered.exitMph)
  near(swing({ time: p.duration - 0.04, batter: 'L' }).sprayAngle, -early.sprayAngle)
})

test('Simple can drive a fastball out with timing, Hard can lift it with aim or bat path', () => {
  const p = makePitch()
  const simple = ms => evaluateSwing(p, { ...barrel(p, 'Simple'), time: p.duration + ms / 1000 })
  const hard = (y, tilt) => evaluateSwing(p, {
    ...barrel(p, 'Hard', { x: 0, y }, tilt), time: p.duration,
  })
  assert.equal(simple(-20).battedType, 'Ground ball')
  assert.equal(simple(0).battedType, 'Line drive')
  assert.equal(hard(1, 0).outcome, 'Lineout')
  assert.equal(hard(2, 0).battedType, 'Ground ball')
  assert.ok(hard(0, -1).launchAngle < hard(0, 0).launchAngle)
  for (const r of [simple(12), hard(-1, 0), hard(0, .45)]) {
    assert.equal(r.outcome, 'Home run')
    assert.equal(r.bases, 4)
    assert.ok(r.fair && r.hit && !r.strike && r.clearsWall)
    assert.ok(r.launchAngle > 20 && r.launchAngle < 35)
    assert.ok(r.distance > 400 && r.distance < 450)
    assert.ok(r.wallTime > 0 && r.wallTime < r.flightTime)
    assert.ok(r.heightAtWall - 1.45 / 12 > r.wallHeight)
    const atWall = r.flight(r.wallTime)
    near(Math.hypot(atWall.x / 12, atWall.z + 17 / 12), r.wallDistance)
    near(Math.hypot(atWall.x / 12, atWall.z), r.wallCarry)
    near((atWall.y + 30) / 12, r.heightAtWall)
  }
})

test('exact wall crossing separates a grazing ball from one narrowly clearing the top', () => {
  const p = makePitch()
  const grazing = evaluateSwing(p, { time: p.duration + .00811 })
  const over = evaluateSwing(p, { time: p.duration + .00812 })
  assert.equal(grazing.wallHeight, 8)
  assert.ok(grazing.heightAtWall > 8 && grazing.heightAtWall < 8 + 1.45 / 12)
  assert.ok(grazing.distance > grazing.wallDistance)
  assert.equal(grazing.clearsWall, false)
  assert.equal(grazing.outcome, 'Double')
  assert.ok(over.heightAtWall > 8 + 1.45 / 12)
  assert.equal(over.outcome, 'Home run')
  // The next simulation sample is already below the top of the wall.
  const next = over.flight(Math.ceil(over.wallTime * 120) / 120)
  assert.ok((next.y + 30) / 12 < over.wallHeight)
})

test('rounded carry at the fence is not evidence that the ball reached it', () => {
  const p = makePitch()
  const short = evaluateSwing(p, { time: p.duration, attack: 13.22 })
  const range = short.flight(short.flightTime).z + 17 / 12
  assert.equal(Math.round(range), short.wallDistance)
  assert.ok(range < short.wallDistance)
  assert.equal(short.wallTime, null)
  assert.equal(short.heightAtWall, null)
  assert.equal(short.clearsWall, false)
})

test('in model 3 a ball over the foul pole is fair, an equally deep ball just wide is foul', () => {
  const p = makePitch({ contactModel: 3, target: { x: 15, y: 0 } })
  const drive = ms => evaluateSwing(p, {
    time: p.duration + ms / 1000, x: 14, attack: 6, batMph: 90,
  })
  const line = drive(34.25 / .75)
  const foul = drive(34.26 / .75)
  assert.equal(line.sprayAngle, 45)
  assert.equal(line.wallDistance, 330)
  assert.equal(line.outcome, 'Home run')
  assert.equal(foul.sprayAngle, 45.01)
  assert.ok(foul.distance > 330)
  assert.equal(foul.outcome, 'Foul ball')
  assert.ok(!foul.fair && !foul.hit && !foul.clearsWall)
  assert.equal(foul.heightAtWall, null)
  assert.equal(foul.wallTime, null)
  assert.equal(foul.wallDistance, null)
})

test('a grounder between second and third and a ball down the left line are fair', () => {
  const p = makePitch()
  const through = evaluateSwing(p, { time: p.duration - .032, batMph: 88 })
  assert.equal(through.sprayAngle, -24)
  assert.equal(through.battedType, 'Ground ball')
  assert.equal(through.outcome, 'Single')
  assert.ok(through.fair && through.hit && !through.strike)
  const line = evaluateSwing(p, { time: p.duration - .060 })
  assert.equal(line.sprayAngle, -45)
  assert.ok(line.fair)
  const outside = evaluateSwing(p, { time: p.duration - .062 })
  assert.ok(outside.sprayAngle < -45)
  assert.equal(outside.outcome, 'Foul ball')
})

test('center field drives up to 13 degrees either side cannot earn triples', () => {
  const p = makePitch()
  const outcomes = new Set()
  for (const angle of [-13, -9, -4, 0, 4, 9, 13]) {
    for (const batMph of [50, 65, 74, 82, 90]) {
      for (const y of [-4, -2, -1, 0, 1, 2]) {
        const r = evaluateSwing(p, { time: p.duration + angle / 750, y, batMph })
        near(r.sprayAngle, angle)
        assert.ok(r.fair)
        assert.notEqual(r.outcome, 'Triple')
        outcomes.add(r.outcome)
      }
    }
  }
  assert.ok(outcomes.has('Double') && outcomes.has('Home run') && outcomes.has('Flyout'))
})

test('reaching third depends on pursuit and relay time, even at identical spray angles', () => {
  const p = makePitch()
  const gap = (batMph, batter) => evaluateSwing(p, { time: p.duration + .01825, y: 0, batMph, batter })
  const right = gap(65, 'R'), left = gap(65, 'L')
  assert.ok(right.distance > 350 && right.wallTime === null)
  assert.equal(right.outcome, 'Triple')
  assert.equal(right.bases, 3)
  near(right.sprayAngle, -left.sprayAngle)
  assert.equal(right.distance, left.distance)
  assert.equal(left.outcome, 'Double')
  const deeper = gap(69, 'R')
  assert.equal(deeper.sprayAngle, right.sprayAngle)
  assert.ok(deeper.distance > right.distance)
  assert.equal(deeper.outcome, 'Double')
  // Earlier saves used only distance and a narrow band of spray angles.
  const old = makePitch({ contactModel: 1 })
  assert.equal(evaluateSwing(old, { time: old.duration + .024 }).outcome, 'Triple')
  assert.equal(evaluateSwing(p, { time: p.duration + .024 }).outcome, 'Double')
})

test('pitch approach changes contact and saved swings replay identically across model versions', () => {
  const fast = makePitch({ seed: .1 })
  const curve = makePitch({ id: 'curveball', seed: .1 })
  const swing = p => evaluateSwing(p, { time: p.duration + .012 })
  assert.ok(curve.approachAngle > fast.approachAngle)
  assert.ok(swing(fast).launchAngle > swing(curve).launchAngle)
  const snapshot = value => JSON.parse(JSON.stringify(value))
  const saved = snapshot(fast)
  const replay = swing(makePitch(saved))
  assert.deepEqual(snapshot(replay), snapshot(swing(fast)))
  assert.deepEqual(replay.flight(replay.wallTime), swing(fast).flight(replay.wallTime))
  delete saved.contactModel
  delete saved.approachAngle
  const original = evaluateSwing(makePitch(saved), { time: saved.duration })
  assert.equal(original.launchAngle, 25)
  assert.equal(original.exitMph, 106.9)
  assert.equal(original.distance, 412)
  assert.equal(original.outcome, 'Home run')
})

test('batted path starts at the contact point and ends at projected carry', () => {
  const p = makePitch({ target: { x: 5, y: -4 } })
  const result = evaluateSwing(p, { ...p.target, time: p.duration + 0.025 })
  assert.deepEqual(result.flight(0), { ...p.target, z: 0 })
  assert.ok(result.flight(result.flightTime / 2).y > p.target.y)
  const end = result.flight(result.flightTime)
  near(end.y, -30)
  near(Math.hypot((end.x - p.target.x) / 12, end.z), result.distance, 0.501)
})
