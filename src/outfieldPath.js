import { FRONT, G, RAD, ZONE_HEIGHT, clamp, groundSpeed } from './aero.js'
import { surfaceResponse } from './weather.js'

const depth = 398, curve = 68, exponent = 1.7
export const fenceRadius = angle => depth - curve * Math.min(1, Math.abs(angle) / 45) ** exponent
const bearing = p => Math.atan2(p.x / 12, p.z + FRONT) / RAD
export const fenceDistance = p => fenceRadius(bearing(p))
const range = p => Math.hypot(p.x / 12, p.z + FRONT)

// Positions match the flight sampler. Velocities, heights and distances
// below are in feet, and all public times are seconds since contact.
function grass(start, point, vx, vz, reboundSpeed, wet, roll) {
  const {resistance,restitution} = surfaceResponse(wet)
  const bounce = reboundSpeed * restitution
  const speed = Math.hypot(vx, vz)
  const stop = speed / resistance
  const hop = 2 * bounce / G
  const stopTime = start + Math.max(stop, hop)
  function sample(seconds) {
    const t = clamp(seconds, start, stopTime) - start
    if (roll) return roll(t)
    const u = Math.min(t, stop)
    const advance = stop ? u * (1 - .5 * u / stop) : 0
    const h = Math.max(0, t * (bounce - G * t / 2))
    return {x:point.x + 12 * vx * advance, y:12 * h - ZONE_HEIGHT, z:point.z + vz * advance}
  }
  return {sample, stopTime}
}

function turf(path, {exitMph, launchAngle}, {vx, vy, vz, wet}) {
  const speed = Math.hypot(vx, vz)
  // A shallow liner skips through the grass. A steep descent gives up
  // much more forward speed at the first bounce. Keep a bounding ball's
  // existing infield roll intact, including its original stopping time.
  const skip = 1 - .26 * clamp((launchAngle - 10) / 22, 0, 1)
  const scale = speed ? Math.min(skip, groundSpeed(exitMph, launchAngle) / speed) : 0
  const bounce = clamp(-vy * .32, 0, path.roll ? 7 : 13)
  return grass(path.flightTime, path.flight(path.flightTime), vx * scale, vz * scale, bounce, wet, path.roll)
}

// The local outward normal of r - fenceRadius(theta) has a tangential
// component -r'(theta)/r. Glancing blows can kick back toward a gap
// rather than reversing the incoming path toward home.
function rebound(p, before, dt, start, wet) {
  const angle = bearing(p)
  const sin = Math.sin(angle * RAD), cos = Math.cos(angle * RAD)
  const slope = Math.abs(angle) > 45 + 1e-8 ? 0 : Math.sign(angle) * curve * exponent *
    (Math.abs(angle) / 45) ** (exponent - 1) / (45 * RAD * fenceDistance(p))
  const len = Math.hypot(1, slope)
  const nx = (sin + slope * cos) / len, nz = (cos - slope * sin) / len
  // Resolve an inelastic collision against padded vertical boards.
  // Tangential damping also applies to the vertical component.
  const tangent = .7, restitution = .32
  const vx = (p.x - before.x) / (12 * dt), vz = (p.z - before.z) / dt
  const vy = tangent * (p.y - before.y) / (12 * dt)
  const impulse = (tangent + restitution) * (vx * nx + vz * nz)
  const dx = tangent * vx - impulse * nx
  const dz = tangent * vz - impulse * nz
  const h = Math.max(0, (p.y + ZONE_HEIGHT) / 12)
  const fall = Math.sqrt(vy * vy + 2 * G * h)
  const air = (vy + fall) / G
  function arc(t) {
    const y = Math.max(0, h + t * (vy - G * t / 2))
    return {x:p.x + 12 * dx * t, y:12 * y - ZONE_HEIGHT, z:p.z + dz * t}
  }
  const retain = air > 0 ? .78 : 1
  const ground = grass(start + air, arc(air), dx * retain, dz * retain, Math.min(13, .32 * fall), wet)
  function sample(t) {
    const q = t < start + air ? arc(t - start) : ground.sample(t)
    // A very shallow carom can run along the curved padding.
    const radius = fenceDistance(q), distance = range(q)
    if (distance <= radius) return q
    const k = radius / distance
    return {x:q.x * k, y:q.y, z:(q.z + FRONT) * k - FRONT}
  }
  return {sample, stopTime:ground.stopTime}
}

export function outfieldPath(path, contact, velocity) {
  const {flight, flightTime} = path
  if (path.clearsWall) return {sample:flight, reboundTime:null, stopTime:flightTime}
  let reboundTime = path.wallTime ?? null
  const ground = reboundTime == null ? turf(path, contact, velocity) : null
  const incoming = t => ground && t > flightTime ? ground.sample(t) : flight(t)
  if (ground) {
    // A fair drive can strike the fence *after* its first bounce.
    // Find that crossing on the actual roll, independent of frame rate.
    const stop = ground.sample(ground.stopTime)
    if (range(stop) < fenceDistance(stop)) {
      return {sample:incoming, reboundTime:null, stopTime:ground.stopTime}
    }
    let lo = flightTime, hi = ground.stopTime
    for (let i = 0; i < 40; i++) {
      const mid = (lo + hi) / 2, q = ground.sample(mid)
      if (range(q) < fenceDistance(q)) lo = mid
      else hi = mid
    }
    reboundTime = hi
  }
  const dt = Math.min(1 / 240, reboundTime - (ground ? flightTime : 0)) || 1 / 240
  const carom = rebound(incoming(reboundTime), incoming(reboundTime - dt), dt, reboundTime, velocity.wet)
  const sample = t => t <= reboundTime ? incoming(t) : carom.sample(t)
  return {sample, reboundTime, stopTime:carom.stopTime}
}
