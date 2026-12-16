import { caught, flightEnd, playDistance, sprayLabel } from './flight.js'
import { ZONE } from './physics.js'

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

// The side plot measures carry. Use the entire compass for foul direction
// so a short deflection is legible and a ball behind home stays in view.
// Both markers advance from the same time samples, even as the ball slows.
function foulSpray(angle, points, motion, id) {
  const scale = 46 / Math.max(.001, ...points.map(p => p.distance))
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
  </g>${text(426, 153, sprayLabel(angle).replace('<', '&lt;'), 'middle', amber, 700)}`
}

function marker(id, path) {
  return `<g pointer-events="none">
    <animateTransform attributeName="transform" type="translate" values="${path.map(p => p.join(' ')).join(';')}" dur="1.28s" begin="0s;${id}.click" fill="freeze"/>
    <circle r="5" fill="white" stroke="${bg}" stroke-width="1.5"/>
  </g>`
}

// Native SVG hover regions let the user read samples without installing
// listeners when a different record replaces this chart.
function inspect(points, seconds, color) {
  const stops = points.filter((_, i) => i % 8 === 0)
  return stops.map(({ x, y, height, distance }, i) => {
    const left = i ? (x + stops[i - 1].x) / 2 : x - 10
    const right = i === stops.length - 1 ? x + 10 : (x + stops[i + 1].x) / 2
    return `<g opacity="0">
      <set attributeName="opacity" to="1" begin="mouseover" end="mouseout"/>
      <rect x="${left}" y="32" width="${right - left}" height="105" fill="transparent" style="cursor:crosshair"/>
      <g pointer-events="none">
        <path d="M${x} ${y}V130" stroke="#fff" stroke-dasharray="3 3" opacity=".7"/>
        ${dot(x, y, '#fff')}
        <rect x="8" y="5" width="334" height="25" rx="5" fill="#223042"/>
        ${text(17, 23, (seconds * i / (stops.length - 1)).toFixed(2) + ' s', 'start', color, 700)}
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
  const duration = foul ? result.flightTime : hit ? flightEnd(result) : pitch.duration
  const sample = hit ? result.flight : pitch.position
  const origin = hit ? sample(0) : pitch.target
  const points = Array.from({ length: 81 }, (_, i) => {
    const { x, y, z } = sample(duration * (i / 80))
    // A side view follows the spray direction, so even a foul gets true carry.
    const across = (x - origin.x) / 12
    const forward = hit ? z - origin.z : z
    const distance = hit ? Math.hypot(across, forward) : pitch.release.z - z
    return { distance, height: (y + 30) / 12, across, forward }
  })
  const end = points[points.length-1]
  const peak = points.reduce((best, p) => p.height > best.height ? p : best)
  const wall = result.wallDistance
  const showWall = result.fair && end.distance >= wall - 20
  const range = Math.max(.001, end.distance, showWall ? wall : 0, isCatch ? playDistance(result) : 0)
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
  const carry = (isCatch || (hit && result.distance >= 10) ? playDistance(result) : round(end.distance)) + ' ft'
  const projected = isCatch || foul
  const heading = isCatch ? 'Caught at ' + round(end.distance) + ' ft  ·  ' + round(end.height) + ' ft high'
    : foul ? (end.forward < 0 ? 'Foul behind home' : end.across < 0 ? 'Foul · third-base side' : 'Foul · first-base side')
    : hit ? 'Ball flight' : 'Pitch flight'
  const time = !hit&&pitch.extension!=null ? Math.round(duration*1000)+' ms' : duration.toFixed(2)+' s'
  const description = isCatch
    ? `Fielder catches a ball with a projected carry of ${carry} in ${time}, ${round(end.distance)} ft from home and ${round(end.height)} ft high`
    : foul ? `${heading} with a projected carry of ${carry} in ${time}`
    : `${heading} of ${carry} in ${time}`
  // SMIL parses hyphens in event references as negative time offsets.
  const id = 'batterboxFlight' + ++sequence
  const wallX = project(wall), wallY = round(130 - result.wallHeight * scale)
  const motion = !globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches

  return `<svg id="${id}" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 500 166"
    style="display:block;width:100%;height:auto;font:14px Inter,sans-serif;letter-spacing:0;text-transform:none;font-variant-numeric:tabular-nums"
    role="img" aria-label="${description}, peak height ${apex}${foul ? ', ' + sprayLabel(result.sprayAngle) : ''}">
    <defs>
      <linearGradient id="${id}-fade" x1="0" y1="0" x2="0" y2="1">
        <stop stop-color="${color}" stop-opacity=".2"/><stop offset="1" stop-color="${color}" stop-opacity=".02"/>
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
    <path d="M${path} V130 H${points[0].x} Z" fill="url(#${id}-fade)"/>
    <path d="M${path}" stroke="${color}" stroke-width="2.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
    ${showWall ? `<path d="M${wallX} 52V130" stroke="#ffcf4b99" stroke-dasharray="2 4"/>
      <path d="M${wallX} 130V${wallY}" stroke="#ffcf4b" stroke-width="4"/>
      ${text(334, 46, Math.round(wall) + ' ft wall', 'end', '#ffcf4b')}` : ''}
    ${text(Math.max(18, points[0].x - 35), 153, hit ? 'Home' : 'Release', 'start')}
    ${projected ? '' : text(175, 153, round(range / 2) + ' ft')}
    ${text(334, 153, projected ? 'Projected carry ' + carry : carry, 'end', color, 700)}
    ${text(Math.max(59, Math.min(showWall ? 207 : 291, peak.x)), peak.y - 12, 'Peak ' + apex, 'middle', '#eff5fc')}
    <circle cx="${peak.x}" cy="${peak.y}" r="3.5" fill="${bg}" stroke="${color}" stroke-width="2"/>
    ${dot(end.x, end.y, color)}
    ${motion ? marker(id, points.map(p => [p.x, p.y])) : ''}
    ${foul ? foulSpray(result.sprayAngle, points, motion, id) : hit ? spray(result.sprayAngle, end.distance) : location(pitch.target, result.inZone)}
    ${inspect(points, duration, color)}
  </svg>`
}
