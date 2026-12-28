import { caught, directionLabel, fieldOffset, flightEnd, playDistance } from './flight.js'
import { ZONE } from './physics.js'
import { base, fielders, positionNames } from './infield.js'
import { playPosition } from './battedFlight.js'
import { RAD, FRONT } from './aero.js'
import { fenceRadius } from './outfieldPath.js'
import { fielderAt, outfielders, runnerAt } from './outfield.js'

const lime = '#c0fa37', amber = '#ffbd62', muted = '#b7c2d0', bg = '#101822'
const round = n => Math.round(n * 10) / 10
let sequence = 0

function text(x, y, label, align = 'middle', fill = muted, weight = 550) {
  return `<text x="${round(x)}" y="${y}" text-anchor="${align}" fill="${fill}" font-weight="${weight}">${label}</text>`
}

function dot(x, y, color = lime) {
  return `<circle cx="${x}" cy="${y}" r="8" fill="${color}" opacity=".15"/>
    <circle cx="${x}" cy="${y}" r="4.5" fill="${color}" stroke="${bg}" stroke-width="1.6"/>`
}

function location(target, inZone) {
  const scale = Math.min(3.15, 45 / Math.abs(target.y), 62 / Math.abs(target.x))
  const w = ZONE.width * scale, h = ZONE.height * scale
  return `<g transform="translate(426 82)">
    <rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" stroke="${muted}" stroke-width="1.5" fill="#ffffff07"/>
    <path stroke="#ffffff47" d="${[-1, 1].map(sign =>
      `M${sign * w / 6} ${-h / 2}v${h} M${-w / 2} ${sign * h / 6}h${w}`).join(' ')}"/>
    ${dot(round(target.x * scale), round(-target.y * scale), inZone ? lime : '#ffcf4b')}
  </g>${text(426, 153, inZone ? 'In zone' : 'Out of zone')}`
}

// A fixed half pixel per foot keeps the bags, fielders and trace on one
// scale, whether the play is made at the mound or past second base.
function infieldMap(points, play, motion, id, label) {
  const path = points.map(p => [round(p.across / 2), round(-p.forward / 2)])
  const [x,y] = path.at(-1)
  const b = round(base / 2)
  const blue = '#98d6ff'
  const defense = fielders.map(f => {
    const sx = round(f.x / 2), sy = round(-f.z / 2)
    const active = f.position === play?.position
    return `<circle cx="${sx}" cy="${sy}" r="2.8" fill="${active ? blue : '#74839a'}"/>
      ${active ? `<path d="M${sx} ${sy}L${x} ${y}" stroke="${blue}" stroke-width="2"/>` : ''}`
  }).join('')
  return `<g transform="translate(426 130)">
    <path d="M0 0L-59 -59Q0 -108 59 -59Z" fill="#c0fa3710" stroke="#b7c2d096"/>
    <path d="M0 0L-${b} -${b}L0 -${2*b}L${b} -${b}Z" fill="#fff1" stroke="#b7c2d096"/>
    <path d="M-2 -${2*b}h4M-${b+2} -${b}h4M${b-2} -${b}h4" stroke="white" stroke-width="4"/>
    ${defense}
    ${play?.firstTime != null ? `<path d="M${x} ${y}L${b} -${b}" stroke="${blue}" stroke-dasharray="3 3" stroke-width="1.65"/>` : ''}
    <path d="M${path.map(p => p.join(' ')).join(' ')}" fill="none" stroke="${lime}" stroke-width="2.4"/>
    ${dot(x, y)}
    ${motion ? marker(id, path) : ''}
  </g>${text(426, 153, label)}`
}

function spray(angle, points, motion, id, label) {
  const theta = angle * Math.PI / 180
  const scale = Math.min(.206, ...points.map(p => Math.min(62 / Math.abs(p.across), (p.forward<0?8:91) / Math.abs(p.forward))))
  const path = points.map(p => [round(p.across * scale), round(-p.forward * scale)])
  const [x, y] = path.at(-1)
  const dx = Math.sin(theta), dy = -Math.cos(theta)
  return `<g transform="translate(426 130)">
    <path d="M0 0L-50 -50Q-37 -82 0 -82T50 -50Z" fill="#c0fa370f" stroke="#b7c2d096" stroke-width="1.5"/>
    <path d="M0 0L-25 -25Q0 -54 25 -25Z" fill="#ffffff15"/>
    <path d="M0 -28L14 -14L0 0L-14 -14Z" fill="${bg}" stroke="#b7c2d096"/>
    <path d="M-2 -28h4M-16 -14h4M12 -14h4" stroke="#fff" stroke-width="3"/>
    <path d="M0 0L${round(dx * 59)} ${round(dy * 59)}" stroke="${lime}" stroke-dasharray="3 4" stroke-opacity=".6"/>
    <path d="M${path.map(p => p.join(' ')).join(' ')}" fill="none" stroke="${lime}" stroke-width="2.4"/>
    ${dot(x, y)}
    ${motion ? marker(id, path) : ''}
  </g>${text(426, 153, label)}`
}

// The side plot measures carry. Use the entire compass for foul direction
// so a short deflection is legible and a ball behind home stays in view.
// Both markers advance from the same time samples, even as the ball slows.
function foulSpray(points, motion, id, label) {
  const scale = 46 / Math.max(.001, ...points.map(p => Math.hypot(p.across, p.forward)))
  const path = points.map(p => [round(p.across * scale), round(-p.forward * scale)])
  const [x, y] = path.at(-1)
  return `<g transform="translate(426 84)">
    <circle r="46" fill="#ffffff04" stroke="#b7c2d06b" stroke-dasharray="2 4"/>
    <path d="M-50 0H-42M42 0H50M0 -50V-42M0 42V50" stroke="${muted}"/>
    <path d="M-32.53 -32.53A46 46 0 0 1 32.53 -32.53L0 0Z" fill="#c0fa3714"/>
    <path d="M-36 -36L0 0L36 -36" fill="none" stroke="${muted}" stroke-width="1.5"/>
    <path d="M0 -24L12 -12L0 0L-12 -12Z" fill="#ffffff12" stroke="#b7c2d096"/>
    <path d="M-2 -24h4M-14 -12h4M10 -12h4" stroke="#fff" stroke-width="3"/>
    <path d="M${path.map(p => p.join(' ')).join(' ')}" fill="none" stroke="${amber}" stroke-width="2.6"/>
    <path d="M-3 -3h6v4L0 4L-3 1Z" fill="#fff"/>
    ${dot(x, y, amber)}
    ${motion ? marker(id, path) : ''}
  </g>${text(426, 153, label, 'middle', amber, 700)}`
}

function marker(id, path, duration = 1.28, times, ring) {
  const keys = times ? `keyTimes="${times.map(t => t/times.at(-1)).join(';')}" ` : ''
  return `<g pointer-events="none">
    <animateTransform attributeName="transform" type="translate" values="${path.map(p => p.join(' ')).join(';')}" ${keys}dur="${duration}s" begin="0s;${id}.click" fill="freeze"/>
    ${ring ? `<circle r="7" stroke="${ring}" fill="none" stroke-width="2.2"/>`
      : `<circle r="5" fill="white" stroke="${bg}" stroke-width="1.5"/>`}
  </g>`
}

// Keep the full park at one scale. The side view stops at the glove,
// ground or wall. Overhead, the same clock continues through the return.
const fieldScale = .38
const onMap = ({x,z}) => [round(x * fieldScale), round(-z * fieldScale)]
const line = points => 'M' + points.map(p => p.join(' ')).join('L')
const fenceLine = line(Array.from({length:31}, (_,i) => {
  const a = 3 * i - 45, r = fenceRadius(a)
  return onMap({x:r * Math.sin(a * RAD), z:r * Math.cos(a * RAD)})
}))

const blue = '#81d6ff'
function outfieldEvents({outfield,fielding,catchTime,flightTime}) {
  const {reaction,throws,reboundTime,base} = outfield
  const events = []
  if (reboundTime != null) events.push([reboundTime,'Off the wall',amber])
  else if (catchTime == null) events.push([flightTime,'First bounce',lime])
  events.push([fielding.time, (catchTime != null ? 'Caught at ' : 'Pickup at ') + round(fielding.distance) + ' ft',blue])
  for (const [i,leg] of throws.entries()) {
    const label = i < throws.length-1 ? 'Cutoff · ' + leg.position : 'At ' + (base === 3 ? 'third' : 'second')
    events.push([leg.arrival,label,blue])
  }
  if (events.length < 4) events.push([reaction,'First step',blue])
  return events.sort(([a],[b]) => a-b)
}

function outfieldMap(result, events, id, motion, rate, angle) {
  const {fielding:play, outfield} = result
  const {start, glove, throws, reboundTime} = outfield
  // Include the exact instant of a deflection even between sample ticks.
  const times = Array.from({length:81}, (_,i) => play.time * (i/80))
  for (const t of [reboundTime,result.flightTime]) if (t>0 && t<play.time && !times.includes(t)) times.push(t)
  times.sort((a,b) => a-b)
  const batted = times.map(t => {
    const p = playPosition(result,t)
    return onMap({x:p.x/12, z:p.z+FRONT})
  })
  const route = times.map(t => onMap(fielderAt(result,t)))
  const runner = throws.length ? Array.from({length:101},(_,i) => onMap(runnerAt(result,outfield.endTime*i/100))) : null
  const ball = batted.slice(), clock = times.slice()
  for (const leg of throws) {
    ball.push(onMap(leg.from), onMap(leg.to))
    clock.push(leg.release,leg.arrival)
  }
  const b = round(base * fieldScale)
  const run = Math.round(Math.hypot(start.x-glove.x,start.z-glove.z))
  const [x,y] = onMap(glove)
  const rows = events.map(([time,label,color],i) => {
    const y = events.length === 2 ? 191+i*36 : 174+i*25
    return `<circle cx="18" cy="${y-5}" r="3.5" fill="${color}"/>
      ${text(32,y,label,'start','#e9eff5')}${text(271,y,time.toFixed(2)+' s','end',color,700)}`
  }).join('')
  return `<path d="M287 14V250M14 146H272" stroke="#ffffff25"/>
    <g font-size="15">${rows}</g>
    ${text(393,23,positionNames[play.position]+' · '+run+' ft run','middle','#fff',700)}
    <g transform="translate(393 192)">
      <path d="${fenceLine}L0 0Z" stroke="#9aafc2" stroke-width="1.4" fill="#1c3938"/>
      <path d="${fenceLine}" stroke="#af9675" stroke-width="5" fill="none"/>
      <path d="${fenceLine}" stroke="#192e30" stroke-width="1.4" fill="none" transform="scale(.75)"/>
      <path d="M0 0L-43 -43Q0 -79 43 -43Z" fill="#74604c"/>
      <path d="M0 0L-${b} -${b}L0 -${2*b}L${b} -${b}Z" fill="#294b40" stroke="#ffffff9c"/>
      <path d="M-2 -${2*b}h4M-${b+2} -${b}h4M${b-2} -${b}h4M-2 0h4" stroke="#fff" stroke-width="4"/>
      ${outfielders.map(f => {
        const [cx,cy] = onMap(f)
        return `<circle cx="${cx}" cy="${cy}" r="3" fill="${f.position === play.position ? blue : '#77908b'}"/>`
      }).join('')}
      <path d="${line(batted)}" fill="none" stroke="${lime}" stroke-width="2.6"/>
      <path d="${line(route)}" fill="none" stroke="${blue}" stroke-width="2.5" stroke-dasharray="3 3"/>
      ${reboundTime == null ? '' : dot(...batted[times.indexOf(reboundTime)],amber)}
      ${throws.map(leg => `<path d="${line([onMap(leg.from),onMap(leg.to)])}" fill="none" stroke="${blue}" stroke-width="2.25"/>
        ${dot(...onMap(leg.to),blue)}`).join('')}
      ${dot(x,y,blue)}
      ${motion ? marker(id,ball,clock.at(-1)*rate,clock) : ''}
      ${motion ? marker(id,route,play.time*rate,times,blue) : ''}
      ${runner ? motion ? marker(id,runner,outfield.endTime*rate,null,amber) : dot(...runner.at(-1),amber) : ''}
    </g>
    ${text(393,215,angle)}
    <path d="M301 237h17" stroke="${blue}" stroke-width="2.5"/>
    ${text(324,242,'Defense','start',blue)}
    <circle cx="407" cy="237" r="5" stroke="${runner ? amber : lime}" fill="none" stroke-width="2"/>
    ${text(419,242,runner ? 'Runner' : 'Flight','start',runner ? amber : lime)}`
}

// Native SVG hover regions let the user read samples without installing
// listeners when a different record replaces this chart.
function inspect(points, seconds, color) {
  const stops = points.filter((_, i) => i % 8 === 0)
    .map((p, i, a) => ({...p, time: seconds * i / (a.length - 1)}))
    .sort((a,b) => a.x - b.x)
  return stops.map(({ x, y, height, distance, time }, i) => {
    const left = i ? (x + stops[i - 1].x) / 2 : x - 10
    const right = i === stops.length - 1 ? x + 10 : (x + stops[i + 1].x) / 2
    return `<g opacity="0">
      <set attributeName="opacity" to="1" begin="mouseover" end="mouseout"/>
      <rect x="${left}" y="32" width="${right - left}" height="105" fill="transparent" style="cursor:crosshair"/>
      <g pointer-events="none">
        <path d="M${x} ${y}V130" stroke="#fff" stroke-dasharray="3 3" opacity=".7"/>
        ${dot(x, y, '#fff')}
        <rect x="8" y="5" width="334" height="25" rx="5" fill="#223042"/>
        ${text(17, 23, time.toFixed(2) + ' s', 'start', color, 700)}
        ${text(165, 23, round(distance) + ' ft out', 'middle', 'white')}
        ${text(332, 23, round(height) + ' ft high', 'end', 'white')}
      </g>
    </g>`
  }).join('')
}

/** Project a reconstructed play into a side view and a small overhead or plate view. */
export function trajectory(pitch, result) {
  const hit = result.contact
  const foul = hit && !result.fair
  const color = foul ? amber : lime
  const isCatch = caught(result)
  const airborne = hit ? flightEnd(result) : pitch.duration
  const outfield = result.outfield
  const rolling = !!result.roll
  const play = result.fielding
  const infield = result.infieldEnd != null
  const duration = airborne + (rolling ? result.rollTime ?? .46 : 0)
  const sample = hit ? result.flight : pitch.position
  const origin = hit ? sample(0) : pitch.target
  const label = hit ? directionLabel(result).replaceAll('<', '&lt;') : ''
  const points = Array.from({ length: 81 }, (_, i) => {
    const t = duration * (i / 80)
    const p = hit ? playPosition(result, t) : sample(t)
    const distance = hit ? Math.hypot((p.x - origin.x) / 12, p.z - origin.z) : pitch.release.z - p.z
    return { distance, height: (p.y + 30) / 12, ...hit && fieldOffset(result, p, origin) }
  })
  const end = points[points.length-1]
  const peak = points.reduce((best, p) => p.height > best.height ? p : best)
  const wall = result.wallCarry ?? result.wallDistance
  const showWall = result.fair && wall != null && end.distance >= wall - 20
  const range = Math.max(.001, ...points.map(p => p.distance), showWall ? wall : 0, isCatch ? playDistance(result) : 0)
  // Fitting every arc to the full graph makes a near-vertical foul pop
  // look like a long fly. Use equal scales for fouls, with just enough
  // space for the samples on a steep pop or a low liner.
  const height = Math.max(peak.height, hit ? 1 : 6)
  const fit = Math.min(314 / range, 70 / height)
  const width = foul ? Math.max(46, range * fit) : 314
  const scale = foul ? Math.max(18 / height, fit) : 70 / height
  const project = d => round(175 + width * (d / range - .5))
  for (const p of points) {
    p.x = project(p.distance)
    p.y = round(130 - p.height * scale)
  }
  const ticks = [18, 96.5, 175, 253.5, 332]
  const path = points.map(p => p.x + ' ' + p.y).join(' ')
  const apex = (peak.height >= 10 ? Math.round(peak.height) : round(peak.height)) + ' ft'
  const bounce = rolling ? sample(airborne) : null
  const carry = (isCatch || (hit && result.distance >= 10) ? playDistance(result)
    : rolling ? round(Math.hypot((bounce.x - origin.x) / 12, bounce.z - origin.z)) : round(end.distance)) + ' ft'
  const projected = isCatch || foul
  const heading = outfield ? (isCatch ? 'Catch · ' + round(end.height) + ' ft high' : result.wallTime != null ? 'To the wall' : 'Ball flight')
    : play ? positionNames[play.position] + (isCatch ? ' · ' + round(end.distance) + ' ft out' : ' pickup')
    : isCatch ? 'Caught at ' + round(end.distance) + ' ft  ·  ' + round(end.height) + ' ft high'
    : foul ? (end.forward < 0 ? 'Foul behind home' : end.across < 0 ? 'Foul · third-base side' : 'Foul · first-base side')
    : rolling ? 'Ground ball' : hit ? 'Ball flight' : 'Pitch flight'
  const time = !hit&&pitch.extension!=null ? Math.round(duration*1000)+' ms' : duration.toFixed(2)+' s'
  const description = isCatch
    ? `${play ? positionNames[play.position] : 'Fielder'} catches a ball with a projected carry of ${carry} in ${time}, ${round(end.distance)} ft from contact and ${round(end.height)} ft high`
    : outfield && result.wallTime != null ? `The ball reached the wall at ${carry} in ${time}`
    : rolling ? `${heading} bounced at ${carry}, traveled ${round(end.distance)} ft in ${time}`
    : foul ? `${heading} with a projected carry of ${carry} in ${time}`
    : `${heading} of ${carry} in ${time}`
  // SMIL parses hyphens in event references as negative time offsets.
  const id = 'batterboxFlight' + ++sequence
  const wallX = project(wall), wallY = round(130 - result.wallHeight * scale)
  const motion = !globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  const chartHeight = outfield ? 266 : 166
  const rate = outfield ? Math.min(1,3.5/outfield.endTime) : 1
  const events = outfield && outfieldEvents(result)
  const route = outfield ? `, ${label.includes('→') ? 'Spray → field' : 'Spray angle'} ${label}, ${positionNames[play.position]}`
    + events.map(([t,event]) => `, ${t.toFixed(2)} s ${event}`).join('') : ''

  return `<svg id="${id}" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 500 ${chartHeight}"
    style="display:block;width:100%;height:auto;font:14px Inter,sans-serif;letter-spacing:0;text-transform:none;font-variant-numeric:tabular-nums"
    role="img" aria-label="${description}, peak height ${apex}${route || (hit ? ', ' + label : '')}">
    <defs>
      <linearGradient id="${id}-fade" x1="0" y1="0" x2="0" y2="1">
        <stop stop-color="${color}" stop-opacity=".2"/><stop offset="1" stop-color="${color}" stop-opacity=".02"/>
      </linearGradient>
    </defs>
    <rect width="500" height="${chartHeight}" rx="12" fill="${bg}"/>
    ${outfield ? '<g transform="translate(2 1) scale(.81 .87)" font-size="15.5">' : '<path stroke="#ffffff21" d="M352 12V154"/>'}
    ${text(16, 23, heading, 'start', '#fff', 700)}
    ${motion ? `<g style="cursor:pointer"><title>Replay flight</title>
      <rect x="248" y="4" width="94" height="26" fill="transparent"/>
      <path d="M259 17a6 6 0 1 0 1.5-4M260 9v5h5" fill="none" stroke="${muted}" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.6"/>
    </g>` : ''}
    <g pointer-events="none">${text(334, 23, time, 'end')}</g>
    ${outfield ? '' : text(426, 23, infield ? (play?.firstTime != null ? 'Play at first' : 'Infield') : label.includes('→') ? 'Spray → field' : hit ? 'Spray angle' : 'At the plate', 'middle', '#fff', 700)}
    <path stroke="#ffffff1c" stroke-dasharray="3 4" d="${ticks.map(x => 'M' + x + ' 58V130').join(' ')} M18 60H332 M18 83H332 M18 106H332"/>
    <path d="M18 130H332" stroke="#ffffff4f"/>
    <path d="M${path} V130 H${points[0].x} Z" fill="url(#${id}-fade)"/>
    <path d="M${path}" stroke="${color}" stroke-width="2.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
    ${showWall ? `<path d="M${wallX} 52V130" stroke="#ffcf4b99" stroke-dasharray="2 4"/>
      <path d="M${wallX} 130V${wallY}" stroke="#ffcf4b" stroke-width="4"/>
      ${text(334, 46, Math.round(result.wallDistance) + ' ft wall', 'end', '#ffcf4b')}` : ''}
    ${text(rolling ? 18 : Math.max(18, points[0].x - 35), 153, hit ? 'Home' : 'Release', 'start')}
    ${projected || rolling ? '' : text(175, 153, round(range / 2) + ' ft')}
    ${text(334, 153, rolling ? 'First bounce ' + carry + ' · ' + round(end.distance) + ' ft out' : projected ? 'Projected carry ' + carry : carry, 'end', color, 700)}
    ${text(Math.max(59, Math.min(showWall ? 207 : 291, peak.x)), peak.y - 12, 'Peak ' + apex, 'middle', '#eff5fc')}
    <circle cx="${peak.x}" cy="${peak.y}" r="3.5" fill="${bg}" stroke="${color}" stroke-width="2"/>
    ${dot(end.x, end.y, color)}
    ${motion ? marker(id, points.map(p => [p.x, p.y]), outfield ? duration*rate : undefined) : ''}
    ${inspect(points, duration, color)}
    ${outfield ? '</g>' + outfieldMap(result,events,id,motion,rate,label)
      : infield ? infieldMap(points, play, motion, id, label) : foul ? foulSpray(points, motion, id, label) : hit ? spray(result.sprayAngle, points, motion, id, label) : location(pitch.target, result.inZone)}
  </svg>`
}
