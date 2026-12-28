import { AERO, BALL_RADIUS, FRONT, ZONE_HEIGHT, RAD, FPS, G, R, clamp, drag, lift, DT, interpolate, groundSpeed } from './aero.js'
import { readConditions } from './weather.js'
import { battedFlight } from './battedFlight.js'
import { infield, runnerTime } from './infield.js'
import { outfield } from './outfield.js'
export { BALL_RADIUS, ZONE_HEIGHT, groundSpeed } from './aero.js'
import { trackedPitch, savantPitch } from './statcast.js'
import { crossingTime, positionBatter, reachCenter } from './box.js'

// The camera looks from home plate toward the mound. Public x/y are inches
// right/up from the zone center. Positive z is feet toward center field.
export const ZONE = { width: 17, height: 24 }
export const MOUND_HEIGHT = 10
export const RUBBER_TO_FRONT = 60.5 - FRONT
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

function slotRelease(slot, stature) {
  return {
    lateral: (6 + 30 * Math.cos(slot * RAD)) * stature,
    height: (46 + 30 * Math.sin(slot * RAD) + 0.3 * Math.min(slot, 0)) * stature,
  }
}

export function releasePoint(hand = 'R', armSlot = 55, stature = 1, fit) {
  const slot = clamp(armSlot, -30, 90)
  let { lateral, height } = slotRelease(slot, stature)
  if (fit) {
    // A season estimate fixes only the default launch point. Fade its
    // correction over 40° of manual adjustment to keep the slider continuous
    // and extreme slots within the generic rig's reach. Fit heights use the
    // plate as zero, whereas the model's feet are on the raised rubber.
    const base = slotRelease(fit.slot, stature)
    const weight = Math.max(0, 1 - Math.abs(slot - fit.slot) / 40)
    lateral += weight * (fit.lateral - base.lateral)
    height += MOUND_HEIGHT + weight * (fit.height - MOUND_HEIGHT - base.height)
  }
  return { x: hand === 'L' ? lateral : -lateral, y: height - ZONE_HEIGHT, z: 54.5 }
}

/**
 * Solve for a delivery crossing a chosen plate location. Spin, speed and slot
 * change the approach angle and path even when practicing one exact location.
 * Pass a numeric seed to reproduce a knuckleball's seam flutter.
 */
export function makePitch(options = {}) {
  const pitch=buildPitch(options)
  // Model 6 extends fair balls through the outfield pickup and throw.
  // Unversioned pre-model saves have a duration but no tracking metadata.
  pitch.contactModel=options.contactModel??(options.duration!=null&&!options.trackId&&!options.savant?1:6)
  // Animation is independent of the trajectory. Old recordings continue
  // to use their original windup if they lack these optional fields.
  if(options.delivery)pitch.delivery=options.delivery
  if(options.windup)pitch.windup=options.windup
  if(options.rhythm)pitch.rhythm=options.rhythm
  const conditions=readConditions(options.conditions)
  if(conditions)pitch.conditions=conditions
  return pitch
}

function buildPitch(options) {
  if(options.savant)return positionBatter(savantPitch(options.savant,PITCHES),options)
  if(options.trackId){
    const tracked=trackedPitch(options.trackId,PITCHES)
    if(tracked)return positionBatter(tracked,options)
  }
  const preset = PITCHES.find(p => p.id === options.id) ?? PITCHES[0]
  const hand = options.hand === 'L' ? 'L' : 'R'
  const sign = hand === 'L' ? -1 : 1
  const armSlot = clamp(options.armSlot ?? 55, -30, 90)
  const stature = clamp(options.stature ?? 1, .9, 82 / 72)
  const { releaseFit } = options
  const release = releasePoint(hand, armSlot, stature, releaseFit)
  // Retain the old 54.5 ft plane for legacy records and standard practice.
  const extension=Number.isFinite(options.extension)?clamp(options.extension,3,9):null
  if(extension!=null)release.z=RUBBER_TO_FRONT-extension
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
    let t = 0, ax, ay, az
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
      ax = d * vx - mx * vz
      ay = d * vy - my * vz - G
      az = d * vz + mx * vx + my * vy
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
    return { x: x * 12, y: y * 12, t, vx, vy, vz, ax, ay, az }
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
    // Keep the last measured acceleration through the short trip to the
    // mitt so gravity, drag and break don't switch off at the front edge.
    const dt = t - end.t
    return {
      x: target.x + 12 * dt * (end.vx + dt * end.ax / 2),
      y: target.y + 12 * dt * (end.vy + dt * end.ay / 2),
      z: dt * (end.vz + dt * end.az / 2),
    }
  }

  return positionBatter({
    ...preset, hand, armSlot, stature, mph, rpm, axis, effectiveAxis, efficiency, seed, target, release,
    ...(options.motion ? { motion: options.motion } : {}),
    ...(releaseFit ? { releaseFit } : {}),
    ...(extension==null?{}:{extension}),
    position, duration: end.t, plateMph: Math.hypot(end.vx, end.vy, end.vz) / FPS,
    approachAngle: Math.atan2(-end.vy, Math.hypot(end.vx, end.vz)) / RAD,
    breakX: end.x - baseline.x, breakY: end.y - baseline.y,
  },options)
}

// Saved plays from models 1–3 retain their original planar carry. Use the spin
// component lifting the launch plane. A fence is evaluated independently so
// a home run still reports its projected carry, including the distance beyond.
function planarFlight(origin, exitMph, launchAngle, sprayAngle, legacy, impact) {
  const dt = 1 / 120
  const horizontal = Math.cos(launchAngle * RAD)
  const dx = Math.sin(sprayAngle * RAD), dz = Math.cos(sprayAngle * RAD)
  // This planar carry model only applies lift from forward travel.
  // Taper it on near-vertical pop-ups so lift cannot reverse the path.
  const spin = horizontal * (impact
    ? impact.spinRpm * (impact.spinAxis.z * dx - impact.spinAxis.x * dz)
    : clamp(launchAngle * 80, -1000, 2700))
  const fair = Math.abs(sprayAngle) <= 45
  const wallDistance = fair ? 398 - 68 * (Math.abs(sprayAngle) / 45) ** 1.7 : null
  const wallHeight = fair ? 8 : null
  let vx = exitMph * FPS * horizontal, vy = exitMph * FPS * Math.sin(launchAngle * RAD)
  let t = 0, s = 0, h = Math.max(0.01, (ZONE_HEIGHT + origin.y) / 12)
  const z0 = origin.z ?? 0
  const samples = [{ x:origin.x, y:origin.y, z:z0, t }]
  let wallTime = null, heightAtWall = null, clearsWall = false
  while (h > 0) {
    const speed = Math.hypot(vx, vy)
    const d = drag(speed), m = lift(speed, spin)
    const ax = d * vx - m * vy, ay = d * vy + m * vx - G
    const step = h + dt * (vy + ay * dt / 2) <= 0
      ? 2 * h / (Math.sqrt(vy * vy - 2 * ay * h) - vy)
      : dt
    const previous = s, previousHeight = h
    s += step * (vx + ax * step / 2)
    h = step < dt ? 0 : h + dt * (vy + ay * step / 2)
    if (fair && previous < wallDistance && s >= wallDistance) {
      // Use the same piecewise-linear interpolation as flight(t). Never use
      // rounded carry or the height of the next frame to score a new swing.
      const fraction = (wallDistance - previous) / (s - previous)
      wallTime = t + step * fraction
      heightAtWall = previousHeight + fraction * (h - previousHeight)
      clearsWall = legacy ? h > wallHeight : heightAtWall - R > wallHeight
    }
    vx += ax * step
    vy += ay * step
    t += step
    samples.push({ x: origin.x + 12 * s * dx, y: 12 * h - ZONE_HEIGHT, z: z0 + s * dz, t })
  }
  const flight = seconds => interpolate(samples, clamp(seconds, 0, t), dt)
  return { flight, spin, flightTime: t, distance: Math.round(s), wallDistance, wallHeight, wallTime, heightAtWall, clearsWall }
}

// Approximate defensive coverage from standard fielder depths and angles.
// These are training estimates, with no baserunners or team-specific shifts.
// Use the point of interception on the descent, not the projected
// landing point, when deciding whether the nearest fielder can catch it.
function reachable(point, time) {
  const gap = ([range,angle]) => Math.hypot(point.x/12-range*Math.sin(angle*RAD),
    point.z+FRONT-range*Math.cos(angle*RAD))
  return infield.some(f => gap(f) < 6+18*Math.max(0,time-.7)) ||
    outfield.some(f => gap(f) < 6+22*Math.max(0,time-.8))
}

function projectPlay(path, legacy) {
  const { fieldAngle, launchAngle, exitMph, distance, flightTime, clearsWall, heightAtWall, wallDistance } = path
  const sprayAngle = fieldAngle ?? path.sprayAngle
  const angle = Math.abs(sprayAngle)
  if (!(path.fair ?? (angle <= 45))) return 'Foul ball'
  if (clearsWall) return 'Home run'
  if (path.outfield?.bases) return ['','Single','Double','Triple'][path.outfield.bases]
  if (heightAtWall !== null && !legacy) return 'Double'
  if (path.catchTime != null) return launchAngle < 25 ? 'Lineout' : launchAngle < 55 ? 'Flyout' : 'Popout'
  if (path.infieldEnd != null) return path.fielding?.firstTime < runnerTime ? 'Groundout' : 'Single'
  if (launchAngle < 10 && distance < 160) {
    const rollSpeed = groundSpeed(exitMph,launchAngle)
    const fielded = infield.some(([depth, direction]) => {
      const lateral = depth * Math.sin((direction - sprayAngle) * RAD)
      const arrival = depth / rollSpeed
      return Math.abs(lateral) < 5 + 18 * Math.max(0, arrival - 0.55)
    })
    return fielded ? 'Groundout' : 'Single'
  }
  const project = ([depth, direction]) => {
    const delta = (direction - sprayAngle) * RAD
    return [depth * Math.sin(delta), depth * Math.cos(delta)]
  }
  const gap = ([across, along], range) => Math.hypot(across, along - range)
  const fielders = outfield.map(project)
  const nearest = range => Math.min(...fielders.map(fielder => gap(fielder, range)))
  const reach = 6 + 18 * Math.max(0, flightTime - .7)
  const outfieldReach = legacy ? reach : 6 + 22 * Math.max(0, flightTime - .8)
  if (fieldAngle == null) {
    if (launchAngle >= 55) return 'Popout'
    if (infield.some(fielder => gap(project(fielder), distance) < reach) || nearest(distance) < outfieldReach) {
      return launchAngle < 25 ? 'Lineout' : 'Flyout'
    }
  }
  if (distance < 284) return 'Single'
  if (legacy) return distance >= 350 && angle > 13 && angle < 20 ? 'Triple' : 'Double'

  // Estimate where the first outfielder gets to a drive that drops in.
  // After the bounce the ball retains ~30% of horizontal exit speed, slows
  // on grass, and can rebound off the fence. Give each fielder .8 s to read
  // the play and an effective pursuit speed of 22 ft/s.
  const rollSpeed = exitMph * FPS * Math.cos(launchAngle * RAD) * .30
  let pickup = distance, elapsed = 0
  while (flightTime + elapsed < .8 + nearest(pickup) / 22) {
    elapsed += 1 / 120
    const rollTime = Math.min(elapsed, rollSpeed / 6)
    const range = distance + (rollSpeed - 3 * rollTime) * rollTime
    pickup = range <= wallDistance ? range : wallDistance - .27 * (range - wallDistance)
  }

  // Third base is 90 ft up the left foul line. A right-center gap requires
  // a longer relay than the same drive to left. Allow time for the pickup,
  // transfer and tag, then compare with a fast runner rounding two bases.
  const third = 90 / Math.SQRT2
  const relay = Math.hypot(pickup * Math.sin(sprayAngle * RAD) + third,
    pickup * Math.cos(sprayAngle * RAD) - third)
  const tagTime = flightTime + elapsed + .65 + .75 + .25 + relay / (74 * FPS)
  const toThird = 270 / 27 + 1.15 // 27 ft/s plus acceleration and turns
  return tagTime > toThird ? 'Triple' : 'Double'
}

function timingLabel(ms) {
  if (Math.abs(ms) <= 15) return 'Perfect'
  if (Math.abs(ms) <= 35) return 'Good'
  if (ms < 0) return ms < -65 ? 'Very early' : 'Early'
  return ms > 65 ? 'Very late' : 'Late'
}

// A side-on collision between a round barrel and the ball. Approach is
// positive down toward home, attack positive up toward the field. Incoming
// velocity is subtracted below, so these two vectors add for closing speed.
function collision(pitch, batMph, attack, dy, seconds, quality) {
  const approach = pitch.approachAngle * RAD
  const pitchX = pitch.plateMph * Math.cos(approach), pitchY = pitch.plateMph * Math.sin(approach)
  const batX = batMph * Math.cos(attack * RAD), batY = batMph * Math.sin(attack * RAD)
  const vx = pitchX + batX, vy = pitchY + batY

  // A centered reticle aims a quarter inch under the ball. Scale controller
  // offsets to a real barrel and limit how quickly mistiming changes contact
  // height. Pitches high in the zone are harder to get underneath.
  const combinedRadius = BALL_RADIUS + 1.31
  const slipMph = (batY * pitchX - pitchY * batX) / vx
  const liftInches = clamp(slipMph, -1.25, 1.25) * seconds * FPS * 12
  const offset = .25 - .012 * (pitch.contactPoint??pitch.target).y + combinedRadius * dy / 9 + liftInches
  const normal = Math.atan2(vy, vx) + Math.asin(clamp(offset / combinedRadius, -.8, .8))
  const nx = Math.cos(normal), ny = Math.sin(normal)
  // Approximate bat-ball collision efficiency of .21 along the line of
  // centers. Off-barrel and poorly timed contact also costs exit speed.
  const impulse = 1.21 * (vx * nx + vy * ny)
  const outX = impulse * nx - pitchX, outY = impulse * ny - pitchY
  return {
    exitMph: Math.hypot(outX, outY) * (.15 + .85 * quality),
    launchAngle: clamp(Math.atan2(outY, outX) / RAD, -55, 87),
  }
}

// At the edge of the contact window only a fraction of the barrel's
// impulse reaches the ball. Resolve it in three dimensions: the residual
// incoming velocity can carry a nick sideways or back behind the catcher.
// Blend from 45° outward. The subsequent flight determines fair or foul.
function glancingContact(pitch, contact, sprayAngle, timing) {
  const edge = clamp((Math.abs(timing) - .8) / .2, 0, 1)
  const foul = clamp((Math.abs(sprayAngle) - 45) / 7, 0, 1)
  const residual = .82 * edge ** 2 * foul
  if (!residual) return { ...contact, sprayAngle }
  const azimuth = sprayAngle * RAD, elevation = contact.launchAngle * RAD
  const impulse = contact.exitMph * (1 - residual)
  const incoming = pitch.plateMph * residual
  const side = impulse * Math.cos(elevation) * Math.sin(azimuth)
  const forward = impulse * Math.cos(elevation) * Math.cos(azimuth) - incoming * Math.cos(pitch.approachAngle * RAD)
  const up = impulse * Math.sin(elevation) - incoming * Math.sin(pitch.approachAngle * RAD)
  return {
    sprayAngle: Math.atan2(side, forward) / RAD,
    launchAngle: Math.atan2(up, Math.hypot(side, forward)) / RAD,
    exitMph: Math.hypot(side, forward, up),
  }
}

// Tracking in Hard mode only needs the contact test. Integrate the
// outgoing flight once, after the player has finished steering the bat.
function contactError(pitch, swing) {
  const { x, y } = pitch.contactPoint??pitch.target
  const dx = x - (swing.x ?? 0), dy = y - (swing.y ?? 0)
  const timing = (swing.time - crossingTime(pitch)) / (0.088 * Math.sqrt(95 / pitch.mph))
  const relativeX=x-reachCenter(pitch)
  // Beyond the end of the bat or inside the hands, even a well-timed
  // cut can't reach the ball. Keep legacy replays at the old limits.
  const outOfReach=(pitch.boxIn||pitch.boxUp)&&Math.abs(relativeX)>16
  const error = outOfReach?Infinity:(dx / 11) ** 2 + (dy / 7.5) ** 2 + timing ** 2
  return { dx, dy, timing, error, relativeX, outOfReach }
}
export const makesContact = (pitch, swing) => swing.swept ? !!swing.impact : contactError(pitch, swing).error <= 1

/**
 * swing.time is when the barrel reaches the contact plane, in seconds since release.
 * swing.x/y locate the sweet spot. Omit swing entirely for a take.
 * Standard mode uses a forgiving ellipsoid. Swept swings save first touch
 * or a miss, so recordings never need to re-run the collision engine.
 */
export function evaluateSwing(pitch, swing) {
  const { x, y } = pitch.target
  const inZone = Math.hypot(Math.max(0, Math.abs(x) - ZONE.width / 2),
    Math.max(0, Math.abs(y) - ZONE.height / 2)) <= BALL_RADIUS
  const swung = Number.isFinite(swing?.time)
  const timingMs = swung ? Math.round((swing.time - crossingTime(pitch)) * 1000) : null
  const result = {
    inZone, swung, contact: false, fair: false, hit: false, bases: 0, strike: swung || inZone,
    timingMs, timing: swung ? timingLabel(timingMs) : 'Take',
    quality: 0, exitMph: null, launchAngle: null, sprayAngle: null, distance: null,
    flight: null, flightTime: null, battedType: null,
    wallDistance: null, wallHeight: null, wallTime: null, heightAtWall: null, clearsWall: false,
  }
  if (!swung) {
    return { ...result, outcome: inZone ? 'Called strike' : 'Ball',
      description: inZone ? 'Caught the zone' : 'Outside the zone' }
  }
  if (swing.swept && swing.impact) {
    const {exitVelocity:exitMph, launchAngle, sprayAngle, quality}=swing.impact
    return scoreContact(result, swing.impact.origin, {exitMph, launchAngle, sprayAngle, quality}, pitch.contactModel, swing.impact, pitch.conditions)
  }
  const {dx,dy,timing,error,relativeX,outOfReach}=contactError(pitch,swing)
  if (swing.swept || error > 1) {
    const outside=relativeX*(pitch.batter==='L'?-1:1)>0
    const description = outOfReach
      ? (outside?'Out of reach · Move closer to the plate':'Jammed · Back off the plate')
      : Math.abs(timing) > (swing.swept ? .2 : .8) || (swing.swept && !dx && !dy)
      ? (timing < 0 ? 'Swing later' : 'Swing earlier')
      : Math.abs(dy / 7.5) > Math.abs(dx / 11)
        ? (dy > 0 ? 'Aim higher' : 'Aim lower')
        : (dx > 0 ? 'Aim farther right' : 'Aim farther left')
    return { ...result, outcome: 'Swing and miss', description }
  }

  const quality = 1 - 0.86 * error ** 0.88
  const batMph = clamp(swing.batMph ?? 74, 45, 90)
  const attack = clamp(swing.attack ?? 8, -19, 35)
  const legacy = (pitch.contactModel ?? 1) === 1
  // The normal component of the timing error falls off as the barrel
  // sweeps across the ball. Applying all of it vertically was driving
  // early grazes into the ground and late ones to the 87° launch cap.
  const spray = clamp(((swing.batter??pitch.batter) === 'L' ? -1 : 1) * 66 * timing + 0.65 * relativeX + dx, -89, 89)
  const graze = pitch.contactModel >= 3 ? clamp((Math.abs(spray) - 45) / 16, 0, 1) : 0
  const slip = (swing.time - crossingTime(pitch)) * (1 - .82 * graze ** 2 * (3 - 2 * graze))
  const contact = legacy ? {
    exitMph: tenth((1.2 * batMph + 0.21 * pitch.plateMph) * (0.15 + 0.85 * quality)),
    launchAngle: tenth(clamp(25 + (attack - 8) * 0.86 + dy * 10 + timing * 5, -55, 87)),
  } : collision(pitch, batMph, attack, dy, slip, quality)
  // Avoid moving a ball across a foul line by rounding to the displayed tenth.
  const angle = legacy ? tenth(spray) : Math.round(spray * 1e9) / 1e9
  const { exitMph, launchAngle, sprayAngle } = pitch.contactModel >= 3 && Math.abs(angle) > 45
    ? glancingContact(pitch, contact, angle, timing) : { ...contact, sprayAngle: angle }
  return scoreContact(result, pitch.contactPoint??pitch.target, {exitMph, launchAngle, sprayAngle, quality}, pitch.contactModel, undefined, pitch.conditions)
}

function scoreContact(result, origin, contact, model, impact, conditions) {
  const {exitMph, launchAngle, sprayAngle, quality} = contact
  const legacy = !impact && (model ?? 1) === 1
  const path = model >= 4
    ? battedFlight(origin, contact, impact, (p,t) => launchAngle >= 55 || reachable(p,t), model, conditions)
    : planarFlight(origin, exitMph, launchAngle, sprayAngle, legacy, impact)
  const outcome = projectPlay({ ...path, exitMph, launchAngle, sprayAngle }, legacy)
  const battedType = launchAngle < 10 && !(path.fielding && path.catchTime != null) ? 'Ground ball' : launchAngle < 25 ? 'Line drive'
    : launchAngle < 55 ? 'Fly ball' : 'Pop-up'
  const fair = outcome !== 'Foul ball'
  const bases = { 'Home run': 4, Triple: 3, Double: 2, Single: 1 }[outcome] ?? 0
  const bearing = path.fieldAngle ?? sprayAngle
  const field = bearing < -12 ? 'left' : bearing > 12 ? 'right' : 'center'
  return {
    ...result, outcome, contact: true, fair, strike: !fair, hit: bases > 0, bases,
    quality, exitMph: tenth(exitMph), launchAngle: tenth(launchAngle), sprayAngle, battedType,
    ...path, ...(impact ? {impact} : {}),
    description: fair ? battedType + ' to ' + field
      : Math.abs(bearing) >= 160 ? 'Fouled straight back'
      : Math.abs(bearing) > 90 ? 'Fouled back to the ' + field
      : 'Foul down the ' + field + ' side',
  }
}
