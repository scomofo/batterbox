// Record only the game. No screen capture, device permissions or network uploads.
const lime = '#c0fa37'
const muted = '#c0cad7'
const videoTypes = ['video/webm;codecs=vp8,opus', 'video/webm', 'video/mp4']

function surface(width, height) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  return canvas.getContext('2d')
}

// Cache the static park so capturing each frame only requires compositing it
// with the transparent playfield. Match the responsive crop used by Scene.
function backdrop(park, width, height) {
  const c = surface(width, height)
  const span = Math.max(width, 1.58 * height)
  const top = width / height < 0.95 ? -0.094 * height : 0
  c.fillStyle = '#141c2a'
  c.fillRect(0, 0, width, height)
  c.drawImage(park, (width - span) / 2, top, span, height)
  const shade = c.createLinearGradient(0, 0, 0, height)
  shade.addColorStop(0, '#020a1d85')
  shade.addColorStop(0.22, 'transparent')
  shade.addColorStop(0.72, 'transparent')
  shade.addColorStop(1, '#050911bc')
  c.fillStyle = shade
  c.fillRect(0, 0, width, height)

  const size = Math.min(height * 0.04, width * 0.056)
  c.font = 'italic 900 ' + size + 'px Barlow, sans-serif'
  c.shadowColor = '#08122599'
  c.shadowBlur = 5
  c.fillStyle = 'white'
  c.fillText('BATTER', size, size * 1.75)
  c.fillStyle = lime
  c.fillText('BOX', size + c.measureText('BATTER').width, size * 1.75)
  return c.canvas
}

function scoreboard(pitch, result) {
  const c = surface(1200, 240)
  c.scale(2, 2)
  c.fillStyle = '#0a1221ec'
  c.beginPath()
  if (c.roundRect) c.roundRect(1, 1, 598, 118, 18)
  else c.rect(1, 1, 598, 118)
  c.fill()
  c.strokeStyle = '#ffffff36'
  c.stroke()
  c.fillStyle = lime
  c.font = 'italic 900 26px Barlow, sans-serif'
  c.fillText((result.call || result.outcome).toUpperCase(), 20, 35, 227)
  c.textAlign = 'right'
  c.fillStyle = 'white'
  c.font = '600 16px Inter, sans-serif'
  c.fillText(`${pitch.name} · ${pitch.mph} mph · ${pitch.rpm.toLocaleString('en-US')} rpm`, 580, 34, 320)
  c.fillStyle = '#ffffff2a'
  c.fillRect(20, 50, 560, 1)

  const ms = result.timingMs
  const timing = result.swung
    ? Math.abs(ms) + ' ms' + (ms < 0 ? ' early' : ms > 0 ? ' late' : '')
    : 'Take'
  const columns = result.contact
    ? [['TIMING', timing], ['EXIT VELO', result.exitMph + ' mph'],
      ['LAUNCH ANGLE', result.launchAngle + '°'], ['DISTANCE', result.distance + ' ft']]
    : [['TIMING', timing], ['PITCH LOCATION', result.inZone ? 'In zone' : 'Outside zone'],
      ['READ', result.description]]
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
  return c.canvas
}

export class PitchRecorder {
  constructor(fieldCanvas, stadiumElement, audio) {
    this.field = fieldCanvas
    this.audio = audio
    this.park = new Image()
    const image = getComputedStyle(stadiumElement).backgroundImage
    const url = image.match(/^url\(["']?(.*?)["']?\)$/)?.[1]
    if (url) this.park.src = url
  }

  get supported() {
    return typeof MediaRecorder !== 'undefined' && typeof this.field.captureStream === 'function'
  }

  start() {
    this.cancel()
    if (!this.supported || !this.park.naturalWidth) return false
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
      const park = backdrop(this.park, w, h)
      stream = c.canvas.captureStream(60)
      detach = this.audio?.recordInto(stream)
      const options = { videoBitsPerSecond: 5_000_000 }
      const mime = videoTypes.find(type => MediaRecorder.isTypeSupported?.(type))
      if (mime) options.mimeType = mime
      const recorder = new MediaRecorder(stream, options)
      const parts = []
      const clip = { c, park, recorder }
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

  frame(game) {
    const clip = this.active
    if (!clip || !game.pitch || clip.error) return
    const { c, park } = clip
    const { width, height } = c.canvas
    c.drawImage(park, 0, 0)
    c.drawImage(this.field, 0, 0, width, height)
    if (game.result) {
      clip.board ??= scoreboard(game.pitch, game.result)
      const size = Math.min(width * 0.94, height * 0.84)
      c.drawImage(clip.board, (width - size) / 2, height * 0.965 - size / 5, size, size / 5)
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
