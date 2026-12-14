import { caught, flightEnd, playDistance, sprayLabel } from './flight.js'
import { ZONE } from './physics.js'

const lime = '#c0fa37', muted = '#b7c2d0', bg = '#101822'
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
  const scale = Math.min(3.15, 45 / Math.abs(target.y))
  const w = ZONE.width * scale, h = ZONE.height * scale
  return `<g transform="translate(426 82)">
    <rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" stroke="${muted}" stroke-width="1.5" fill="#ffffff07"/>
    <path stroke="#ffffff47" d="${[-1, 1].map(sign =>
      `M${sign * w / 6} ${-h / 2}v${h} M${-w / 2} ${sign * h / 6}h${w}`).join(' ')}"/>
    ${dot(round(target.x * scale), round(-target.y * scale), inZone ? lime : '#ffcf4b')}
  </g>${text(426, 153, inZone ? 'In zone' : 'Out of zone')}`
}

function spray(angle, carry) {
  const theta = angle * Math.PI / 180
  const scale = Math.min(.206, 62 / Math.abs(Math.sin(theta) * carry), 91 / carry)
  const dx = Math.sin(theta), dy = -Math.cos(theta)
  return `<g transform="translate(426 130)">
    <path d="M0 0L-50 -50Q-37 -82 0 -82T50 -50Z" fill="#c0fa370f" stroke="#b7c2d096" stroke-width="1.5"/>
    <path d="M0 0L-25 -25Q0 -54 25 -25Z" fill="#ffffff15"/>
    <path d="M0 -28L14 -14L0 0L-14 -14Z" fill="${bg}" stroke="#b7c2d096"/>
    <path d="M-2 -28h4M-16 -14h4M12 -14h4" stroke="#fff" stroke-width="3"/>
    <path d="M0 0L${round(dx * 59)} ${round(dy * 59)}" stroke="${lime}" stroke-dasharray="3 4" stroke-opacity=".6"/>
    <path d="M0 0L${round(dx * carry * scale)} ${round(dy * carry * scale)}" stroke="${lime}" stroke-width="2.4"/>
    ${dot(round(dx * carry * scale), round(dy * carry * scale))}
  </g>${text(426, 153, sprayLabel(angle).replace('<', '&lt;'))}`
}

// Native SVG hover regions let the user read samples without installing
// listeners when a different record replaces this chart.
function inspect(points, seconds) {
  const stops = points.filter((_, i) => i % 8 === 0)
  return stops.map(({ x, y, height, distance }, i) => {
    const left = i ? (x + stops[i - 1].x) / 2 : 8
    const right = i === stops.length - 1 ? 342 : (x + stops[i + 1].x) / 2
    return `<g opacity="0">
      <set attributeName="opacity" to="1" begin="mouseover" end="mouseout"/>
      <rect x="${left}" y="32" width="${right - left}" height="105" fill="transparent" style="cursor:crosshair"/>
      <g pointer-events="none">
        <path d="M${x} ${y}V130" stroke="#fff" stroke-dasharray="3 3" opacity=".7"/>
        ${dot(x, y, '#fff')}
        <rect x="8" y="5" width="334" height="25" rx="5" fill="#223042"/>
        ${text(17, 23, (seconds * i / (stops.length - 1)).toFixed(2) + ' s', 'start', lime, 700)}
        ${text(165, 23, round(distance) + ' ft out', 'middle', 'white')}
        ${text(332, 23, round(height) + ' ft high', 'end', 'white')}
      </g>
    </g>`
  }).join('')
}

/** Project a reconstructed play into a side view and a small overhead or plate view. */
export function trajectory(pitch, result) {
  const hit = result.contact
  const isCatch = caught(result)
  const duration = hit ? flightEnd(result) : pitch.duration
  const sample = hit ? result.flight : pitch.position
  const points = Array.from({ length: 81 }, (_, i) => {
    const { x, y, z } = sample(duration * (i / 80))
    // A side view follows the spray direction, so even a foul gets true carry.
    const distance = hit ? Math.hypot((x - pitch.target.x) / 12, z) : pitch.release.z - z
    return { distance, height: (y + 30) / 12 }
  })
  const end = points[points.length-1]
  const peak = points.reduce((best, p) => p.height > best.height ? p : best)
  const wall = result.wallDistance
  const showWall = result.fair && end.distance >= wall - 20
  const range = Math.max(end.distance, showWall ? wall : 0, isCatch ? playDistance(result) : 0)
  const scale = 70 / Math.max(peak.height, hit ? 1 : 6)
  const project = d => round(18 + 314 * d / range)
  for (const p of points) {
    p.x = project(p.distance)
    p.y = round(130 - p.height * scale)
  }
  const ticks = [0, .25, .5, .75, 1].map(r => project(r * range))
  const path = points.map(p => p.x + ' ' + p.y).join(' ')
  const apex = (peak.height >= 10 ? Math.round(peak.height) : round(peak.height)) + ' ft'
  const carry = (isCatch || (hit && result.distance >= 10) ? playDistance(result) : round(end.distance)) + ' ft'
  const heading = isCatch ? 'Caught at ' + round(end.distance) + ' ft  ·  ' + round(end.height) + ' ft high'
    : hit ? 'Ball flight' : 'Pitch flight'
  const time = duration.toFixed(2) + ' s'
  const description = isCatch
    ? `Fielder catches a ball with a projected carry of ${carry} in ${time}, ${round(end.distance)} ft from home and ${round(end.height)} ft high`
    : `${heading} of ${carry} in ${time}`
  // SMIL parses hyphens in event references as negative time offsets.
  const id = 'batterboxFlight' + ++sequence
  const wallX = project(wall), wallY = round(130 - result.wallHeight * scale)
  const motion = !globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches

  return `<svg id="${id}" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 500 166"
    style="display:block;width:100%;height:auto;font:14px Inter,sans-serif;letter-spacing:0;text-transform:none;font-variant-numeric:tabular-nums"
    role="img" aria-label="${description}, peak height ${apex}">
    <defs>
      <linearGradient id="${id}-fade" x1="0" y1="0" x2="0" y2="1">
        <stop stop-color="${lime}" stop-opacity=".2"/><stop offset="1" stop-color="${lime}" stop-opacity=".02"/>
      </linearGradient>
    </defs>
    <rect width="500" height="166" rx="12" fill="${bg}"/>
    <path stroke="#ffffff21" d="M352 12V154"/>
    ${text(16, 23, heading, 'start', '#fff', 700)}
    ${motion ? `<g style="cursor:pointer"><title>Replay flight</title>
      <rect x="248" y="4" width="94" height="26" fill="transparent"/>
      <path d="M259 17a6 6 0 1 0 1.5-4M260 9v5h5" fill="none" stroke="${muted}" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.6"/>
    </g>` : ''}
    <g pointer-events="none">${text(334, 23, time, 'end')}</g>
    ${text(426, 23, hit ? 'Spray angle' : 'At the plate', 'middle', '#fff', 700)}
    <path stroke="#ffffff1c" stroke-dasharray="3 4" d="${ticks.map(x => 'M' + x + ' 58V130').join(' ')} M18 60H332 M18 83H332 M18 106H332"/>
    <path d="M18 130H332" stroke="#ffffff4f"/>
    <path d="M${path} V130 H18 Z" fill="url(#${id}-fade)"/>
    <path d="M${path}" stroke="${lime}" stroke-width="2.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
    ${showWall ? `<path d="M${wallX} 52V130" stroke="#ffcf4b99" stroke-dasharray="2 4"/>
      <path d="M${wallX} 130V${wallY}" stroke="#ffcf4b" stroke-width="4"/>
      ${text(334, 46, Math.round(wall) + ' ft wall', 'end', '#ffcf4b')}` : ''}
    ${text(18, 153, hit ? 'Home' : 'Release', 'start')}
    ${isCatch ? '' : text(175, 153, round(range / 2) + ' ft')}
    ${text(334, 153, isCatch ? 'Projected carry ' + carry : carry, 'end', lime, 700)}
    ${text(Math.max(59, Math.min(showWall ? 207 : 291, peak.x)), peak.y - 12, 'Peak ' + apex, 'middle', '#eff5fc')}
    <circle cx="${peak.x}" cy="${peak.y}" r="3.5" fill="${bg}" stroke="${lime}" stroke-width="2"/>
    ${dot(end.x, end.y)}
    ${motion ? `<g pointer-events="none">
      <animateTransform attributeName="transform" type="translate" values="${points.map(p => p.x+' '+p.y).join(';')}" dur="1.28s" begin="0s;${id}.click" fill="freeze"/>
      <circle r="5" fill="white" stroke="${bg}" stroke-width="1.5"/>
    </g>` : ''}
    ${hit ? spray(result.sprayAngle, end.distance) : location(pitch.target, result.inZone)}
    ${inspect(points, duration)}
  </svg>`
}
