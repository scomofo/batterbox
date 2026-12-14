import ball from './calls/ball.mp3?inline'
import strike from './calls/strike.mp3?inline'
import ballFour from './calls/ball-four.mp3?inline'
import strikeThree from './calls/strike-three.mp3?inline'

// Short, inharmonic resonances give leather and maple different impact sounds.
// All timing is on the audio clock, independent of the display frame rate.
const random = (lo, hi) => lo + Math.random() * (hi - lo)
const clamp = n => Math.min(1, Math.max(0, n))
const calls = { ball, strike, 'ball-four': ballFour, 'strike-three': strikeThree }

// Vite embeds the clips directly in the standalone game. Decode once on the
// first input so the mitt and voice can share the same audio clock.
async function decodeCall(context, url) {
  const raw = atob(url.slice(url.indexOf(',') + 1))
  const bytes = Uint8Array.from(raw, c => c.charCodeAt(0))
  return context.decodeAudioData(bytes.buffer)
}

function gainNode(context, destination, volume = 1) {
  const gain = context.createGain()
  gain.gain.value = volume
  gain.connect(destination)
  return gain
}

function band(context, frequency, q) {
  const filter = context.createBiquadFilter()
  filter.type = 'bandpass'
  filter.frequency.value = frequency
  filter.Q.value = q
  return filter
}

// Discrete reflections from the stands, followed by a darker diffuse tail.
function stadium(context, destination) {
  const room = context.createConvolver()
  const rate = context.sampleRate
  const impulse = context.createBuffer(2, Math.ceil(rate * 0.85), rate)
  for (let ch = 0; ch < 2; ch++) {
    const data = impulse.getChannelData(ch)
    let sample = 0
    for (let i = Math.floor(0.072 * rate); i < data.length; i++) {
      sample = 0.72 * sample + random(-1, 1)
      data[i] = sample * 0.004 * Math.exp(-7 * i / rate)
    }
    data[Math.round((0.054 + ch * 0.014) * rate)] += 0.096
    data[Math.round((0.132 - ch * 0.021) * rate)] += 0.044
  }
  room.normalize = false
  room.buffer = impulse
  room.connect(destination)
  return room
}

export class BallparkAudio {
  constructor() {
    this.volume = 0.8
  }

  unlock() {
    const Audio = globalThis.AudioContext || globalThis.webkitAudioContext
    if (!Audio || this.closed) return
    try {
      if (!this.context) {
        const c = this.context = new Audio({ latencyHint: 'interactive' })
        this.master = gainNode(c, c.destination, 0)
        this.effects = gainNode(c, this.master)
        this.effects.connect(stadium(c, this.master))
        this.calls = new Map()
        for (const [name, url] of Object.entries(calls)) {
          const clip = {}
          clip.pending = decodeCall(c, url).then(buffer => {
            clip.buffer = buffer
            return buffer
          }).catch(() => null)
          this.calls.set(name, clip)
        }
        this.noise = c.createBuffer(1, Math.floor(c.sampleRate * 3.7), c.sampleRate)
        const samples = this.noise.getChannelData(0)
        for (let i = 0; i < samples.length; i++) samples[i] = random(-1, 1)
        this.startCrowd()
        this.setVolume(this.volume)
      }
      if (this.context.state !== 'running' && !this.resuming) {
        this.resuming = this.context.resume().catch(() => {}).finally(() => { this.resuming = null })
      }
    } catch {
      // Browsers can deny audio device access. Batting still works silently.
      this.destroy()
    }
  }

  setVolume(level) {
    this.volume = clamp(Number(level) || 0)
    this.master?.gain.setTargetAtTime(this.volume, this.context.currentTime, 0.018)
  }

  get audible() {
    return this.volume > 0 && this.context?.state === 'running'
  }

  // Tap the game mix after the user's volume control, without accessing a mic.
  recordInto(stream) {
    if (!this.context?.createMediaStreamDestination || this.context.state !== 'running') return
    const destination = this.context.createMediaStreamDestination()
    this.master.connect(destination)
    stream.addTrack(destination.stream.getAudioTracks()[0])
    return () => this.master?.disconnect(destination)
  }

  // Independent narrow vocal bands give the crowd a wide, gently shifting murmur.
  startCrowd() {
    const c = this.context
    this.crowd = gainNode(c, this.master)
    for (const side of [-1, 1]) {
      const pan = c.createStereoPanner()
      pan.pan.value = side * 0.78
      pan.connect(this.crowd)
      for (const [hz, level] of [[220, 0.055], [460, 0.048], [880, 0.038], [1600, 0.016], [2900, 0.009]]) {
        const voice = c.createBufferSource()
        voice.buffer = this.noise
        voice.loop = true
        voice.playbackRate.value = random(0.8, 1.2)
        const channel = gainNode(c, pan, level)
        const swell = c.createOscillator()
        swell.frequency.value = random(0.14, 0.65)
        swell.connect(gainNode(c, channel.gain, level * 0.24))
        voice.connect(band(c, hz * random(0.9, 1.1), 2.8)).connect(channel)
        swell.start()
        voice.start(0, random(0, this.noise.duration))
      }
    }
  }

  // Excite either a pitched resonance or a band of noise with a percussive envelope.
  sound(t, duration, peak, from, to, { attack = 0.001, noiseQ, pan = 0, endPan = pan, bus = this.effects } = {}) {
    const c = this.context
    const panner = c.createStereoPanner()
    panner.pan.setValueAtTime(pan, t)
    panner.pan.linearRampToValueAtTime(endPan, t + duration)
    panner.connect(bus)
    const envelope = gainNode(c, panner, 0)
    envelope.gain.setValueAtTime(0, t)
    envelope.gain.linearRampToValueAtTime(peak, t + attack)
    envelope.gain.exponentialRampToValueAtTime(0.00001, t + duration)

    const source = noiseQ ? c.createBufferSource() : c.createOscillator()
    const resonator = noiseQ ? band(c, from, noiseQ) : source
    if (noiseQ) {
      source.buffer = this.noise
      source.loop = true
      source.connect(resonator)
    }
    resonator.frequency.setValueAtTime(from, t)
    resonator.frequency.exponentialRampToValueAtTime(to, t + duration)
    resonator.connect(envelope)
    if (noiseQ) source.start(t, random(0, this.noise.duration))
    else source.start(t)
    source.stop(t + duration)
  }

  stopPitch() {
    if (!this.incoming) return
    const t = this.context.currentTime
    const volume = this.incoming.gain
    volume.cancelScheduledValues(t)
    volume.setValueAtTime(volume.value, t)
    volume.setTargetAtTime(0, t, 0.0025)
    this.incoming = null
  }

  pitch(duration, mph = 95, rpm = 2350) {
    if (!this.audible || !Number.isFinite(duration)) return
    this.stopPitch()
    const c = this.context
    const travel = Math.max(0.05, duration)
    const t = c.currentTime
    const speed = clamp((mph - 40) / 65)
    const spin = clamp(rpm / 3200)
    const pressure = 0.36 + 0.74 * speed
    this.sound(t, 0.07, 0.09, 950, 310, { noiseQ: 1.2 })

    // Distance attenuates the hiss more than the lower rush of air.
    const incoming = this.incoming = gainNode(c, this.effects, 0.24)
    incoming.gain.setValueAtTime(0.24, t)
    incoming.gain.exponentialRampToValueAtTime(pressure, t + travel)
    const rush = { noiseQ: 0.68, attack: travel, endPan: 0.18, bus: incoming }
    this.sound(t, travel + 0.19, 0.18, 310, 660 + 340 * speed, rush)

    // Two seam passes per revolution create the fast, raspy edge of a spinning pitch.
    const seams = gainNode(c, incoming)
    const flutter = c.createOscillator()
    const rate = Math.max(1, rpm / 30)
    flutter.frequency.setValueAtTime(rate, t)
    flutter.frequency.linearRampToValueAtTime(rate * 0.96, t + travel)
    flutter.connect(gainNode(c, seams.gain, 0.32 * Math.sqrt(spin)))
    flutter.start(t)
    flutter.stop(t + travel + 0.19)
    const hiss = { noiseQ: 1.1, attack: travel, bus: seams }
    this.sound(t, travel + 0.1, 0.13 + 0.06 * spin, 960, 1750 + 1150 * speed, hiss)
    this.sound(t, travel + 0.09, 0.07 + 0.08 * spin, 2750, 4300 + 2250 * speed, hiss)
  }

  swing() {
    if (!this.audible) return
    const t = this.context.currentTime
    this.sound(t, 0.34, 0.24, 325, 860, { noiseQ: 0.75, attack: 0.122, pan: -0.55, endPan: 0.87 })
    this.sound(t + 0.07, 0.16, 0.07, 1820, 610, { noiseQ: 1.8, attack: 0.055 })
  }

  catchBall(mph = 95) {
    if (!this.audible) return
    this.stopPitch()
    const t = this.context.currentTime
    const v = 0.51 + 0.52 * clamp((mph - 35) / 60)
    // The leather snaps first, then the pocket compresses and the mitt closes.
    this.sound(t, 0.052, 0.58 * v, 3050, 820, { noiseQ: 0.78, attack: 0.0004 })
    this.sound(t + 0.001, 0.118, 0.39 * v, random(174, 195), 58)
    this.sound(t + 0.002, 0.088, 0.21 * v, 425, 146)
    this.sound(t + 0.009, 0.089, 0.43 * v, 1320, 390, { noiseQ: 0.71 })
    this.sound(t + 0.023, 0.094, 0.15 * v, 2900, 1610, { noiseQ: 1.2 })
  }

  fieldCatch({distance, sprayAngle}) {
    if (!this.audible) return
    // A softer glove pop travels back from the fielder at the speed of sound.
    const t = this.context.currentTime + distance / 1125
    const level = .22 / (1 + distance / 125)
    const pan = Math.sin(sprayAngle * Math.PI / 180)
    this.sound(t, .072, level, 2200, 540, { noiseQ: .72, pan })
    this.sound(t + .004, .097, level * .86, 201, 92, { pan })
  }

  dirtBounce({ distance, sprayAngle, flight, flightTime }) {
    if (!this.audible) return
    // Use the normal speed at first ground contact. A steep chop gives
    // the dirt a harder thump than a faster ball just skimming the surface.
    const dt = Math.min(.012, flightTime)
    const speed = (flight(flightTime - dt).y - flight(flightTime).y) / (12 * dt)
    const level = (.25 + .75 * clamp(speed / 45)) / (1 + distance / 32)
    const pan = .78 * Math.sin(sprayAngle * Math.PI / 180)
    const t = this.context.currentTime + distance / 1125
    this.sound(t, .074, .16 * level, 151, 70, { pan })
    this.sound(t, .054, .28 * level, 960, 340, { noiseQ: .74, pan })
    this.sound(t + .008, .062, .092 * level, 3150, 1470, { noiseQ: 1.2, pan })
  }

  async umpire(call) {
    if (!this.audible || !this.calls?.has(call)) return
    const c = this.context
    const when = c.currentTime + 0.16 // leave room for the clip's short consonant lead-in
    // Schedule a decoded voice on the audio clock before drawing the
    // hitter. Even awaiting a resolved promise would wait for that frame.
    const clip = this.calls.get(call)
    const buffer = clip.buffer ?? await clip.pending
    if (!buffer || !this.audible || c !== this.context || c.currentTime > when + 0.15) return
    const voice = c.createBufferSource()
    voice.buffer = buffer
    voice.playbackRate.value = random(0.98, 1.02)
    voice.connect(gainNode(c, this.effects, call.startsWith('strike') ? 0.34 : 0.24))
    voice.start(Math.max(when, c.currentTime + .01))
  }

  contact({ exitMph, quality, fair, sprayAngle = 0 } = {}) {
    if (!this.audible) return
    this.stopPitch()
    const t = this.context.currentTime
    const power = clamp((exitMph || 0) / 110)
    const volume = 0.55 + 0.67 * power
    const pitch = random(0.96, 1.04) * (1.25 - 0.28 * clamp(quality || 0))
    // A grazed pitch can still travel fast toward the catcher. Shorten
    // the maple resonance as the deflection approaches straight back.
    const graze = fair === false ? clamp((Math.abs(sprayAngle) - 45) / 70) : 0
    const body = volume * (1 - .84 * graze)
    this.sound(t, .036 - .018 * graze, .69 * volume, 3800 + 1200 * graze, 1650 + 900 * graze, { noiseQ: .74, attack: .00035 })
    this.sound(t + .005, .088, .44 * body, 1380, 870, { noiseQ: 1.2 })
    for (const [hz, gain, decay] of [[172, 0.21, 0.15], [525, 0.2, 0.11], [1230, 0.145, 0.078], [2250, 0.075, 0.055]]) {
      this.sound(t, decay * (1 - .48 * graze), gain * body, hz * pitch, hz * pitch * .98)
    }

    const swell = this.crowd.gain
    swell.cancelScheduledValues(t)
    swell.setValueAtTime(swell.value, t)
    swell.linearRampToValueAtTime(1 + power * (1 - .65 * graze), t + 0.35)
    swell.setTargetAtTime(1, t + 0.65, 0.64)
  }

  crowdReaction({ outcome, hit, fair } = {}) {
    if (!this.audible) return
    const t = this.context.currentTime
    const homer = outcome === 'Home run'
    const cheer = homer ? 6 : hit ? 4.1 : fair ? 2 : 1.4
    const swell = this.crowd.gain
    swell.cancelScheduledValues(t)
    swell.setValueAtTime(swell.value, t)
    swell.linearRampToValueAtTime(cheer, t + 0.46)
    swell.setTargetAtTime(1, t + (homer ? 1.2 : 0.58), hit ? 0.78 : 0.36)
    if (hit) {
      const hz = random(1450, 1780)
      this.sound(t + 0.57, 0.69, 0.011, hz, hz * 1.24, { attack: 0.16, pan: 0.68 })
      this.sound(t + 0.85, 0.57, 0.009, 2110, 1820, { attack: 0.14, pan: -0.64 })
    }
  }

  destroy() {
    this.closed = true
    this.calls?.clear()
    this.context?.close?.()?.catch(() => {})
    this.context = this.master = this.crowd = this.effects = this.noise = this.incoming = null
  }
}
