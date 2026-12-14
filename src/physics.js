// The camera looks from home plate toward the mound. Public x/y are inches
// right/up from the zone center. Positive z is feet toward center field.
export const ZONE = { width: 17, height: 24 }
const ZONE_HEIGHT = 30
const BALL_RADIUS = 1.45
const RAD = Math.PI / 180
const FPS = 5280 / 3600
const G = 32.174
const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x))
const degrees = x => (x % 360 + 360) % 360
const tenth = x => Math.round(x * 10) / 10

// Representative training presets. Axis is the direction of induced movement
// clockwise from vertical for a righty at a 55° arm slot. Efficiency = fraction
// of spin contributing to Magnus force (the rest is gyrospin).
export const PITCHES = [
  ['four-seam', 'Four-seam fastball', '4S', 95, 2350, 345, 0.97],
  ['two-seam', 'Two-seam fastball', '2S', 93, 2200, 310, 0.94],
  ['sinker', 'Sinker', 'SI', 93, 2100, 294, 0.91],
  ['cutter', 'Cutter', 'FC', 90, 2400, 23, 0.46],
  ['slider', 'Slider', 'SL', 86, 2500, 96, 0.31],
  ['sweeper', 'Sweeper', 'ST', 82, 2700, 78, 0.69],
  ['curveball', 'Curveball', 'CU', 79, 2600, 145, 0.72],
  ['twelve-six', '12–6 curveball', '12–6', 77, 2650, 180, 0.86],
  ['slurve', 'Slurve', 'SV', 81, 2550, 123, 0.67],
  ['knuckle-curve', 'Knuckle curve', 'KC', 82, 2750, 158, 0.78],
  ['changeup', 'Changeup', 'CH', 85, 1750, 307, 0.82],
  ['circle-change', 'Circle change', 'CC', 83, 1650, 282, 0.88],
  ['splitter', 'Splitter', 'FS', 87, 1250, 310, 0.46],
  ['forkball', 'Forkball', 'FO', 80, 800, 215, 0.55],
  ['screwball', 'Screwball', 'SC', 77, 2150, 231, 0.81],
  ['knuckleball', 'Knuckleball', 'KN', 70, 75, 0, 0.25],
  ['eephus', 'Eephus', 'EP', 52, 1300, 175, 0.70],
].map(([id, name, abbr, mph, rpm, axis, efficiency]) =>
  ({ id, name, abbr, mph, rpm, axis, efficiency }))

export function releasePoint(hand = 'R', armSlot = 55, stature = 1) {
  const slot = clamp(armSlot, -30, 90)
  return {
    x: (hand === 'L' ? 1 : -1) * (6 + 30 * Math.cos(slot * RAD)) * stature,
    y: (46 + 30 * Math.sin(slot * RAD) + 0.3 * Math.min(slot, 0)) * stature - ZONE_HEIGHT,
    z: 54.5,
  }
}

// Integrate in ft/s. Air density 1.225 kg/m³, mass 145 g, regulation ball.
const R = BALL_RADIUS / 12
const AERO = 0.5 * (1.225 / 35.3147) * Math.PI * R ** 2 / 0.145
const drag = speed => -AERO * speed * (0.34 + 0.06 * clamp((140 - speed) / 60, 0, 1))
const lift = (speed, rpm) => {
  const spin = (2 * Math.PI / 60) * R * rpm / speed
  return AERO * speed * 1.1 * spin / (1 + 1.7 * Math.abs(spin))
}

const DT = 1 / 360
function interpolate(samples, t, dt) {
  const index = Math.min(Math.floor(t / dt), samples.length - 2)
  const a = samples[index], b = samples[index + 1]
  const f = (t - a.t) / (b.t - a.t)
  return {
    x: a.x + f * (b.x - a.x),
    y: a.y + f * (b.y - a.y),
    z: a.z + f * (b.z - a.z),
  }
}

/**
 * Solve for a delivery crossing a chosen plate location. Spin, speed and slot
 * change the approach angle and path even when practicing one exact location.
 * Pass a numeric seed to reproduce a knuckleball's seam flutter.
 */
export function makePitch(options = {}) {
  const preset = PITCHES.find(p => p.id === options.id) ?? PITCHES[0]
  const hand = options.hand === 'L' ? 'L' : 'R'
  const sign = hand === 'L' ? -1 : 1
  const armSlot = clamp(options.armSlot ?? 55, -30, 90)
  const stature = clamp(options.stature ?? 1, .9, 1.12)
  const release = releasePoint(hand, armSlot, stature)
  const target = { x: options.target?.x ?? 0, y: options.target?.y ?? 0 }
  const mph = clamp(options.mph ?? preset.mph, 45, 105)
  const rpm = clamp(options.rpm ?? preset.rpm, 0, 4000)
  const axis = degrees(options.axis ?? preset.axis)
  const effectiveAxis = degrees(sign * (axis + armSlot - 55))
  const efficiency = clamp(options.efficiency ?? preset.efficiency, 0, 1)
  const seed = options.seed ?? Math.random()
  const flutter = preset.id === 'knuckleball' ? 0.12 * Math.exp(-rpm / 350) : 0
  const xDir = Math.sin(effectiveAxis * RAD), yDir = Math.cos(effectiveAxis * RAD)
  let slopeX = (target.x - release.x) / (12 * release.z)
  let slopeY = (target.y - release.y) / (12 * release.z)

  function trace(spinning, samples) {
    let x = release.x / 12, y = release.y / 12, z = release.z
    let vz = -mph * FPS / Math.hypot(slopeX, slopeY, 1)
    let vx = -vz * slopeX, vy = -vz * slopeY
    let t = 0
    while (z > 0) {
      samples?.push({ x: x * 12, y: y * 12, z, t })
      const speed = Math.hypot(vx, vy, vz)
      const d = drag(speed)
      const m = spinning ? lift(speed, rpm * efficiency) : 0
      let mx = xDir * m, my = yDir * m
      if (spinning && flutter) {
        const phase = (rpm / 60 + 0.25) * 2 * Math.PI * t
        mx += sign * AERO * speed * flutter * Math.cos(phase + seed * 12.9898)
        my += AERO * speed * flutter * Math.sin(phase * 1.5 + seed * 78.233)
      }
      // Lift is perpendicular to velocity, so it bends the path without
      // adding energy. Only gravity and drag change the ball's speed.
      const ax = d * vx - mx * vz
      const ay = d * vy - my * vz - G
      const az = d * vz + mx * vx + my * vy
      const last = z + DT * (vz + az * DT / 2) <= 0
      const dt = last ? 2 * z / (Math.sqrt(vz * vz - 2 * az * z) - vz) : DT
      x += dt * (vx + ax * dt / 2)
      y += dt * (vy + ay * dt / 2)
      z = last ? 0 : z + dt * (vz + az * dt / 2)
      vx += ax * dt
      vy += ay * dt
      vz += az * dt
      t += dt
    }
    samples?.push({ x: x * 12, y: y * 12, z: 0, t })
    return { x: x * 12, y: y * 12, t, vx, vy, vz }
  }

  for (let i = 0; i < 8; i++) {
    const end = trace(true)
    const dx = target.x - end.x, dy = target.y - end.y
    if (Math.hypot(dx, dy) < 0.0001) break
    slopeX += dx / (12 * release.z)
    slopeY += dy / (12 * release.z)
  }
  const samples = []
  const end = trace(true, samples)
  const baseline = trace(false)
  function position(t) {
    if (t <= 0) return { ...release }
    if (t < end.t) return interpolate(samples, t, DT)
    if (t === end.t) return { ...target, z: 0 }
    // Short follow-through into the catcher's mitt.
    const dt = t - end.t
    return { x: target.x + 12 * dt * end.vx, y: target.y + 12 * dt * end.vy, z: dt * end.vz }
  }

  return {
    ...preset, hand, armSlot, stature, mph, rpm, axis, effectiveAxis, efficiency, seed, target, release,
    position, duration: end.t, plateMph: Math.hypot(end.vx, end.vy, end.vz) / FPS,
    breakX: end.x - baseline.x, breakY: end.y - baseline.y,
  }
}

// Carry until first ground contact in an unobstructed field. Backspin is an
// estimate from launch angle. A fence crossing is evaluated independently so
// a home run still reports its projected carry, including the distance beyond.
function ballFlight(origin, exitMph, launchAngle, sprayAngle) {
  const dt = 1 / 120
  const horizontal = Math.cos(launchAngle * RAD)
  const spin = clamp(launchAngle * 80, -1000, 2700) * horizontal
  const dx = Math.sin(sprayAngle * RAD), dz = Math.cos(sprayAngle * RAD)
  const fence = 398 - 68 * (Math.abs(sprayAngle) / 45) ** 1.7
  let vx = exitMph * FPS * horizontal, vy = exitMph * FPS * Math.sin(launchAngle * RAD)
  let t = 0, s = 0, h = Math.max(0.01, (ZONE_HEIGHT + origin.y) / 12)
  const samples = [{ ...origin, z: 0, t }]
  let clearsWall = false
  while (h > 0) {
    const speed = Math.hypot(vx, vy)
    const d = drag(speed), m = lift(speed, spin)
    const ax = d * vx - m * vy, ay = d * vy + m * vx - G
    const step = h + dt * (vy + ay * dt / 2) <= 0
      ? 2 * h / (Math.sqrt(vy * vy - 2 * ay * h) - vy)
      : dt
    const previous = s
    s += step * (vx + ax * step / 2)
    h = step < dt ? 0 : h + dt * (vy + ay * step / 2)
    if (previous < fence && s >= fence) clearsWall = h > 8
    vx += ax * step
    vy += ay * step
    t += step
    samples.push({ x: origin.x + 12 * s * dx, y: 12 * h - ZONE_HEIGHT, z: s * dz, t })
  }
  const flight = seconds => interpolate(samples, clamp(seconds, 0, t), dt)
  return { flight, flightTime: t, distance: Math.round(s), clearsWall }
}

// Approximate defensive coverage from standard fielder depths and angles.
// These are training estimates, with no baserunners or team-specific shifts.
const infield = [[55, 0], [100, -37], [138, -14], [138, 14], [100, 37]]
const outfield = [[287, -31], [317, 0], [287, 31]]
function projectPlay({ sprayAngle, launchAngle, exitMph, distance, flightTime, clearsWall }) {
  const angle = Math.abs(sprayAngle)
  if (angle > 45) return 'Foul ball'
  if (clearsWall) return 'Home run'
  if (launchAngle < 10 && distance < 160) {
    const rollSpeed = exitMph * FPS * clamp(0.65 + launchAngle / 120, 0.4, 0.8)
    const fielded = infield.some(([depth, direction]) => {
      const lateral = depth * Math.sin((direction - sprayAngle) * RAD)
      const arrival = depth / rollSpeed
      return Math.abs(lateral) < 5 + 18 * Math.max(0, arrival - 0.55)
    })
    return fielded ? 'Groundout' : 'Single'
  }
  const caught = [...infield, ...outfield].some(([depth, direction]) => {
    const delta = (direction - sprayAngle) * RAD
    const gap = Math.hypot(depth * Math.sin(delta), depth * Math.cos(delta) - distance)
    return gap < 6 + 18 * Math.max(0, flightTime - 0.7)
  })
  if (launchAngle >= 55) return 'Popout'
  if (caught) return launchAngle < 25 ? 'Lineout' : 'Flyout'
  if (distance >= 350 && angle > 13 && angle < 20) return 'Triple'
  return distance >= 284 ? 'Double' : 'Single'
}

function timingLabel(ms) {
  if (Math.abs(ms) <= 15) return 'Perfect'
  if (Math.abs(ms) <= 35) return 'Good'
  if (ms < 0) return ms < -65 ? 'Very early' : 'Early'
  return ms > 65 ? 'Very late' : 'Late'
}

/**
 * swing.time is when the barrel crosses the plate, in seconds since release.
 * swing.x/y locate the sweet spot. Omit swing entirely for a take.
 * Contact uses a forgiving ellipsoid in space and time for controller play.
 */
export function evaluateSwing(pitch, swing) {
  const { x, y } = pitch.target
  const inZone = Math.hypot(Math.max(0, Math.abs(x) - ZONE.width / 2),
    Math.max(0, Math.abs(y) - ZONE.height / 2)) <= BALL_RADIUS
  const swung = Number.isFinite(swing?.time)
  const timingMs = swung ? Math.round((swing.time - pitch.duration) * 1000) : null
  const result = {
    inZone, swung, contact: false, fair: false, hit: false, bases: 0, strike: swung || inZone,
    timingMs, timing: swung ? timingLabel(timingMs) : 'Take',
    quality: 0, exitMph: null, launchAngle: null, sprayAngle: null, distance: null,
    flight: null, flightTime: null, battedType: null,
  }
  if (!swung) {
    return { ...result, outcome: inZone ? 'Called strike' : 'Ball',
      description: inZone ? 'Caught the zone' : 'Outside the zone' }
  }
  const dx = x - (swing.x ?? 0), dy = y - (swing.y ?? 0)
  const timing = (swing.time - pitch.duration) / (0.088 * Math.sqrt(95 / pitch.mph))
  const error = (dx / 11) ** 2 + (dy / 7.5) ** 2 + timing ** 2
  if (error > 1) {
    const description = Math.abs(timing) > 0.8
      ? (timing < 0 ? 'Swing later' : 'Swing earlier')
      : Math.abs(dy / 7.5) > Math.abs(dx / 11)
        ? (dy > 0 ? 'Aim higher' : 'Aim lower')
        : (dx > 0 ? 'Aim farther right' : 'Aim farther left')
    return { ...result, outcome: 'Swing and miss', description }
  }

  const quality = 1 - 0.86 * error ** 0.88
  const batMph = clamp(swing.batMph ?? 74, 45, 90)
  const exitMph = tenth((1.2 * batMph + 0.21 * pitch.plateMph) * (0.15 + 0.85 * quality))
  // The path of the barrel affects launch independently of vertical aim.
  const attack = clamp(swing.attack ?? 8, -19, 35)
  const launchAngle = tenth(clamp(25 + (attack - 8) * 0.86 + dy * 10 + timing * 5, -55, 87))
  const sprayAngle = tenth(clamp((swing.batter === 'L' ? -1 : 1) * 66 * timing + 0.65 * x + dx, -89, 89))
  const battedType = launchAngle < 10 ? 'Ground ball' : launchAngle < 25 ? 'Line drive'
    : launchAngle < 55 ? 'Fly ball' : 'Pop-up'
  const path = ballFlight(pitch.target, exitMph, launchAngle, sprayAngle)
  const outcome = projectPlay({ ...path, exitMph, launchAngle, sprayAngle })
  const fair = outcome !== 'Foul ball'
  const bases = { 'Home run': 4, Triple: 3, Double: 2, Single: 1 }[outcome] ?? 0
  const field = sprayAngle < -12 ? 'left' : sprayAngle > 12 ? 'right' : 'center'
  return {
    ...result, outcome, contact: true, fair, strike: !fair, hit: bases > 0, bases,
    quality, exitMph, launchAngle, sprayAngle, battedType,
    flight: path.flight, flightTime: path.flightTime, distance: path.distance,
    description: fair ? battedType + ' to ' + field : 'Foul down the ' + field + ' side',
  }
}
