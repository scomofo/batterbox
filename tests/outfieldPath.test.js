import {test} from 'node:test'
import assert from 'node:assert/strict'
import {FRONT, ZONE_HEIGHT} from '../src/aero.js'
import {battedFlight} from '../src/battedFlight.js'
import {fenceDistance, fenceRadius, outfieldPath} from '../src/outfieldPath.js'

const range = p => Math.hypot(p.x / 12, p.z + FRONT)
const height = p => (p.y + ZONE_HEIGHT) / 12
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, a + ' vs ' + b)

// Feed the previous flight model into the new sampler to exercise the
// path independently of who reaches the ball first in a live play.
function drive(sprayAngle, launchAngle, exitMph) {
  const contact = {exitMph, launchAngle, sprayAngle, quality:1}
  const flight = battedFlight({x:0, y:0, z:-FRONT}, contact, null, () => false, 5)
  const dt = .001
  const p = flight.flight(flight.flightTime), q = flight.flight(flight.flightTime - dt)
  const velocity = {vx:(p.x-q.x)/(12*dt), vy:(p.y-q.y)/(12*dt), vz:(p.z-q.z)/dt}
  return {...flight, ...outfieldPath(flight, contact, velocity)}
}

test('the center-field and foul-pole distances match the flight boundary', () => {
  near(fenceRadius(0), 398)
  near(fenceRadius(-45), 330)
  near(fenceRadius(45), 330)
  near(fenceRadius(22.5), fenceRadius(-22.5))
  const homeRun = drive(0, 26, 110)
  assert.ok(homeRun.clearsWall)
  assert.equal(homeRun.reboundTime, null)
  assert.deepEqual(homeRun.sample(homeRun.flightTime), homeRun.flight(homeRun.flightTime))
})

test('the padding redirects an airborne drive at the measured wall time', () => {
  const right = drive(22, 26, 100), left = drive(-22, 26, 100)
  const t = right.reboundTime
  assert.ok(t > 0 && t < right.flightTime && t === right.wallTime)
  assert.deepEqual(right.sample(t), right.flight(t))
  const wall = right.sample(t)
  near(range(wall), fenceDistance(wall))
  near(height(wall), right.heightAtWall)
  assert.ok(height(right.sample(t+.01)) < height(wall))
  assert.ok(range(right.sample(t+.01)) < range(wall))
  assert.ok(range(right.sample(t+.01)) > range(right.sample(t-.01)))
  // The normal of the curved fence changes the bearing after impact.
  const bearing = p => Math.atan2(p.x / 12, p.z + FRONT)
  assert.ok(bearing(right.sample(t+.4)) < bearing(wall))
  for (let time = t; time < right.stopTime + .5; time += 1/120) {
    const p = right.sample(time), q = left.sample(time)
    near(p.x, -q.x)
    near(p.y, q.y)
    near(p.z, q.z)
    assert.ok(range(p) <= fenceDistance(p) + 1e-6 && height(p) >= 0)
  }
})

test('a deep drive can bounce on grass before striking the padding', () => {
  const r = drive(15, 26, 100)
  assert.equal(r.wallTime, null)
  assert.ok(r.reboundTime > r.flightTime)
  assert.deepEqual(r.sample(r.flightTime), r.flight(r.flightTime))
  const p = r.sample(r.reboundTime)
  near(range(p), fenceDistance(p))
  assert.ok(height(p) > .1)
  assert.ok(range(r.sample(r.reboundTime + .2)) < range(p))
  assert.deepEqual(r.sample(r.stopTime + 10), r.sample(r.stopTime))
})

test('a rolling grounder keeps its exact infield trajectory up to the wall', () => {
  const r = drive(22, 5, 100)
  assert.ok(r.roll && !r.fielding && r.reboundTime > r.flightTime + r.rollTime)
  for (let t = r.flightTime + .01; t < r.reboundTime; t += .05) {
    assert.deepEqual(r.sample(t), r.roll(t - r.flightTime))
  }
  const p = r.sample(r.reboundTime)
  near(range(p), fenceDistance(p))
  near(height(p), 0)
  near(height(r.sample(r.reboundTime + .1)), 0)
  assert.ok(range(r.sample(r.stopTime)) < range(p))
})

test('a short drive hops, loses speed on grass and stops without reversing', () => {
  const r = drive(0, 27, 65)
  assert.equal(r.reboundTime, null)
  const t = r.flightTime
  assert.ok(height(r.sample(t+.2)) > 1)
  near(height(r.sample(t+1)), 0)
  const step = s => range(r.sample(s+1)) - range(r.sample(s))
  near(step(t+1) - step(t+2), 6)
  assert.ok(range(r.sample(r.stopTime)) < 398)
  assert.deepEqual(r.sample(r.stopTime + 10), r.sample(r.stopTime))
})
