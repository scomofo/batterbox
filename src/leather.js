// A continuous spherical seam. The two leather panels meet along this curve,
// whose squared radius is (a + b)². Both ends of each stitch follow the skin.
const TAU = 2 * Math.PI
// Time for the fingers to bring the seams up to flight speed, in seconds.
export const SPIN_UP = .009
export const stitches = Array.from({ length: 108 }, (_, i) => {
  const t = TAU * i / 108
  const a = .69, b = 1 - a, h = 2 * Math.sqrt(a * b)
  const x = a * Math.cos(t) - b * Math.cos(3 * t)
  const y = a * Math.sin(t) + b * Math.sin(3 * t)
  const z = h * Math.cos(2 * t)
  const dx = -a * Math.sin(t) + 3 * b * Math.sin(3 * t)
  const dy = a * Math.cos(t) + 3 * b * Math.cos(3 * t)
  const dz = -2 * h * Math.sin(2 * t)
  const length = Math.hypot(dx, dy, dz)
  const tip = side => {
    const u = x + (side * (y * dz - z * dy) - .039 * dx) / length
    const v = y + (side * (z * dx - x * dz) - .039 * dy) / length
    const w = z + (side * (x * dy - y * dx) - .039 * dz) / length
    const norm = Math.hypot(u, v, w)
    return [u / norm, v / norm, w / norm]
  }
  return [[x, y, z], tip(-.074), tip(.074)]
})

// View coordinates are right, up, toward the batter. With velocity toward
// the viewer, angular velocity cross velocity points along the induced break.
// The remaining spin component is gyrospin along the line of sight.
export function rotation(pitch, angle) {
  const axis = pitch.effectiveAxis * Math.PI / 180
  const s = Math.sin(axis), c = Math.cos(axis)
  const efficiency = pitch.efficiency
  const gyro = (pitch.hand === 'L' ? 1 : -1) * Math.sqrt(1 - efficiency ** 2)
  const spin = [-c * efficiency, s * efficiency, gyro]
  const u = Math.cos(angle), v = Math.sin(angle)
  const first = [s * u - c * gyro * v, c * u + s * gyro * v, -efficiency * v]
  const second = [-s * v - c * gyro * u, -c * v + s * gyro * u, -efficiency * u]
  // The equator of a four-seam grip crosses the seam four times per turn.
  return pitch.id === 'four-seam' ? [first, second, spin] : [spin, first, second]
}
