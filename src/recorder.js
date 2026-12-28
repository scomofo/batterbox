import { distanceLabel, playDistance } from './flight.js'
import { impactTime } from './box.js'
import { swingTiming } from './pitchTiming.js'
// Record only the game. No screen capture, device permissions or network uploads.
const lime = '#c0fa37'
const muted = '#c0cad7'
const videoTypes = ['video/webm;codecs=vp8,opus', 'video/webm', 'video/mp4']
export const CONTACT_HOLD_MS = 180

function surface(width, height, alpha = false) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  return canvas.getContext('2d', { alpha })
}

// Cache the static park so capturing each frame only requires compositing it
// with the transparent playfield. Match the responsive crop used by Scene.
function backdrop(park, width, height, portrait) {
  const span = Math.max(width, Math.ceil(1.58 * height))
  const c = surface(span, height)
  const top = portrait ? -0.094 * height : 0
  c.fillStyle = '#141c2a'
  c.fillRect(0, 0, span, height)
  c.drawImage(park, 0, top, span, height)
  const shade = c.createLinearGradient(0, 0, 0, height)
  shade.addColorStop(0, '#020a1d85')
  shade.addColorStop(0.22, 'transparent')
  shade.addColorStop(portrait ? 0.65 : 0.72, 'transparent')
  shade.addColorStop(portrait ? 0.92 : 1, portrait ? '#0c111e' : '#050911bc')
  c.fillStyle = shade
  c.fillRect(0, 0, span, height)
  return c.canvas
}

function wordmark(c,width,height) {
  c.save()
  const size = Math.min(height * 0.04, width * 0.056)
  c.font = 'italic 900 ' + size + 'px Barlow, sans-serif'
  c.shadowColor = '#08122599'
  c.shadowBlur = 5
  c.fillStyle = 'white'
  c.fillText('BATTER', size, size * 1.75)
  c.fillStyle = lime
  c.fillText('BOX', size + c.measureText('BATTER').width, size * 1.75)
  c.restore()
}

// Keep attribution with exported clips, even when shared away from the game.
function soundCredit({ result, settings }) {
  if (result.contact) return 'Bat · CGEffex · freesound.org/s/93136 · CC BY 4.0 · edited'
  if (!settings.umpire || result.call === 'Walk') return ''
  const source = result.call === 'Strikeout' ? '504 + 506' : result.strike ? '504' : '505'
  return `Umpire · Mike Koenig · SoundBible.com #${source} · CC BY 3.0 · edited`
}

function scoreboard(pitch, result, record, credit) {
  const height = credit ? 142 : 120
  const c = surface(1200, height * 2, true)
  c.scale(2, 2)
  c.fillStyle = '#0a1221ec'
  c.beginPath()
  if (c.roundRect) c.roundRect(1, 1, 598, height - 2, 18)
  else c.rect(1, 1, 598, height - 2)
  c.fill()
  c.strokeStyle = '#ffffff36'
  c.stroke()
  c.fillStyle = lime
  c.font = 'italic 900 26px Barlow, sans-serif'
  c.fillText((result.call || result.outcome).toUpperCase(), 20, 35, 227)
  c.textAlign = 'right'
  c.fillStyle = 'white'
  c.font = '600 16px Inter, sans-serif'
  c.fillText(`${pitch.name} · ${pitch.mph} mph · ${pitch.savant&&pitch.savant.spin==null?'Spin unavailable':pitch.rpm.toLocaleString('en-US')+' rpm'}`, 580, 34, 320)
  c.fillStyle = '#ffffff2a'
  c.fillRect(20, 50, 560, 1)

  const {label, speed} = swingTiming(record)
  const timing = [speed === 1 ? 'TIMING' : speed ? 'TIMING · ' + speed + '×' : 'TIMING · 1× REF', label]
  const columns = result.contact
    ? [timing, ['EXIT VELO', result.exitMph + ' mph'],
      ['LAUNCH', result.launchAngle + '°'], [distanceLabel(result).toUpperCase(), playDistance(result) + ' ft']]
    : [timing, ['PITCH LOCATION', result.inZone ? 'In zone' : 'Outside zone'],
      ['READ', result.description]]
  if (result.contact && Number.isFinite(result.heightAtWall) && Number.isFinite(result.wallHeight)) {
    const clearance = result.heightAtWall - result.wallHeight
    columns.push(result.clearsWall
      ? ['ABOVE WALL', clearance.toFixed(1) + ' ft']
      : ['OFF WALL', result.heightAtWall.toFixed(1) + ' ft'])
  }
  c.textAlign = 'center'
  columns.forEach(([label, value], index) => {
    const x = 600 * (index + 0.5) / columns.length
    c.fillStyle = muted
    c.font = '650 12px Inter, sans-serif'
    c.fillText(label, x, 73)
    c.fillStyle = 'white'
    c.font = '600 25px "Barlow Condensed", sans-serif'
    c.fillText(value, x, 102, 600 / columns.length - 20)
  })
  if (credit) {
    c.fillStyle = muted
    c.font = '500 12px Inter, sans-serif'
    c.fillText(credit, 300, 127, 560)
  }
  return c.canvas
}

export class PitchRecorder {
  constructor(fieldCanvas, lighting, audio) {
    this.field = fieldCanvas
    this.audio = audio
    this.lighting = lighting
  }

  get supported() {
    return typeof MediaRecorder !== 'undefined' && typeof this.field.captureStream === 'function'
  }

  start() {
    this.cancel()
    if (!this.supported || !this.lighting.park.naturalWidth) return false
    const { width, height } = this.field
    if (!width || !height) return false
    // Even dimensions for hardware codecs. Keep the encoder below a megapixel.
    const scale = Math.min(1, 1280 / Math.max(width, height), Math.sqrt(960000 / (width * height)))
    const w = Math.ceil(width * scale / 2) * 2
    const h = Math.ceil(height * scale / 2) * 2
    let stream, detach
    const cleanup = () => {
      detach?.()
      stream?.getTracks().forEach(track => track.stop())
    }
    try {
      const c = surface(w, h)
      // Keep encoding light during the windup and flight. Ask for extra
      // frames around the swing when the browser supports it.
      stream = c.canvas.captureStream(30)
      detach = this.audio?.recordInto(stream)
      const options = { videoBitsPerSecond: 6_000_000 }
      const mime = videoTypes.find(type => MediaRecorder.isTypeSupported?.(type))
      if (mime) options.mimeType = mime
      const recorder = new MediaRecorder(stream, options)
      const parts = []
      const clip = { c, recorder, video: stream.getVideoTracks()[0], impactFrames: 0, hasAudio: !!detach }
      clip.done = new Promise(resolve => {
        recorder.ondataavailable = e => { if (e.data.size) parts.push(e.data) }
        recorder.onerror = e => { clip.error = e.error || new Error('Video encoding failed') }
        recorder.onstop = () => {
          cleanup()
          if (clip.error || clip.cancelled || !parts.length) return resolve(null)
          const type = (parts[0].type || recorder.mimeType).split(';')[0]
          resolve(new Blob(parts, { type }))
        }
      })
      recorder.start()
      this.active = clip
      return true
    } catch {
      cleanup()
      return false
    }
  }

  // Never advance past impact after just one draw. A busy browser can drop
  // that draw before MediaRecorder has a chance to encode it.
  holdingImpact(now = performance.now()) {
    const clip = this.active
    if (!clip?.impactFrames || clip.error || clip.recorder.state !== 'recording') return false
    return clip.impactFrames < 3 || now - clip.impactStart < CONTACT_HOLD_MS
  }

  frame(game, { showScore, impact = false, pan = 0 } = {}) {
    const clip = this.active
    if (!clip || !game.pitch || clip.error) return
    const { c } = clip
    const { width, height } = c.canvas
    const field = this.field
    if (!field.width || !field.height) return
    // The stream dimensions must stay fixed. If the window rotates, fit the
    // entire new view inside the existing frame, keeping the park aligned.
    const ratio = field.width / field.height
    if (clip.ratio !== ratio) {
      clip.ratio = ratio
      const w = Math.round(Math.min(width, height * ratio))
      const h = Math.round(Math.min(height, width / ratio))
      clip.park = backdrop(this.lighting.current, w, h, ratio < 0.95)
      clip.w=w
      clip.x = Math.floor((width - w) / 2)
      clip.y = Math.floor((height - h) / 2)
      c.fillStyle = '#0a1221'
      c.fillRect(0, 0, width, height)
    }
    if (impact) {
      clip.impactStart ??= performance.now()
      clip.impactFrames++
    }
    if (impact || Math.abs(game.t - impactTime(game.pitch)) <= 0.16) clip.video.requestFrame?.()
    const { park, x, y, w } = clip
    const start=Math.max(0,Math.min(park.width-w,(park.width-w)/2+pan*w))
    c.save()
    c.translate(x,y)
    c.drawImage(park,start,0,w,park.height,0,0,w,park.height)
    this.lighting.recordLayer?.(c,w,park.height,w/park.height<.95,pan*w)
    if (!game.highlight) wordmark(c,w,park.height)
    c.drawImage(field,0,0,w,park.height)
    c.restore()
    if (game.highlight && showScore && clip.hasAudio && this.audio.audible) {
      c.save()
      c.textAlign='center'
      c.fillStyle='white'
      c.font='500 '+Math.max(10,Math.round(width*.012))+'px Inter, sans-serif'
      c.fillText(soundCredit(game),width/2,height*.96,width*.95)
      c.restore()
    } else if (!game.highlight && game.result && !impact && showScore) {
      clip.board ??= scoreboard(game.pitch, game.result, game.record, clip.hasAudio && this.audio.audible && soundCredit(game))
      const size = Math.min(width * 0.94, height * 0.9)
      const h = size * clip.board.height / clip.board.width
      c.drawImage(clip.board, (width - size) / 2, height * 0.965 - h, size, h)
    }
  }

  async finish() {
    const clip = this.active
    if (!clip) throw new Error('No active recording')
    this.active = null
    if (clip.recorder.state !== 'inactive') clip.recorder.stop()
    const blob = await clip.done
    if (!blob) throw clip.error || new Error('No recorded frames')
    return blob
  }

  cancel() {
    const clip = this.active
    if (!clip) return
    this.active = null
    clip.cancelled = true
    if (clip.recorder.state !== 'inactive') clip.recorder.stop()
  }
}
