import { impactTime } from './box.js'
import { rotation, stitches, SPIN_UP } from './leather.js'

const TAU = 2 * Math.PI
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
  ctx.fillStyle = '#6c514021'
  ctx.fill(specks)
  ctx.save()
  ctx.translate(size * .4, size * .7)
  ctx.fillStyle = '#fffadb57'
  ctx.fill(specks)
  ctx.restore()
}

// The pole of a four-seam grip lies along the cover's z axis. Other
// grips use x. Unwrap the leather around each pole. Longitude is linear
// with rotation, so the difference of two row integrals gives an exact
// average over the shutter interval, without discrete "ghost" seams.
const columns = 512, rows = 192, stride = (columns+1)*2
function cover(fourSeam) {
  const layer = document.createElement('canvas')
  layer.width = columns
  layer.height = rows
  const g = layer.getContext('2d', {willReadFrequently:true})
  g.lineCap = g.lineJoin = 'round'
  const unwrap = ([i,j,k]) => {
    const [x,y,z] = fourSeam ? [i,j,k] : [j,k,i]
    return [columns * (Math.atan2(y,x)/TAU+.5), rows * (z+1)/2, Math.hypot(x,y)]
  }
  const points = stitches.map(stitch => stitch.map(unwrap))
  // The map stretches near the poles. Correct each thread's width for
  // its latitude and repeat the short segments that cross the map edge.
  function draw(lace,width,color) {
    g.lineWidth = width
    g.strokeStyle = color
    for (let i=0; i<points.length; i++) {
      const [[u,v,cos],left,right] = points[i]
      const scaleX = columns/(TAU*cos), scaleY = rows*cos/2
      for (const start of [u, u<columns/2 ? u+columns : u-columns]) {
        if (start < -64 || start > columns+64) continue
        g.setTransform(scaleX,0,0,scaleY,start,v)
        g.beginPath()
        const line = ([x,y]) => {
          const delta = x-u
          g.moveTo(0,0)
          g.lineTo((delta-columns*Math.round(delta/columns))/scaleX,(y-v)/scaleY)
        }
        if (lace) { line(left); line(right) }
        else line(points[(i+1)%points.length][0])
        g.stroke()
      }
    }
  }
  draw(false,.108,'#7839292d')
  draw(false,.021,'#69332adc')
  draw(true,.048,'#661b1795')
  draw(true,.033,'#ac1016')
  draw(true,.011,'#ff5a4796')
  const data = g.getImageData(0,0,columns,rows).data
  // Prefix sums of opacity and premultiplied red. Green and blue stay
  // constant. The recessed channel is darker than the raised thread.
  const sums = new Float32Array(rows*stride)
  for (let y=0; y<rows; y++) {
    for (let x=0; x<columns; x++) {
      const src = 4*(y*columns+x), dst = stride*y+2*x
      const alpha = data[src+3]
      sums[dst+2] = sums[dst]+alpha
      sums[dst+3] = sums[dst+1]+data[src]*alpha
    }
  }
  return sums
}

// Prepare both maps before the first windup, never during flight.
const covers = typeof document === 'undefined' ? [] : [cover(false),cover(true)]
const limit = 128
let paint, pixels
function integral(table, at, left, right, wrap) {
  const l=Math.floor(left), r=Math.floor(right)
  const i=at+2*l, j=at+2*r
  return table[j] + (right-r)*(table[j+2]-table[j]) -
    (table[i] + (left-l)*(table[i+2]-table[i])) +
    wrap*table[at+2*columns]
}

function seams(ctx, r, basis, sweep, fourSeam, size) {
  const [a,b,c] = fourSeam ? basis : [basis[1],basis[2],basis[0]]
  const table = covers[+fourSeam]
  if (!paint) {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = limit
    paint = canvas.getContext('2d')
    pixels = paint.createImageData(limit,limit)
  }
  const width = Math.max(.25,Math.abs(sweep)*columns/TAU)
  const data = pixels.data
  for (let row=0; row<size; row++) {
    const y = 1-(2*row+1)/size
    for (let col=0; col<size; col++) {
      const offset = 4*(row*limit+col)
      const x = (2*col+1)/size-1
      const z = Math.sqrt(Math.max(0,1-x*x-y*y))
      // Transform a visible surface normal back into the spinning cover.
      const latitude = (x*c[0]+y*c[1]+z*c[2]+1)*rows/2-.5
      data[offset+3] = 0
      if (latitude<0 || latitude>=rows-1) continue
      const low = Math.floor(latitude), f = latitude-low
      const u = x*a[0]+y*a[1]+z*a[2]
      const v = x*b[0]+y*b[1]+z*b[2]
      const mid = columns * (.5 + Math.atan2(v,u)/TAU)
      const at = low*stride
      let left = mid-width/2
      left -= columns*Math.floor(left/columns)
      const wrap = Math.floor((left+width)/columns)
      const right = left+width-wrap*columns
      const alpha = (1-f)*integral(table,at,left,right,wrap) +
                       f*integral(table,at+stride,left,right,wrap)
      if (alpha<.5*width) continue
      const red = (1-f)*integral(table,at+1,left,right,wrap) +
                     f*integral(table,at+1+stride,left,right,wrap)
      data[offset] = red/alpha
      data[offset+1] = 20
      data[offset+2] = 24
      data[offset+3] = alpha/width
    }
  }
  paint.putImageData(pixels,0,0,0,0,size,size)
  ctx.drawImage(paint.canvas,0,0,size,size,-r,-r,2*r,2*r)
}

// In the final 9 ms the fingers bring the cover up to flight rpm.
// Integrate the same linear spin-up used by the throwing hand, even if
// release falls in the middle of a frame.
export function spinExposure(t,seconds){
  const held=Math.min(SPIN_UP,Math.max(0,seconds-t))
  return Math.min(t,seconds)+held*(1-held/(2*SPIN_UP))
}

// Keep the leather orientation at the instant of contact. The outgoing
// spin axis is axial, so reflecting world Z into view space reverses
// its X and Y components. Older standard hits have backspin in the launch plane.
function afterContact(basis,spray,angle,axis){
  const x=axis?-axis.x:Math.cos(spray), y=axis?-axis.y:0, z=axis?axis.z:Math.sin(spray)
  const c=Math.cos(angle), s=Math.sin(angle)
  return basis.map(([i,j,k])=>{
    const along=(1-c)*(x*i+y*j+z*k)
    return [c*i+s*(y*k-z*j)+x*along,c*j+s*(z*i-x*k)+y*along,c*k+s*(x*j-y*i)+z*along]
  })
}

export function drawBaseball(c, pos, pitch, t, marker = false, exposure = .001, hit = null, calibrated = false, side = 0) {
  const {x, y, r} = pos
  if (!(r > 0)) return
  const speed = (hit ? hit.impact?.spinRpm??hit.spin : pitch.rpm) * TAU / 60
  const angle = speed * (hit ? pos.seconds : marker ? pitch.duration : t)
  const contact = hit && rotation(pitch, pitch.rpm * TAU / 60 * impactTime(pitch))
  const orient = theta => hit
    ? afterContact(contact,hit.sprayAngle*Math.PI/180,theta,hit.spinAxis??hit.impact?.spinAxis)
    : rotation(pitch,theta)
  // Match the throwing-side camera used by the rig. A backspinning
  // four-seamer rotates in the picture plane when seen from the side.
  const orientation = side ? theta=>orient(theta).map(([i,j,k])=>[side*k,j,-side*i]) : orient
  c.save()
  c.translate(x, y)
  c.beginPath()
  c.arc(0, 0, r, 0, TAU)

  const leather = c.createRadialGradient(-r*.4, -r*.48, 0, 0, 0, r)
  leather.addColorStop(0, '#ffffff')
  leather.addColorStop(.34, '#fffcf3')
  leather.addColorStop(.62, '#f6f0e3')
  leather.addColorStop(.80, '#dfded9')
  leather.addColorStop(.95, '#a0a8b3')
  leather.addColorStop(1, '#828997')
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

  const sweep = marker ? 0 : speed * (hit ? Math.min(exposure,pos.seconds) : spinExposure(t,exposure))
  const alpha = c.globalAlpha
  const detail = Math.max(0, 1-Math.abs(sweep)*r/3)
  if (r >= 12 && detail) {
    c.globalAlpha = alpha * detail
    grain(c,r,orientation(angle-sweep*.5))
    c.globalAlpha = alpha
  }
  // The bat changes the spin axis. Sample that new rotation directly,
  // starting at the same pose as the incoming ball at contact.
  const count = hit ? Math.max(1,Math.min(5,Math.ceil(Math.abs(sweep)*r*.42))) : 1
  const size = count > 1
    ? Math.min(44,Math.max(10,Math.ceil(1.8*r)))
    : Math.min(limit,Math.max(16,Math.ceil(3*r)))
  c.globalAlpha = alpha/count
  for (let i=0; i<count; i++) {
    const basis = orientation(angle-sweep*(i+.5)/count)
    seams(c,r,basis,hit ? 0 : sweep,pitch.id==='four-seam',size)
  }
  c.globalAlpha = alpha

  // The leather and threads share a warm western key and cool stadium rim.
  const key = c.createLinearGradient(-r, -r*.45, r, r*.45)
  key.addColorStop(0, '#ffbf6fa3')
  key.addColorStop(.22, '#ffdda02b')
  key.addColorStop(.43, '#ffffff00')
  key.addColorStop(.79, '#1d2a4e28')
  key.addColorStop(1, '#09173869')
  c.fillStyle = key
  c.fill()
  const rim = c.createRadialGradient(0, 0, r*.82, 0, 0, r)
  rim.addColorStop(0, '#e0f3ff00')
  rim.addColorStop(.66, '#c6dbff1c')
  rim.addColorStop(1, '#e1efff9f')
  c.fillStyle = rim
  c.fill()
  c.restore()
}
