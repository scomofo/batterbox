import { test } from 'node:test'
import assert from 'node:assert/strict'
import { makePitch, evaluateSwing } from '../src/physics.js'
import { impactTime } from '../src/box.js'
import { contactSound } from '../src/contactSound.js'

function hit(pitch, { x, y, ms = 0 } = {}) {
  const point = pitch.contactPoint ?? pitch.target
  const swing = {
    x: x ?? point.x, y: y ?? point.y, batter: pitch.batter,
    time: impactTime(pitch) + ms / 1000,
  }
  const result = evaluateSwing(pitch, swing)
  assert.ok(result.contact)
  return { swing, result, sound: contactSound(result, pitch, swing) }
}

test('a handle hit is lower and fuller than contact off the end for either batter', () => {
  for (const batter of ['R', 'L']) {
    const pitch = makePitch({ batter, seed: .3 })
    const side = batter === 'R' ? 1 : -1
    const handle = hit(pitch, { x: side * 9 })
    const end = hit(pitch, { x: -side * 9 })
    assert.equal(handle.result.exitMph, end.result.exitMph)
    assert.ok(handle.sound.rate < end.sound.rate)
    assert.ok(handle.sound.lowpass < end.sound.lowpass)
    assert.ok(handle.sound.highpass < end.sound.highpass)
    assert.ok(handle.sound.body > end.sound.body)
  }
})

test('a squared-up swing has a louder, brighter crack than weak fair contact', () => {
  const pitch = makePitch({ seed: .3 })
  const strong = hit(pitch)
  const weak = hit(pitch, { y: -6 })
  assert.ok(strong.result.fair && weak.result.fair)
  assert.ok(strong.result.quality > weak.result.quality)
  assert.ok(strong.sound.gain > weak.sound.gain)
  assert.ok(strong.sound.lowpass > weak.sound.lowpass)
  assert.ok(strong.sound.swell > weak.sound.swell)
})

test('a glancing foul back sounds thin and quiet even with higher exit speed', () => {
  const pitch = makePitch({ seed: .3 })
  const tip = hit(pitch, { ms: 87 })
  const weak = hit(pitch, { y: -6 })
  assert.ok(!tip.result.fair && Math.abs(tip.result.sprayAngle) > 150)
  assert.ok(tip.result.exitMph > weak.result.exitMph)
  assert.ok(tip.sound.gain < weak.sound.gain)
  assert.ok(tip.sound.highpass > weak.sound.highpass)
  assert.ok(tip.sound.body < weak.sound.body)
})

test('replaying a saved swing reproduces its take and mix across different pitches', () => {
  const takes = new Set()
  for (const seed of [.1, .35, .6, .85]) {
    const pitch = makePitch({ id: 'slider', seed, batter: 'L', boxUp: 8 })
    const { swing, sound } = hit(pitch, { ms: 17 })
    const saved = JSON.parse(JSON.stringify({ pitch, swing }))
    const replay = makePitch(saved.pitch)
    const result = evaluateSwing(replay, saved.swing)
    assert.deepEqual(contactSound(result, replay, saved.swing), sound)
    takes.add(sound.take)
  }
  assert.ok(takes.size > 1)
})
