import { test } from 'node:test'
import assert from 'node:assert/strict'
import { makePitch, evaluateSwing } from '../src/physics.js'
import { trajectory } from '../src/trajectory.js'

const paths = chart => [...chart.matchAll(/<animateTransform [^>]*values="([^"]+)"/g)]
  .map(m => m[1].split(';').map(pair => pair.split(' ').map(Number)))

test('foul review follows the same contact, apex and projected landing in side and overhead views', () => {
  for (const sign of [-1, 1]) {
    const pitch = makePitch({ target: { x: sign * 6, y: 2 } })
    for (const delay of [.06, .078, .081, .087]) {
      const result = evaluateSwing(pitch, {
        ...pitch.target, batter: sign > 0 ? 'R' : 'L', time: pitch.duration + delay,
      })
      assert.equal(result.outcome, 'Foul ball')
      const chart = trajectory(pitch, result)
      assert.ok(chart.includes('Projected carry ' + result.distance + ' ft'))
      assert.ok(!/Infinity|NaN/.test(chart))
      const [side, overhead] = paths(chart)
      assert.equal(side.length, overhead.length)
      assert.deepEqual(overhead[0], [0, 0])
      assert.equal(side.at(-1)[1], 130)
      const distance = result.flight(result.flightTime)
      const carry = Math.hypot((distance.x - pitch.target.x) / 12, distance.z)
      const width = side.at(-1)[0] - side[0][0]
      for (const [i, [x, y]] of overhead.entries()) {
        const p = result.flight(result.flightTime * i / (overhead.length - 1))
        const fraction = Math.hypot((p.x - pitch.target.x) / 12, p.z) / carry
        assert.ok(Math.abs(side[i][0] - side[0][0] - width * fraction) < .11)
        assert.ok(Math.abs(x - 46 * (p.x - pitch.target.x) / (carry * 12)) < .051)
        assert.ok(Math.abs(y + 46 * p.z / carry) < .051)
        assert.ok(Math.abs(x) >= -y, 'A foul cannot cross into the fair wedge')
      }
    }
  }
})

test('a foul straight back stays above the label and points behind home', () => {
  const pitch = makePitch()
  const result = evaluateSwing(pitch, { time: pitch.duration + .087 })
  for (const sprayAngle of [-180, 180]) {
    const chart = trajectory(pitch, {
      ...result, sprayAngle, flight(t) {
        const p = result.flight(t)
        return { x: 0, y: p.y, z: -Math.hypot(p.x / 12, p.z) }
      },
    })
    assert.ok(chart.includes('Foul behind home'))
    assert.ok(chart.includes('Straight back'))
    const [, overhead] = paths(chart)
    assert.deepEqual(overhead.at(-1), [0, 46])
    const home = Number(chart.match(/transform="translate\(426 (\d+)\)"/)[1])
    assert.ok(home + overhead.at(-1)[1] + 8 < 139)
  }
})

test('a near-vertical foul pop reads steeper than a shallow deflection', () => {
  const pitch = makePitch()
  const aspect = (delay, y) => {
    const result = evaluateSwing(pitch, { time: pitch.duration + delay, y })
    const [side] = paths(trajectory(pitch, result))
    const height = side.at(-1)[1] - Math.min(...side.map(p => p[1]))
    return height / (side.at(-1)[0] - side[0][0])
  }
  assert.ok(aspect(.061, -1) > 1)
  assert.ok(aspect(-.075, -1) < .2)
})
