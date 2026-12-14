import test from 'node:test'
import assert from 'node:assert/strict'
import { PITCHES, ZONE, makePitch, evaluateSwing, releasePoint } from '../src/physics.js'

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
  const barrel = swing()
  assert.equal(barrel.outcome, 'Home run')
  assert.equal(barrel.bases, 4)
  assert.ok(barrel.fair && barrel.hit && !barrel.strike)
  assert.ok(barrel.distance > 400 && barrel.distance < 450)
  assert.ok(barrel.exitMph > 100 && barrel.exitMph < 115)
  assert.ok(swing({ batMph: 65 }).exitMph < barrel.exitMph)
  assert.equal(swing({ y: 4 }).battedType, 'Ground ball')
  assert.equal(swing({ y: -5 }).outcome, 'Popout')
  const early = swing({ time: p.duration - 0.04 })
  assert.ok(early.sprayAngle < 0 && early.exitMph < barrel.exitMph)
  near(swing({ time: p.duration - 0.04, batter: 'L' }).sprayAngle, -early.sprayAngle)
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
