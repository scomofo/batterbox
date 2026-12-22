import test from 'node:test'
import assert from 'node:assert/strict'
import { resolveImpact } from '../src/impact.js'

const direct = {
  incoming: { x: 0, y: 0, z: -86 },
  barrel: { x: 0, y: 0, z: 74 },
  normal: { x: 0, y: 0, z: 1 },
  along: 27,
}
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-8, `${a} differs from ${b}`)

test('centered wood-bat hit rebounds at the expected relative speed after recoil', () => {
  const hit = resolveImpact(direct)
  assert.ok(hit.exitVelocity > 106 && hit.exitVelocity < 110)
  near(hit.velocity.z - (74 - hit.recoil), .48 * (74 + 86))
  near(hit.launchAngle, 0)
  near(hit.sprayAngle, 0)
  near(hit.spinRpm, 0)
  near(hit.quality, 1)
})

test('end cap and handle dissipate energy even at equal bat speed', () => {
  const flush = resolveImpact(direct)
  for (const along of [12, 33]) {
    const miss = resolveImpact({ ...direct, along })
    assert.ok(miss.exitVelocity < .65 * flush.exitVelocity)
    assert.ok(miss.quality < .5)
  }
})

test('undercutting a fastball reverses its spin and imparts backspin toward center', () => {
  const angle = 20 * Math.PI / 180
  const hit = resolveImpact({
    ...direct,
    incoming: { x: 0, y: -7, z: -86 },
    barrel: { x: 0, y: 10, z: 73 },
    normal: { x: 0, y: Math.sin(angle), z: Math.cos(angle) },
    spin: { x: 2350, y: 0, z: 0 },
  })
  assert.ok(hit.launchAngle > 20 && hit.launchAngle < 26)
  assert.ok(hit.spinRpm > 2000 && hit.spinRpm < 3500)
  near(hit.spinAxis.x, -1)
  near(hit.sprayAngle, 0)
})

test('mirrored glancing blows foul backward to opposite sides with opposite sidespin', () => {
  const nick = sign => resolveImpact({ ...direct, normal: { x: sign, y: 0, z: .05 } })
  const left = nick(-1), right = nick(1)
  assert.ok(right.sprayAngle > 160 && right.sprayAngle < 180)
  near(left.sprayAngle, -right.sprayAngle)
  near(left.spinAxis.y, -right.spinAxis.y)
  near(right.spinAxis.y, 1)
  near(left.exitVelocity, right.exitVelocity)
  assert.ok(right.quality < .01 && right.recoil < 3)
})

test('vanishing contact impulse preserves pitch speed and spin, separation gives no hit', () => {
  const spin = { x: 1500, y: -2000, z: 0 }
  const skim = resolveImpact({ ...direct, spin, normal: { x: 1, y: 0, z: 1e-14 } })
  near(skim.exitVelocity, 86)
  near(skim.spinRpm, 2500)
  near(skim.recoil, 0)
  for (const z of [0, -1]) {
    assert.equal(resolveImpact({ ...direct, spin, normal: { x: 1, y: 0, z } }), null)
  }
})
