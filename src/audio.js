import ball from './calls/ball.mp3?inline'
import strike from './calls/strike.mp3?inline'
import ballFour from './calls/ball-four.mp3?inline'
import strikeThree from './calls/strike-three.mp3?inline'
import wood1 from './impacts/wood-1.wav?inline'
import wood2 from './impacts/wood-2.wav?inline'
import wood3 from './impacts/wood-3.wav?inline'
import wood4 from './impacts/wood-4.wav?inline'
import mitt1 from './impacts/mitt-1.wav?inline'
import mitt2 from './impacts/mitt-2.wav?inline'
import mitt3 from './impacts/mitt-3.wav?inline'
import { contactSound } from './contactSound.js'
import park from './calls/park.mp3?inline'
import stands from './calls/stands.mp3?inline'
import { calls, crowdLevel, roar, stadiumCall } from './stadiumMix.js'

// Short, inharmonic resonances give leather and maple different impact sounds.
// All timing is on the audio clock, independent of the display frame rate.
const random = (lo, hi) => lo + Math.random() * (hi - lo)
const clamp = n => Math.min(1, Math.max(0, n))
const clips = { ball, strike, 'ball-four': ballFour, 'strike-three': strikeThree,
  wood1, wood2, wood3, wood4, mitt1, mitt2, mitt3, park, stands }

// Vite embeds the clips directly in the standalone game. Decode once on the
// first input so the mitt and voice can share the same audio clock.
async function decodeClip(context, url) {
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
    this.announcements = this.fans = true
    this.intensity = 1
    this.cue = 0
  }

  unlock() {
    const Audio = globalThis.AudioContext || globalThis.webkitAudioContext
    if (!Audio || this.closed) return
    try {
      if (!this.context) {
        const c = this.context = new Audio({ latencyHint: 'interactive' })
        this.master = gainNode(c, c.destination, 0)
        this.effects = gainNode(c, this.master)
        this.room = stadium(c, this.master)
        this.effects.connect(this.room)
        this.clips = new Map()
        for (const [name, url] of Object.entries(clips)) {
          const clip = {}
          clip.pending = decodeClip(c, url).then(buffer => {
            clip.buffer = buffer
            return buffer
          }).catch(() => null)
          this.clips.set(name, clip)
        }
        this.noise = c.createBuffer(1, Math.floor(c.sampleRate * 3.7), c.sampleRate)
        const samples = this.noise.getChannelData(0)
        for (let i = 0; i < samples.length; i++) samples[i] = random(-1, 1)
        this.terraces = gainNode(c, this.master, this.fans ? this.intensity : 0)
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
    if (!this.volume) this.stopAnnouncement()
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
    this.crowd = gainNode(c, this.terraces)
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

  setParkMix({announcements,crowd},state) {
    this.announcements = announcements !== false
    if (!this.announcements) this.stopAnnouncement()
    this.fans = crowd !== false
    this.intensity = crowdLevel(state)
    this.terraces?.gain.setTargetAtTime(this.fans ? this.intensity : 0, this.context.currentTime, .09)
  }

  stopAnnouncement() {
    this.cue++
    if (!this.pa) return
    const {source,output} = this.pa
    const now = this.context.currentTime
    output.gain.setTargetAtTime(0, now, .015)
    source.stop(now + .09)
    this.pa = null
  }

  async announce(line) {
    if (!calls[line] || !this.volume || !this.context || !this.announcements) return
    this.stopAnnouncement()
    const cue = this.cue, c = this.context
    const sample = this.clips.get('park')
    const buffer = sample.buffer ?? await sample.pending
    if (cue !== this.cue || !buffer || c !== this.context || !this.volume) return
    const source = c.createBufferSource()
    source.buffer = buffer
    const output = gainNode(c, this.effects, .36)
    source.connect(output)
    const echo = c.createDelay(.3)
    echo.delayTime.value = .103
    output.connect(echo).connect(gainNode(c, this.room, .82))
    this.pa = {source,output}
    source.onended = () => { if (this.pa?.source === source) this.pa = null }
    source.start(c.currentTime, ...calls[line])
  }

  cheer(result,play) {
    const reaction = roar(result,play)
    if (!this.audible || !reaction || !this.fans) return
    const buffer = this.clips.get('stands').buffer
    if (!buffer) return
    const c = this.context, t = c.currentTime
    if (this.cheering) this.cheering.gain.setTargetAtTime(0,t,.09)
    const {level,seconds} = reaction
    const gain = this.cheering = gainNode(c,this.terraces,0)
    gain.gain.linearRampToValueAtTime(level,t+.19)
    gain.gain.setTargetAtTime(0,t+seconds*.46,seconds*.10)
    const source = c.createBufferSource()
    source.buffer = buffer
    source.playbackRate.value = random(.94,1.04)
    source.connect(gain)
    source.start(t,random(1.06,1.53),seconds)
  }

  decision(result,play,calledAtWall=false) {
    if (!calledAtWall || play?.after.status==='won') {
      this.cheer(result,play)
      this.announce(stadiumCall(result,play))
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

  // Impacts must start on the collision frame. If decoding hasn't finished,
  // use the synthesized layer alone instead of playing a late sample.
  impact(name, t, { gain, rate, highpass, lowpass, reflection }) {
    const buffer = this.clips.get(name)?.buffer
    if (!buffer) return false
    const c = this.context
    const source = c.createBufferSource()
    source.buffer = buffer
    source.playbackRate.value = rate
    let output = source
    for (const [type, hz] of Object.entries({ highpass, lowpass })) {
      if (!hz) continue
      const filter = c.createBiquadFilter()
      filter.type = type
      filter.frequency.value = Math.min(hz, c.sampleRate * .48)
      filter.Q.value = -3
      output = output.connect(filter)
    }
    const dry = gainNode(c, this.effects, gain)
    output.connect(dry)
    // Hard contact carries into the stands. Keep the extra reflections
    // local to the crack so the pitch and umpire keep their own space.
    if (reflection) dry.connect(gainNode(c, this.room, reflection))
    source.start(t)
    return true
  }

  catchBall(mph = 95, seed = .5) {
    if (!this.audible) return
    this.stopPitch()
    const t = this.context.currentTime
    const speed = clamp((mph - 35) / 60)
    const take = 1 + Math.floor(Math.abs(seed % 1) * 3)
    const sampled = this.impact('mitt' + take, t, {
      gain: .36 + .32 * speed, rate: .88 + .14 * speed, lowpass: 2900 + 5400 * speed,
    })
    // Give the pocket a little more depth behind the snap of the leather.
    const depth = (.5 + .5 * speed) * (sampled ? .13 : .39)
    this.sound(t + .002, .118, depth, 154 + speed * 34, 58)
    if (!sampled) this.sound(t, .083, depth * 1.5, 3050, 640, { noiseQ: .78, attack: .0004 })
  }

  wallImpact(point) {
    if (!this.audible) return
    const x=point.x/12, distance=Math.hypot(x,point.z)
    const pan=x/distance, t=this.context.currentTime+distance/1125
    this.sound(t, .13, .085, 131, 61, {pan})
    this.sound(t, .088, .065, 970, 245, {noiseQ:.72, pan})
  }

  fieldCatch({distance, sprayAngle, fieldAngle, fielding}) {
    if (!this.audible) return
    distance = fielding?.distance ?? distance
    // A softer glove pop travels back from the fielder at the speed of sound.
    const t = this.context.currentTime + distance / 1125
    const level = .22 / (1 + distance / 125)
    const pan = Math.sin((fieldAngle??sprayAngle) * Math.PI / 180)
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

  async umpire(call, seed = .5, swung = false) {
    if (!this.audible || !this.clips?.has(call)) return
    const c = this.context
    const strike = call.startsWith('strike')
    const punchOut = call === 'strike-three'
    const variation = Math.abs(seed % 1)
    const when = c.currentTime + (strike && !swung ? .19 : .135) + .06 * variation
    // Schedule a decoded voice on the audio clock before drawing the
    // hitter. Even awaiting a resolved promise would wait for that frame.
    const clip = this.clips.get(call)
    const buffer = clip.buffer ?? await clip.pending
    if (!buffer || !this.audible || c !== this.context || c.currentTime > when + 0.15) return
    const voice = c.createBufferSource()
    voice.buffer = buffer
    const t = Math.max(when, c.currentTime + .01)
    const rate = .963 + .074 * ((variation * 7) % 1)
    voice.playbackRate.setValueAtTime(rate, t)
    voice.playbackRate.linearRampToValueAtTime(rate + .055 * (variation - .5), t + .39)
    const gain = punchOut ? .41 : strike ? (swung ? .26 : .34) : call === 'ball-four' ? .27 : .21
    voice.connect(gainNode(c, this.effects, gain))
    // On a swinging strikeout, go straight to the recorded "You're out!"
    voice.start(t, punchOut && swung ? .60 : 0)
  }

  contact(result, pitch, swing) {
    if (!this.audible) return
    this.stopPitch()
    const t = this.context.currentTime
    const hit = contactSound(result, pitch, swing)
    if (!this.impact('wood' + (hit.take + 1), t, hit)) {
      this.sound(t, .041, hit.gain, 3950 * hit.rate, 1540, { noiseQ: .74, attack: .00035 })
    }
    // The hand feels more bat vibration on off-center strikes. Keep these
    // modes below the real transient, especially for light deflections.
    this.sound(t + .003, .20, hit.body, 188 * hit.rate, 166 * hit.rate, { attack: .006 })
    this.sound(t + .002, .175, hit.ring, 528 * hit.rate, 519 * hit.rate)

    const swell = this.crowd.gain
    swell.cancelScheduledValues(t)
    swell.setValueAtTime(swell.value, t)
    swell.linearRampToValueAtTime(1 + hit.swell, t + 0.35)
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
    if (hit && this.fans) {
      const hz = random(1450, 1780)
      this.sound(t + 0.57, 0.69, 0.011, hz, hz * 1.24, { attack: 0.16, pan: 0.68 })
      this.sound(t + 0.85, 0.57, 0.009, 2110, 1820, { attack: 0.14, pan: -0.64 })
    }
  }

  destroy() {
    this.stopAnnouncement()
    this.terraces = this.cheering = null
    this.closed = true
    this.clips?.clear()
    this.context?.close?.()?.catch(() => {})
    this.context = this.master = this.crowd = this.effects = this.room = this.noise = this.incoming = null
  }
}
