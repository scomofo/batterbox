import { FPS, FRONT, RAD, ZONE_HEIGHT } from './aero.js'

// Feet from the back point of home, degrees toward right field.
export const infield = [[55, 0, 'P'], [100, -37, '3B'], [138, -14, 'SS'], [138, 14, '2B'], [100, 37, '1B']]
export const positionNames = {
  P: 'Pitcher', '3B': 'Third base', SS: 'Shortstop', '2B': 'Second base', '1B': 'First base',
  LF: 'Left field', CF: 'Center field', RF: 'Right field',
}
export const fielders = infield.map(([range, angle, position]) => ({
  position,
  x: range * Math.sin(angle * RAD), z: range * Math.cos(angle * RAD),
}))
export const base = 90 / Math.SQRT2
export const runnerTime = 4.25
export const infieldDepth = 165

export function fieldingLabel({fielding, hit, outfield}) {
  if (!fielding) return ''
  const { position, distance, firstTime } = fielding
  const name = positionNames[position]
  if (outfield?.throws.length) {
    const route = [position, ...outfield.throws.map(t=>t.position)].join(' → ')
    return route + ' · ' + outfield.throws.at(-1).arrival.toFixed(2) + ' s'
  }
  if (firstTime == null) return name + ' · Caught at ' + Math.round(distance) + ' ft'
  const margin = Math.abs(runnerTime - firstTime)
  return name + ' · ' + (hit ? 'Safe' : 'Out') + ' by ' + (margin < .01 ? '<0.01' : margin.toFixed(2)) + ' s'
}

// A fielder can reach with the glove before getting a running start.
// Allow less lateral reach near the top of a jump and give the pitcher
// less range while recovering from the delivery. All times start at contact.
function reachable(f, point, time, airborne) {
  const pitcher = f.position === 'P'
  if (time < (pitcher ? .29 : .2)) return false
  const h = (point.y + ZONE_HEIGHT) / 12
  if (airborne && (h < .35 || h > 8)) return false
  const glove = (pitcher ? 3 : 5) * Math.sqrt(1 - (Math.max(0, h - 3) / 5) ** 2)
  const run = 18 * Math.max(0, time - (pitcher ? .7 : .55))
  return Math.hypot(point.x / 12 - f.x, point.z + FRONT - f.z) <= glove + run
}

// Search in flight order. A liner can pass one defender over the glove
// and reach another on the way down. After the bounce, include both the
// hop and deceleration instead of projecting a ray from home plate.
export function intercept(sample, start, end, airborne) {
  const steps = Math.ceil((end - start) * 120)
  for (let i = 0; i <= steps; i++) {
    const t = Math.min(end, start + i / 120)
    const point = sample(t - start)
    if (Math.hypot(point.x / 12, point.z + FRONT) > infieldDepth) break
    const f = fielders.find(f => reachable(f, point, t, airborne))
    if (!f) continue
    let lo = Math.max(start, t - 1 / 120), hi = t
    for (let j = 0; j < 16; j++) {
      const mid = (lo + hi) / 2
      if (reachable(f, sample(mid - start), mid, airborne)) hi = mid
      else lo = mid
    }
    const play = { position: f.position, time: hi }
    if (!airborne) {
      const p = sample(hi - start)
      const toFirst = Math.hypot(p.x / 12 - base, p.z + FRONT - base)
      // Transfer, then a 74 mph throw. The first baseman can take it
      // to the bag instead if that is quicker.
      const throwTime = .55 + toFirst / (74 * FPS)
      play.firstTime = hi + (f.position === '1B' ? Math.min(throwTime, toFirst / 22) : throwTime)
    }
    return play
  }
  return null
}
