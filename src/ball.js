import { impactTime } from './box.js'

// A continuous spherical seam. The two leather panels meet along this curve,
// whose squared radius is (a + b)². Both ends of each stitch follow the skin.
const TAU = 2 * Math.PI
const stitches = Array.from({ length: 108 }, (_, i) => {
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
function rotation(pitch, angle) {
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

// Seeded leather grain rotates with the cover. Only resolve it close up.
let grainSeed = 108
function noise() {
  grainSeed = (Math.imul(grainSeed, 1664525) + 1013904223) >>> 0
  return grainSeed / 4294967296
}
const pores = Array.from({ length: 3600 }, () => {
  const z = noise() * 2 - 1
  const azimuth = noise() * TAU
  const radius = Math.sqrt(1 - z*z)
  return [Math.cos(azimuth) * radius, Math.sin(azimuth) * radius, z]
})

function grain(ctx, radius, [a,b,c]) {
  const count = Math.min(pores.length, Math.round(radius * radius * 2))
  const specks = new Path2D()
  const size = Math.max(.65, radius * .014)
  for (let n = 0; n < count; n++) {
    const [i,j,k] = pores[n]
    if (a[2]*i + b[2]*j + c[2]*k < .25) continue
    const x = radius * (a[0]*i + b[0]*j + c[0]*k)
    const y = -radius * (a[1]*i + b[1]*j + c[1]*k)
    specks.rect(x, y, size, size * .72)
  }
  ctx.fillStyle = '#6c51401b'
  ctx.fill(specks)
  ctx.save()
  ctx.translate(size * .4, size * .7)
  ctx.fillStyle = '#ffffff85'
  ctx.fill(specks)
  ctx.restore()
}

function seams(ctx, radius, basis, blur) {
  const [a, b, c] = basis
  const line = new Path2D()
  const detail = !blur && radius >= 7
  const laces = detail && new Path2D()
  const stride = radius < 14 ? 2 : 1
  const x = ([i,j,k]) => radius * (a[0]*i + b[0]*j + c[0]*k)
  const y = ([i,j,k]) => -radius * (a[1]*i + b[1]*j + c[1]*k)
  let visible = false
  for (let n = 0; n <= stitches.length; n += blur && radius < 10 ? 3 : 1) {
    const [p, left, right] = stitches[n % stitches.length]
    if (p[0]*a[2] + p[1]*b[2] + p[2]*c[2] <= 0) {
      visible = false
      continue
    }
    const px = x(p), py = y(p)
    if (visible) line.lineTo(px, py)
    else line.moveTo(px, py)
    visible = true
    if (detail && n % stride === 0 && n < stitches.length) {
      laces.moveTo(x(left), y(left))
      laces.lineTo(px, py)
      laces.lineTo(x(right), y(right))
    }
  }

  ctx.strokeStyle = blur ? '#aa3331bd' : '#77352945'
  ctx.lineWidth = Math.max(.95, radius * .118)
  ctx.stroke(line)
  if (blur) return
  ctx.lineWidth = Math.max(.53, radius * .026)
  ctx.strokeStyle = detail ? '#903730' : '#b3413edb'
  ctx.stroke(line)
  if (detail) {
    ctx.lineWidth = Math.max(.62, radius * .038)
    ctx.strokeStyle = '#bd2227'
    ctx.stroke(laces)
    ctx.lineWidth *= .36
    ctx.strokeStyle = '#ff755a91'
    ctx.stroke(laces)
  }
}

// Keep the leather orientation at the instant of contact. The outgoing
// ball spins about the axis perpendicular to its own launch plane.
function afterContact(basis,spray,angle){
  const x=Math.cos(spray), z=Math.sin(spray)
  const c=Math.cos(angle), s=Math.sin(angle)
  return basis.map(([i,j,k])=>{
    const along=(1-c)*(x*i+z*k)
    return [c*i-s*z*j+x*along,c*j+s*(z*i-x*k),c*k+s*x*j+z*along]
  })
}

export function drawBaseball(c, pos, pitch, t, marker = false, exposure = .001, hit = null, calibrated = false) {
  const {x, y, r} = pos
  if (!(r > 0)) return
  const speed = (hit ? hit.spin : pitch.rpm) * TAU / 60
  const angle = speed * (hit ? pos.seconds : marker ? pitch.duration : t)
  const contact = hit && rotation(pitch, pitch.rpm * TAU / 60 * impactTime(pitch))
  const orientation = theta => hit
    ? afterContact(contact,hit.sprayAngle*Math.PI/180,theta)
    : rotation(pitch,theta)
  c.save()
  c.translate(x, y)
  c.beginPath()
  c.arc(0, 0, r, 0, TAU)

  const leather = c.createRadialGradient(-r*.4, -r*.48, 0, 0, 0, r)
  leather.addColorStop(0, '#ffffff')
  leather.addColorStop(.34, '#fffdf4')
  leather.addColorStop(.62, '#f9f4e9')
  leather.addColorStop(.83, '#e1e1dd')
  leather.addColorStop(.96, '#a8b0bc')
  leather.addColorStop(1, '#8a919c')
  c.shadowColor = '#08132299'
  c.shadowBlur = calibrated ? 0 : marker ? 4 : 1.6
  c.shadowOffsetY = calibrated ? 0 : .7
  // A narrow ambient shadow preserves separation over the pitcher's
  // white jersey. Fade it with distance as the leather resolves.
  if(!calibrated && !marker && r<9){
    c.strokeStyle = 'rgba(12,23,39,'+(.55*Math.min(1,(9-r)/4))+')'
    c.lineWidth = 1.25
    c.stroke()
  }
  c.fillStyle = leather
  c.fill()
  c.shadowColor = 'transparent'
  c.shadowOffsetY = c.shadowBlur = 0
  c.clip()
  c.lineCap = c.lineJoin = 'round'

  // Integrate over the shutter interval that ends at this frame. At
  // 2,350 rpm an instantaneous seam would jump 235° per 60 Hz refresh.
  // Blend into a sharp stitch pattern as spin or playback speed falls.
  const sweep = marker ? 0 : speed * Math.min(exposure, hit ? pos.seconds : t)
  const smear = Math.min(1, Math.abs(sweep) * r / 3)
  const alpha = c.globalAlpha
  if (smear > 0) {
    const count = Math.min(r < 5 ? 3 : 9, Math.ceil(Math.abs(sweep) * r * .6))
    c.globalAlpha = alpha * smear / count
    for (let i = 0; i < count; i++) {
      seams(c, r, orientation(angle - sweep * (i + .5) / count), true)
    }
  }
  if (smear < 1) {
    const basis = orientation(angle - sweep * .5)
    c.globalAlpha = alpha * (1 - smear)
    if (r >= 12) grain(c, r, basis)
    seams(c, r, basis, false)
  }
  c.globalAlpha = alpha

  // The leather and threads share a warm western key and cool stadium rim.
  const key = c.createLinearGradient(-r, -r*.45, r, r*.45)
  key.addColorStop(0, '#ffc078d6')
  key.addColorStop(.22, '#ffe3a436')
  key.addColorStop(.43, '#ffffff00')
  key.addColorStop(.79, '#17203924')
  key.addColorStop(1, '#0813294f')
  c.fillStyle = key
  c.fill()
  const rim = c.createRadialGradient(0, 0, r*.82, 0, 0, r)
  rim.addColorStop(0, '#e0f3ff00')
  rim.addColorStop(.66, '#e0f3ff27')
  rim.addColorStop(1, '#f4fbfff2')
  c.fillStyle = rim
  c.fill()
  c.restore()
}
