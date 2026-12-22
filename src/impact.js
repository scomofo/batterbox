// Rigid impulse at first touch. Velocities use mph, positions inches and
// angular velocities rpm. World axes are right, up and toward the pitcher.
import { add, cross, dot, length } from './mesh.js'
import { BALL_RADIUS } from './physics.js'

const zero = { x: 0, y: 0, z: 0 }
const degrees = 180 / Math.PI
const rimMphPerRpm = 2 * Math.PI * BALL_RADIUS * 60 / 63360
const inertia = .4 // I / (m R²) for a solid sphere

// 'barrel' is the velocity of the struck part of the wood. 'normal' points
// from wood to ball. 'along' is measured from the knob of the 33-inch bat.
export function resolveImpact({ incoming, barrel, normal, along, spin = zero }) {
  const magnitude = length(normal)
  if (!magnitude) return null
  const n = add(zero, normal, 1 / magnitude)
  const relative = add(incoming, barrel, -1)
  const closing = -dot(relative, n)
  if (closing <= 0) return null

  // Approximate a 32 oz maple bat free to recoil during the brief impact.
  // Effective mass includes rotation about the bat's center of mass (21.5"
  // from the knob, 9" radius of gyration). The restitution curve estimates
  // vibration losses away from the barrel. Near 27" the ball gains about
  // 1.21 times the normal closing speed, consistent with a wood bat.
  const massRatio = .145 / .907 * (1 + ((along - 21.5) / 9) ** 2)
  const offset = (along - 27) / 6
  const barrelFit = Math.exp(-offset * offset)
  const restitution = .06 + .42 * barrelFit
  const push = closing * (1 + restitution) / (1 + massRatio)

  // Relative slip at the ball's near surface, including pitch spin. A
  // compliant ball can overspin past rolling (tangential restitution .35).
  // Smoothly limit shear to 14% of normal impulse as the contact glances,
  // so even a rapidly spinning foul tip receives very little impulse.
  const tangent = add(relative, n, closing)
  const slip = add(tangent, cross(spin, n), -rimMphPerRpm)
  const speed = length(slip)
  const grip = speed * 1.35 / (1 + massRatio + 1 / inertia)
  const limit = .14 * push
  const shear = speed ? -limit * Math.tanh(grip / limit) / speed : 0
  const velocity = add(add(incoming, n, push), slip, shear)
  // The moment arm on the ball points opposite the surface normal.
  const rotation = add(spin, cross(n, slip), -shear / (inertia * rimMphPerRpm))
  const spinRpm = length(rotation)
  return {
    velocity,
    exitVelocity: length(velocity),
    launchAngle: Math.atan2(velocity.y, Math.hypot(velocity.x, velocity.z)) * degrees,
    sprayAngle: Math.atan2(velocity.x, velocity.z) * degrees,
    spinRpm,
    spinAxis: spinRpm ? add(zero, rotation, 1 / spinRpm) : { x: 0, y: 0, z: 1 },
    quality: barrelFit * Math.min(1, closing / length(relative)) ** 2,
    recoil: massRatio * push, // bat speed lost along the contact normal
  }
}
