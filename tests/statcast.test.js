import test from 'node:test'
import assert from 'node:assert/strict'
import { TRACKED } from '../src/statcast.js'
import { makePitch, evaluateSwing, PITCHES, RUBBER_TO_FRONT } from '../src/physics.js'

const near = (a, b, epsilon) => assert.ok(Math.abs(a - b) < epsilon, a + ' vs ' + b)

// Measure the speed of the positions the renderer receives, independently
// of the release and plate speeds printed in the UI.
function velocity(pitch, t) {
  const dt = 1e-6
  const a = pitch.position(t), b = pitch.position(t + dt)
  const across = (b.x - a.x) / (12 * dt)
  const up = (b.y - a.y) / (12 * dt)
  const depth = (b.z - a.z) / dt
  return {
    speed: Math.hypot(across, up, depth) * 3600 / 5280,
    angle: Math.atan2(-up, Math.hypot(across, depth)) * 180 / Math.PI,
  }
}

test('105.5 mph reference follows the MLB fit from actual release to the front of home', () => {
  const pitch = makePitch({ trackId: 'r-ff' })
  assert.equal(pitch.playId, 'e4a75789-fdcf-43ce-b203-4b299f8f25e4')
  assert.equal(pitch.mph, 105.5)
  assert.equal(pitch.plateMph, 95.2)
  assert.equal(pitch.rpm, 2432)
  assert.equal(pitch.effectiveAxis, 312)
  assert.equal(pitch.breakX, -12.2)
  assert.equal(pitch.breakY, 13.7)
  near(pitch.extension, 6.747049, .000001)
  near(pitch.plateTime, .359612, .000001)
  near(pitch.duration, .357134, .000001)
  // Raw Statcast polynomial evaluated at 100 ms intervals from release.
  for (const [time, x, y, z] of [
    [0, -22.47115, 33.41594, 52.336284],
    [.1, -11.42914, 23.10074, 37.136783],
    [.2, -2.61970, 11.32148, 22.361156],
    [.3, 3.95716, -1.92185, 8.009404],
  ]) {
    const point = pitch.position(time)
    near(point.x, x, .001)
    near(point.y, y, .001)
    near(point.z, z, .000001)
  }
  near(pitch.target.x / 12, .55943765, 1e-8)
  near((pitch.target.y + 30) / 12, 1.65446734, 1e-8)
  assert.equal(evaluateSwing(pitch).outcome, 'Called strike')
})

test('tracked speeds, approach and plate location match the continuous ball trajectory', () => {
  assert.equal(new Set(TRACKED.map(row => row.key)).size, TRACKED.length)
  for (const row of TRACKED) {
    assert.ok(PITCHES.some(p => p.id === row.id))
    const p = makePitch({ trackId: row.key })
    assert.equal(p.trackId, row.key)
    assert.equal(Math.sign(p.release.x), p.hand === 'R' ? -1 : 1)
    near(p.release.z, RUBBER_TO_FRONT - row.extension, 1e-10)
    assert.deepEqual(p.position(0), p.release)
    assert.deepEqual(p.position(p.duration), { ...row.target, z: 0 })
    assert.ok(p.position(p.duration + .015).z < 0)
    let previous = velocity(p, 0).speed
    near(previous, row.mph, .07)
    for (let i = 1; i <= 100; i++) {
      const v = velocity(p, p.duration * i / 100)
      assert.ok(v.speed < previous)
      previous = v.speed
    }
    near(previous, row.plateMph, .07)
    near(velocity(p, p.duration).angle, p.approachAngle, .0001)
  }
})

test('tracked pitches preserve flight and contact on replay, including pitches outside the zone', () => {
  for (const row of TRACKED) {
    const pitch = makePitch({ ...row, mph: 70, target: { x: 0, y: 0 } })
    const restored = makePitch(JSON.parse(JSON.stringify(pitch)))
    assert.equal(restored.mph, row.mph)
    assert.equal(restored.duration, row.duration)
    assert.deepEqual(restored.position(.2), pitch.position(.2))
    assert.deepEqual(restored.target, row.target)
    const swing = { time: pitch.duration, ...pitch.target }
    const result = evaluateSwing(pitch, swing)
    assert.ok(result.contact)
    assert.equal(evaluateSwing(restored, swing).exitMph, result.exitMph)
  }
  assert.equal(evaluateSwing(makePitch({ trackId: 'r-st' })).outcome, 'Ball')
  assert.equal(evaluateSwing(makePitch({ trackId: 'l-cu' })).outcome, 'Ball')
  assert.equal(makePitch({ trackId: 'removed', id: 'slider' }).id, 'slider')
})
