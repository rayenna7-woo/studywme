import type { AmbientId } from '../types'

// Everything is synthesized with Web Audio, so there are no audio files to host.

let ctx: AudioContext | null = null
let master: GainNode | null = null
let stopCurrent: (() => void) | null = null
let current: AmbientId | null = null
const listeners = new Set<() => void>()

function setCurrent(id: AmbientId | null): void {
  current = id
  listeners.forEach((l) => l())
}

/** For useSyncExternalStore: which ambient sound is playing, if any. */
export function subscribeAmbient(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function currentAmbient(): AmbientId | null {
  return current
}

function audio(): { ctx: AudioContext; master: GainNode } {
  if (!ctx || !master) {
    ctx = new AudioContext()
    master = ctx.createGain()
    master.connect(ctx.destination)
  }
  if (ctx.state === 'suspended') void ctx.resume()
  return { ctx, master }
}

function noiseBuffer(context: AudioContext, color: 'white' | 'pink' | 'brown', seconds = 4): AudioBuffer {
  const length = context.sampleRate * seconds
  const buffer = context.createBuffer(1, length, context.sampleRate)
  const data = buffer.getChannelData(0)
  let last = 0
  let b0 = 0, b1 = 0, b2 = 0
  for (let i = 0; i < length; i++) {
    const white = Math.random() * 2 - 1
    if (color === 'white') {
      data[i] = white
    } else if (color === 'brown') {
      last = (last + 0.02 * white) / 1.02
      data[i] = last * 3.5
    } else {
      b0 = 0.99765 * b0 + white * 0.099046
      b1 = 0.963 * b1 + white * 0.2965164
      b2 = 0.57 * b2 + white * 1.0526913
      data[i] = (b0 + b1 + b2 + white * 0.1848) * 0.11
    }
  }
  return buffer
}

function loop(context: AudioContext, buffer: AudioBuffer): AudioBufferSourceNode {
  const src = context.createBufferSource()
  src.buffer = buffer
  src.loop = true
  return src
}

function filter(context: AudioContext, type: BiquadFilterType, frequency: number): BiquadFilterNode {
  const f = context.createBiquadFilter()
  f.type = type
  f.frequency.value = frequency
  return f
}

function gain(context: AudioContext, value: number): GainNode {
  const g = context.createGain()
  g.gain.value = value
  return g
}

function rain(context: AudioContext, out: AudioNode): () => void {
  const hiss = loop(context, noiseBuffer(context, 'pink'))
  const rumble = loop(context, noiseBuffer(context, 'brown'))
  hiss.connect(filter(context, 'highpass', 500)).connect(filter(context, 'lowpass', 6500)).connect(gain(context, 0.55)).connect(out)
  rumble.connect(filter(context, 'lowpass', 300)).connect(gain(context, 0.35)).connect(out)
  hiss.start()
  rumble.start()
  return () => { hiss.stop(); rumble.stop() }
}

function waves(context: AudioContext, out: AudioNode): () => void {
  const sea = loop(context, noiseBuffer(context, 'brown', 6))
  const swell = gain(context, 0.35)
  const lfo = context.createOscillator()
  const depth = gain(context, 0.28)
  lfo.frequency.value = 0.09
  lfo.connect(depth).connect(swell.gain)
  sea.connect(filter(context, 'lowpass', 1000)).connect(swell).connect(out)
  sea.start()
  lfo.start()
  return () => { sea.stop(); lfo.stop() }
}

function fire(context: AudioContext, out: AudioNode): () => void {
  const roar = loop(context, noiseBuffer(context, 'brown'))
  roar.connect(filter(context, 'lowpass', 420)).connect(gain(context, 0.5)).connect(out)
  roar.start()

  const crackleBuffer = noiseBuffer(context, 'white', 0.05)
  let timer = 0
  const crackle = () => {
    const pop = context.createBufferSource()
    pop.buffer = crackleBuffer
    const band = filter(context, 'bandpass', 1800 + Math.random() * 2800)
    const level = gain(context, 0)
    const now = context.currentTime
    level.gain.setValueAtTime(0.12 + Math.random() * 0.3, now)
    level.gain.exponentialRampToValueAtTime(0.001, now + 0.04)
    pop.connect(band).connect(level).connect(out)
    pop.start(now)
    timer = window.setTimeout(crackle, 60 + Math.random() * 420)
  }
  crackle()
  return () => { roar.stop(); clearTimeout(timer) }
}

/** A light breeze with songbirds calling now and then from either side. */
function birds(context: AudioContext, out: AudioNode): () => void {
  const breeze = loop(context, noiseBuffer(context, 'pink'))
  const sway = gain(context, 0.12)
  const lfo = context.createOscillator()
  const depth = gain(context, 0.06)
  lfo.frequency.value = 0.07
  lfo.connect(depth).connect(sway.gain)
  breeze.connect(filter(context, 'lowpass', 700)).connect(sway).connect(out)
  breeze.start()
  lfo.start()

  const chirp = (at: number, base: number, into: AudioNode) => {
    const osc = context.createOscillator()
    const env = gain(context, 0)
    osc.type = 'sine'
    osc.frequency.setValueAtTime(base, at)
    osc.frequency.exponentialRampToValueAtTime(base * (1.25 + Math.random() * 0.4), at + 0.07)
    osc.frequency.exponentialRampToValueAtTime(base * 0.9, at + 0.12)
    env.gain.setValueAtTime(0, at)
    env.gain.linearRampToValueAtTime(0.05 + Math.random() * 0.05, at + 0.015)
    env.gain.exponentialRampToValueAtTime(0.001, at + 0.13)
    osc.connect(env).connect(into)
    osc.start(at)
    osc.stop(at + 0.15)
  }

  let timer = 0
  const song = () => {
    const start = context.currentTime + 0.05
    const base = 2200 + Math.random() * 1800
    const notes = 2 + Math.floor(Math.random() * 5)
    const gap = 0.1 + Math.random() * 0.1
    const side = context.createStereoPanner()
    side.pan.value = Math.random() * 1.4 - 0.7
    side.connect(out)
    for (let i = 0; i < notes; i++) chirp(start + i * gap, base * (1 + (Math.random() - 0.5) * 0.12), side)
    timer = window.setTimeout(song, 900 + Math.random() * 3800)
  }
  song()
  return () => { breeze.stop(); lfo.stop(); clearTimeout(timer) }
}

const AMBIENTS: Record<AmbientId, (c: AudioContext, out: AudioNode) => () => void> = { rain, fire, waves, birds }

export function playAmbient(id: AmbientId, volume: number): void {
  stopAmbient()
  const { ctx: context, master: out } = audio()
  out.gain.value = volume
  stopCurrent = AMBIENTS[id](context, out)
  setCurrent(id)
}

export function stopAmbient(): void {
  stopCurrent?.()
  stopCurrent = null
  if (current !== null) setCurrent(null)
}

export function setAmbientVolume(volume: number): void {
  if (master) master.gain.value = volume
}

export function chime(): void {
  const { ctx: context } = audio()
  const now = context.currentTime
  const notes = [659.25, 987.77]
  notes.forEach((freq, i) => {
    const osc = context.createOscillator()
    const env = context.createGain()
    osc.type = 'sine'
    osc.frequency.value = freq
    const start = now + i * 0.28
    env.gain.setValueAtTime(0, start)
    env.gain.linearRampToValueAtTime(0.25, start + 0.02)
    env.gain.exponentialRampToValueAtTime(0.001, start + 1.6)
    osc.connect(env).connect(context.destination)
    osc.start(start)
    osc.stop(start + 1.7)
  })
}

/** A soft purr: low rumble pulsing about 25 times a second, in two breaths. */
export function purr(volume: number): void {
  if (volume <= 0) return
  const { ctx: context } = audio()
  const now = context.currentTime
  const rumble = loop(context, noiseBuffer(context, 'brown', 2))
  const low = filter(context, 'lowpass', 180)
  const pulse = gain(context, 0.5)
  const lfo = context.createOscillator()
  const depth = gain(context, 0.5)
  lfo.frequency.value = 24
  lfo.connect(depth).connect(pulse.gain)
  const env = gain(context, 0)
  const peak = volume * 0.9
  // two breaths: in (louder), out (softer)
  env.gain.setValueAtTime(0, now)
  env.gain.linearRampToValueAtTime(peak, now + 0.35)
  env.gain.linearRampToValueAtTime(peak * 0.3, now + 1.0)
  env.gain.linearRampToValueAtTime(peak * 0.75, now + 1.4)
  env.gain.linearRampToValueAtTime(0, now + 2.3)
  rumble.connect(low).connect(pulse).connect(env).connect(context.destination)
  rumble.start(now)
  lfo.start(now)
  rumble.stop(now + 2.4)
  lfo.stop(now + 2.4)
}
