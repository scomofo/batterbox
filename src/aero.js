export const ZONE_HEIGHT = 30
export const BALL_RADIUS = 1.45
export const RAD = Math.PI / 180
export const FPS = 5280 / 3600
export const G = 32.174
export const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x))
export const FRONT = 17 / 12
export const groundSpeed=(exitMph,launchAngle)=>exitMph*FPS*clamp(.65+launchAngle/120,.4,.8)

// Integrate in ft/s. Air density 1.225 kg/m³, mass 145 g, regulation ball.
export const R = BALL_RADIUS / 12
export const AERO = 0.5 * (1.225 / 35.3147) * Math.PI * R ** 2 / 0.145
export const drag = speed => -AERO * speed * (0.34 + 0.06 * clamp((140 - speed) / 60, 0, 1))
export const lift = (speed, rpm) => {
  if(speed<1e-8)return 0
  const spin = (2 * Math.PI / 60) * R * rpm / speed
  return AERO * speed * 1.1 * spin / (1 + 1.7 * Math.abs(spin))
}

export const DT = 1 / 360
export function interpolate(samples, t, dt) {
  const index = Math.min(Math.floor(t / dt), samples.length - 2)
  const a = samples[index], b = samples[index + 1]
  const f = (t - a.t) / (b.t - a.t)
  return {
    x: a.x + f * (b.x - a.x),
    y: a.y + f * (b.y - a.y),
    z: a.z + f * (b.z - a.z),
  }
}
