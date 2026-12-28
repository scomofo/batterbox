import { FRONT, ZONE_HEIGHT, RAD, FPS, G, R, clamp, drag, lift, interpolate, groundSpeed } from './aero.js'
import { surfaceResponse } from './weather.js'
import { infieldDepth, intercept, runnerTime } from './infield.js'
import { resolveOutfield, setAtFence } from './outfield.js'
import { fenceDistance as fence } from './outfieldPath.js'

// Flight is measured from contact. Chalk, bases and the wall are fixed to
// the BACK tip of the plate, even when the hitter moves in the box.
const height = p => (p.y + ZONE_HEIGHT) / 12
const fieldAngle = p => Math.atan2(p.x / 12, p.z + FRONT) / RAD
const fieldRange = p => Math.hypot(p.x / 12, p.z + FRONT)
const alongLine = p => (p.z + FRONT + Math.abs(p.x / 12)) / Math.SQRT2
const fair = p => (p.z + FRONT - Math.abs(p.x / 12)) / Math.SQRT2 >= -R
const carry = (p, origin) => Math.hypot((p.x - origin.x) / 12, p.z - (origin.z ?? 0))

// Share the piecewise flight and roll between the players, ball and charts.
// The airborne clock stops at the first bounce. The play clock continues.
export function playPosition(result, seconds) {
  if (result.outfield) return (result.travel??result.flight)(Math.min(seconds,result.fielding.time))
  if (result.roll && seconds > result.flightTime) {
    return result.roll(Math.min(result.rollTime, seconds - result.flightTime))
  }
  return result.flight(seconds)
}

// 3D contact gives the spin vector immediately after impact. Standard
// contact has no friction impulse. Estimate its tilt from the horizontal
// cut, tapering on weak deflections, straight shots and balls hit back.
function rotation({sprayAngle, launchAngle, quality}, impact) {
  if (impact) return {spin:impact.spinRpm, spinAxis:impact.spinAxis}
  const a = sprayAngle * RAD
  const back = clamp(launchAngle * 80, -1000, 2700)
  const side = 1200 * Math.sin(2 * a) * Math.max(0, Math.cos(a)) * Math.sqrt(quality)
  const spin = Math.hypot(back, side)
  const axis = spin ? {x:-Math.cos(a)*back/spin, y:side/spin, z:Math.sin(a)*back/spin} : {x:0,y:0,z:1}
  return {spin, spinAxis:axis}
}

// Use the same interpolation for the ruling and the rendered crossing.
// The wall radius varies with the ball's *current* bearing.
function crossing(lo, hi, passed) {
  for (let i=0; i<32; i++) {
    const mid = (lo + hi) / 2
    if (passed(mid)) hi = mid
    else lo = mid
  }
  return hi
}

// After dirt contact use the actual landing tangent, a small first hop
// and rolling resistance. A bounding ball near a line may still change
// sides until it passes first/third or stops short of the bag.
function groundPath(landing, vx, vy, vz, {exitMph, launchAngle}, wet) {
  const rollAngle = Math.atan2(vx, vz) / RAD
  const dx = Math.sin(rollAngle * RAD), dz = Math.cos(rollAngle * RAD)
  const speed = Math.min(Math.hypot(vx,vz), groundSpeed(exitMph, launchAngle))
  const {resistance,restitution} = surfaceResponse(wet)
  const stop = speed / resistance, bounce = clamp(-vy * .32, 0, 7) * restitution
  const roll = seconds => {
    const t = clamp(seconds, 0, stop)
    const d = t * (speed - resistance / 2 * t)
    const h = Math.max(0, seconds * (bounce - G * seconds / 2))
    return {x:landing.x + 12*d*dx, y:12*h - ZONE_HEIGHT, z:landing.z + d*dz}
  }
  const atBase = t => alongLine(roll(t)) >= 90
  const decision = atBase(0) ? 0 : atBase(stop) ? crossing(0, stop, atBase) : stop
  const point = roll(decision)
  // A ball headed back towards the screen has already left play.
  // Show through the base if the bounce changes the decision.
  const changed = fair(point) !== fair(landing)
  const rollTime = changed ? Math.max(.46, decision) : .46
  return {roll, rollAngle, rollTime, point, decision}
}

export function battedFlight(origin, contact, impact, canCatch, model, conditions) {
  const windX = (conditions?.cross ?? 0) * FPS, windZ = (conditions?.out ?? 0) * FPS
  const wet = conditions?.wet ?? 0
  const {exitMph, launchAngle, sprayAngle} = contact
  const {spin, spinAxis:axis} = rotation(contact, impact)
  const dt = 1 / 120
  const cos = Math.cos(launchAngle * RAD)
  const dx = Math.sin(sprayAngle * RAD), dz = Math.cos(sprayAngle * RAD)
  let vx = exitMph * FPS * cos * dx, vz = exitMph * FPS * cos * dz
  let vy = exitMph * FPS * Math.sin(launchAngle * RAD)
  let t = 0, x = origin.x / 12, z = origin.z ?? 0, h = Math.max(.01, height(origin))
  const samples = [{x:origin.x, y:origin.y, z, t}]
  const flight = seconds => interpolate(samples, clamp(seconds, 0, t), dt)
  let boundary = null
  while (h > 0) {
    // The grandstand shelters low drives. Compute drag and lift in the
    // moving air, but integrate position and wall crossings in field space.
    const exposure = .2 + .8 * Math.min(1, h / 50)
    const rx = vx - windX * exposure, rz = vz - windZ * exposure
    const speed = Math.hypot(rx,vy,rz)
    const d = drag(speed)
    // omega cross velocity. Only transverse spin generates lift.
    // Retain the pop-up taper as the launch approaches vertical.
    const mx = axis.y*rz - axis.z*vy, my = axis.z*rx - axis.x*rz, mz = axis.x*vy - axis.y*rx
    const transverse = Math.hypot(mx,my,mz)
    const m = transverse > 1e-9 ? lift(speed, spin * cos * transverse / speed) * speed / transverse : 0
    const ax = d*rx + m*mx, ay = d*vy + m*my - G, az = d*rz + m*mz
    const last = h + dt * (vy + dt * ay / 2) <= 0
    const step = last ? 2*h / (Math.sqrt(vy*vy - 2*ay*h) - vy) : dt
    const before = t
    x += step * (vx + step*ax/2)
    h = last ? 0 : h + step * (vy + step*ay/2)
    z += step * (vz + step*az/2)
    vx += step*ax
    vy += step*ay
    vz += step*az
    t += step
    const p = {x:12*x, y:12*h-ZONE_HEIGHT, z, t}
    samples.push(p)
    if (boundary == null && fieldRange(p) >= fence(p)) {
      boundary = crossing(before, t, s => {
        const q = flight(s)
        return fieldRange(q) >= fence(q)
      })
    }
  }
  const landing = flight(t)
  const distance = Math.round(carry(landing,origin))
  const path = {flight, flightTime:t, spin, spinAxis:axis, distance,
    wallTime:null, heightAtWall:null, clearsWall:false}
  let point = landing
  const liner = model >= 5 && launchAngle < 10 && intercept(flight, 0, t, true)
  if (liner && fair(flight(liner.time))) {
    point = flight(liner.time)
    path.catchTime = liner.time
    path.fielding = {...liner, distance:carry(point,origin)}
  } else if (boundary != null) {
    // Passing outside a foul pole stays foul even if the projected
    // trajectory would bend back into fair territory beyond the fence.
    point = flight(boundary)
    if (fair(point)) {
      path.wallTime = boundary
      path.wallCarry = carry(point,origin)
      path.heightAtWall = height(point)
      path.clearsWall = path.heightAtWall - R > 8
    }
    if(model>=6 && path.wallTime!=null && !path.clearsWall && path.heightAtWall<=7.5){
      const time=crossing(t/2,boundary,s=>height(flight(s))<=7.5)
      const glove=flight(time)
      if(fair(glove)&&setAtFence(glove,time)){
        point=glove
        path.catchTime=time
        path.wallTime=path.heightAtWall=null
        delete path.wallCarry
      }
    }
  } else if (launchAngle >= 10 || distance >= 160) {
    const glove = Math.min(launchAngle < 25 ? 4 : 5.5, height(flight(t/2)) * .9)
    const time = crossing(t/2, t, s => height(flight(s)) <= glove)
    const catchPoint = flight(time)
    if (fair(catchPoint) && canCatch(catchPoint,time)) {
      path.catchTime = time
      point = catchPoint
    }
  }
  if (boundary==null && path.catchTime==null && distance<160 && (launchAngle<10 || model>=6&&fair(landing))) {
    const ground = groundPath(landing,vx,vy,vz,contact,wet)
    point = ground.point
    path.roll = ground.roll
    path.rollAngle = ground.rollAngle
    path.rollTime = ground.rollTime
    if (model >= 5) {
      const pickup = intercept(ground.roll, t, runnerTime, false)
      const glove = pickup && ground.roll(pickup.time - t)
      // Before first or third, a touch on the line makes the ball fair
      // even if an untouched roller would eventually have drifted foul.
      const early = pickup && pickup.time < t + ground.decision
      if (pickup && fair(early ? glove : point)) {
        path.rollTime = pickup.time - t
        path.fielding = {...pickup, distance:carry(glove,origin)}
        if(model>=6)path.fielding.glove={x:glove.x/12,z:glove.z+FRONT}
        if (early) point = glove
      } else if (fair(point)) {
        // A grounder that reaches the grass before the runner gets to
        // first can continue on the outfield clock in model 6.
        path.rollTime = crossing(0, Math.max(0, runnerTime - t), s => fieldRange(ground.roll(s)) >= infieldDepth)
      }
    }
  }
  path.fair = fair(point)
  if (model >= 5 && path.fair && (path.fielding || path.roll)) {
    path.infieldEnd = path.fielding?.time ?? t + path.rollTime
  }
  path.fieldPoint = point
  path.fieldAngle = fieldAngle(point)
  path.wallDistance = path.fair ? fence(point) : null
  path.wallHeight = path.fair ? 8 : null
  // Report aerodynamic bend only, excluding ground travel and the
  // lateral position of the bat relative to home.
  const end = path.roll ? landing : point
  path.bendFt = dz * (end.x-origin.x)/12 - dx * (end.z - (origin.z??0))
  if (model >= 6) resolveOutfield(path, contact, {vx,vy,vz,wet})
  return path
}
