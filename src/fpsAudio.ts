// Procedural WebAudio FPS sound engine. Every sound is synthesised from
// oscillators and filtered noise, so no audio files are fetched. The context is
// created lazily on the first sound, which always follows a user gesture.

export type FpsWeaponSound = 'rifle' | 'pistol'

export type FpsAudio = ReturnType<typeof createFpsAudio>

export function createFpsAudio() {
  let ctx: AudioContext | undefined
  let master: GainNode | undefined
  let dry: GainNode | undefined
  let wet: GainNode | undefined
  let noise: AudioBuffer | undefined
  let muted = false
  const volume = 0.5

  // A long, dark impulse: the concrete and tile of a station hall.
  function stationImpulse(ac: AudioContext) {
    const seconds = 1.9
    const length = Math.floor(ac.sampleRate * seconds)
    const impulse = ac.createBuffer(2, length, ac.sampleRate)
    for (let channel = 0; channel < 2; channel++) {
      const data = impulse.getChannelData(channel)
      let low = 0
      for (let i = 0; i < length; i++) {
        const u = i / length
        // Sparse early slap-back from the far wall, then a diffuse tail.
        const early = i < ac.sampleRate * 0.09 && Math.random() < 0.012 ? 2.4 : 1
        const white = (Math.random() * 2 - 1) * early
        low += (white - low) * (0.55 - 0.4 * u)
        data[i] = low * Math.pow(1 - u, 2.6)
      }
    }
    return impulse
  }

  function ensure() {
    if (ctx) {
      if (ctx.state === 'suspended') void ctx.resume().catch(() => {})
      return ctx
    }
    const Ctor = window.AudioContext
      ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!Ctor) return undefined
    try {
      ctx = new Ctor()
    } catch {
      return undefined
    }
    master = ctx.createGain()
    master.gain.value = muted ? 0 : volume
    const limiter = ctx.createDynamicsCompressor()
    limiter.threshold.value = -10
    limiter.knee.value = 8
    limiter.ratio.value = 9
    limiter.attack.value = 0.002
    limiter.release.value = 0.12
    master.connect(limiter).connect(ctx.destination)
    dry = ctx.createGain()
    dry.connect(master)
    wet = ctx.createGain()
    wet.gain.value = 0.34
    const reverb = ctx.createConvolver()
    reverb.buffer = stationImpulse(ctx)
    wet.connect(reverb).connect(master)
    noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
    const data = noise.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
    return ctx
  }

  type Out = { pan?: number, reverb?: number }

  // Route one voice to the dry bus and, optionally, the station reverb.
  function output(ac: AudioContext, { pan = 0, reverb = 0 }: Out) {
    const bus = ac.createGain()
    let tail: AudioNode = bus
    if (pan) {
      const panner = ac.createStereoPanner()
      panner.pan.value = Math.max(-1, Math.min(1, pan))
      bus.connect(panner)
      tail = panner
    }
    tail.connect(dry!)
    if (reverb > 0) {
      const send = ac.createGain()
      send.gain.value = reverb
      tail.connect(send).connect(wet!)
    }
    return bus
  }

  function burst(
    ac: AudioContext, dest: AudioNode, at: number, duration: number, gain: number,
    type: BiquadFilterType, from: number, to = from, q = 0.8
  ) {
    const source = ac.createBufferSource()
    source.buffer = noise!
    const filter = ac.createBiquadFilter()
    filter.type = type
    filter.Q.value = q
    filter.frequency.setValueAtTime(from, at)
    if (to !== from) filter.frequency.exponentialRampToValueAtTime(Math.max(20, to), at + duration)
    const env = ac.createGain()
    env.gain.setValueAtTime(0.0001, at)
    env.gain.exponentialRampToValueAtTime(gain, at + 0.0015)
    env.gain.exponentialRampToValueAtTime(0.0001, at + duration)
    source.connect(filter).connect(env).connect(dest)
    source.start(at, Math.random() * 1.6, duration + 0.03)
  }

  function tone(
    ac: AudioContext, dest: AudioNode, at: number, duration: number, gain: number,
    type: OscillatorType, from: number, to = from, attack = 0.002
  ) {
    const osc = ac.createOscillator()
    osc.type = type
    osc.frequency.setValueAtTime(from, at)
    if (to !== from) osc.frequency.exponentialRampToValueAtTime(Math.max(1, to), at + duration)
    const env = ac.createGain()
    env.gain.setValueAtTime(0.0001, at)
    env.gain.exponentialRampToValueAtTime(gain, at + attack)
    env.gain.exponentialRampToValueAtTime(0.0001, at + duration)
    osc.connect(env).connect(dest)
    osc.start(at)
    osc.stop(at + duration + 0.03)
  }

  // A short mechanical contact: a bright noise tick plus a pitched body.
  function click(ac: AudioContext, dest: AudioNode, at: number, pitch: number, gain: number, body = 0.03) {
    burst(ac, dest, at, 0.022, gain, 'bandpass', pitch * 2.6, pitch * 1.9, 2.2)
    tone(ac, dest, at, body, gain * 0.55, 'triangle', pitch, pitch * 0.62)
  }

  function begin() {
    if (muted) return undefined
    const ac = ensure()
    if (!ac || !noise) return undefined
    return ac
  }

  const jitter = (amount: number) => 1 + (Math.random() * 2 - 1) * amount

  return {
    /** Create or resume the context. Call from a user gesture. */
    resume() { ensure() },
    setMuted(value: boolean) {
      muted = value
      if (ctx && master) master.gain.setTargetAtTime(value ? 0 : volume, ctx.currentTime, 0.03)
    },
    get muted() { return muted },

    shot(weapon: FpsWeaponSound) {
      const ac = begin()
      if (!ac) return
      const at = ac.currentTime
      const k = jitter(0.05)
      if (weapon === 'rifle') {
        const out = output(ac, { reverb: 0.55 })
        // Low-end thump, supersonic crack, gas body and the bolt cycling.
        tone(ac, out, at, 0.16, 0.95, 'sine', 168 * k, 44, 0.001)
        tone(ac, out, at, 0.05, 0.3, 'square', 420 * k, 110, 0.001)
        burst(ac, out, at, 0.055, 0.9, 'highpass', 2100 * k, 1300, 0.6)
        burst(ac, out, at, 0.2, 0.62, 'bandpass', 1250 * k, 300, 0.7)
        burst(ac, out, at + 0.012, 0.36, 0.3, 'lowpass', 820, 170, 0.5)
        click(ac, out, at + 0.048, 2500 * k, 0.1, 0.014)
      } else {
        const out = output(ac, { reverb: 0.4 })
        tone(ac, out, at, 0.1, 0.72, 'sine', 228 * k, 66, 0.001)
        burst(ac, out, at, 0.04, 0.85, 'highpass', 2900 * k, 1900, 0.6)
        burst(ac, out, at, 0.12, 0.5, 'bandpass', 1750 * k, 520, 0.9)
        burst(ac, out, at + 0.01, 0.2, 0.17, 'lowpass', 1000, 240, 0.5)
        click(ac, out, at + 0.04, 3300 * k, 0.12, 0.012)
      }
    },

    /** Mag out click → mag in clack → bolt rack / slide release. */
    reload(weapon: FpsWeaponSound) {
      const ac = begin()
      if (!ac) return
      const at = ac.currentTime
      const out = output(ac, { pan: 0.16, reverb: 0.08 })
      if (weapon === 'rifle') {
        click(ac, out, at + 0.22, 1500, 0.3, 0.03)
        burst(ac, out, at + 0.25, 0.09, 0.1, 'bandpass', 900, 500, 1.2)
        click(ac, out, at + 0.8, 880, 0.44, 0.055)
        burst(ac, out, at + 0.8, 0.045, 0.3, 'lowpass', 1500, 600)
        burst(ac, out, at + 1.14, 0.075, 0.2, 'bandpass', 2400, 1250, 1.5)
        click(ac, out, at + 1.22, 2050, 0.28, 0.02)
        click(ac, out, at + 1.3, 1250, 0.46, 0.04)
      } else {
        click(ac, out, at + 0.16, 1900, 0.26, 0.022)
        burst(ac, out, at + 0.19, 0.07, 0.08, 'bandpass', 1100, 650, 1.2)
        click(ac, out, at + 0.6, 1080, 0.4, 0.045)
        burst(ac, out, at + 0.6, 0.035, 0.24, 'lowpass', 1700, 700)
        click(ac, out, at + 0.9, 1700, 0.42, 0.032)
        burst(ac, out, at + 0.9, 0.045, 0.2, 'highpass', 3000, 2000)
      }
    },

    /** Dry trigger click on an empty chamber. */
    empty() {
      const ac = begin()
      if (!ac) return
      const out = output(ac, {})
      click(ac, out, ac.currentTime, 2500, 0.26, 0.016)
      click(ac, out, ac.currentTime + 0.035, 1500, 0.1, 0.02)
    },

    /** Holster / draw rustle when switching weapons. */
    swap() {
      const ac = begin()
      if (!ac) return
      const at = ac.currentTime
      const out = output(ac, { pan: 0.12 })
      burst(ac, out, at, 0.12, 0.09, 'bandpass', 650, 1500, 0.8)
      click(ac, out, at + 0.17, 1350, 0.2, 0.028)
    },

    hitmarker() {
      const ac = begin()
      if (!ac) return
      const at = ac.currentTime
      const out = output(ac, {})
      tone(ac, out, at, 0.045, 0.2, 'square', 1850, 1500, 0.001)
      burst(ac, out, at, 0.02, 0.2, 'highpass', 5200)
    },

    /** Bright metallic ping for critical optic hits. */
    headshot() {
      const ac = begin()
      if (!ac) return
      const at = ac.currentTime
      const out = output(ac, { reverb: 0.16 })
      // Inharmonic partials ring like struck steel.
      tone(ac, out, at, 0.5, 0.26, 'sine', 2093, 2080, 0.001)
      tone(ac, out, at, 0.36, 0.16, 'sine', 3136, 3120, 0.001)
      tone(ac, out, at, 0.24, 0.1, 'sine', 5274, 5250, 0.001)
      tone(ac, out, at, 0.05, 0.14, 'square', 1320, 1100, 0.001)
      burst(ac, out, at, 0.024, 0.26, 'highpass', 6500)
    },

    /** Drone destroyed. `pan` −1…1 places it, `distance` in metres softens it. */
    explosion(pan = 0, distance = 0) {
      const ac = begin()
      if (!ac) return
      const at = ac.currentTime
      const near = 1 / (1 + distance * 0.055)
      const out = output(ac, { pan: pan * 0.8, reverb: 0.7 })
      out.gain.value = 0.35 + 0.65 * near
      tone(ac, out, at, 0.42, 1, 'sine', 132, 30, 0.002)
      burst(ac, out, at, 0.07, 0.7, 'highpass', 1700, 900, 0.5)
      burst(ac, out, at, 0.5, 0.85, 'lowpass', 2300, 130, 0.6)
      burst(ac, out, at + 0.05, 0.3, 0.3, 'bandpass', 3400, 700, 1.8)
      // Dying electronics.
      tone(ac, out, at, 0.26, 0.12, 'sawtooth', 1500, 120, 0.002)
      for (let i = 0; i < 4; i++) {
        click(ac, out, at + 0.12 + i * 0.07 + Math.random() * 0.04, 2400 + Math.random() * 2200, 0.09, 0.012)
      }
    },

    /** Telegraph before an enemy shot, then the bolt leaving. */
    enemyShot(pan = 0, distance = 0, heavy = false) {
      const ac = begin()
      if (!ac) return
      const at = ac.currentTime
      const out = output(ac, { pan: pan * 0.8, reverb: 0.35 })
      out.gain.value = 0.7 / (1 + distance * 0.07)
      const base = heavy ? 520 : 980
      tone(ac, out, at, 0.2, 0.3, 'sawtooth', base * 1.9, base * 0.42, 0.003)
      tone(ac, out, at, 0.14, 0.2, 'square', base, base * 0.5, 0.002)
      burst(ac, out, at, 0.09, 0.22, 'bandpass', base * 3, base * 1.2, 2.4)
    },

    /** Body thud and a short ring when the player takes a hit. */
    playerHit() {
      const ac = begin()
      if (!ac) return
      const at = ac.currentTime
      const out = output(ac, { reverb: 0.1 })
      tone(ac, out, at, 0.2, 0.95, 'sine', 118, 40, 0.002)
      burst(ac, out, at, 0.1, 0.5, 'lowpass', 620, 150)
      burst(ac, out, at, 0.03, 0.2, 'bandpass', 2600, 1600, 1.4)
      tone(ac, out, at + 0.02, 0.3, 0.05, 'sine', 3900, 3700, 0.01)
    },

    /** Rising two-note sting announcing a wave. */
    waveStart() {
      const ac = begin()
      if (!ac) return
      const at = ac.currentTime
      const out = output(ac, { reverb: 0.3 })
      tone(ac, out, at, 0.16, 0.14, 'square', 440, 440, 0.004)
      tone(ac, out, at + 0.15, 0.3, 0.16, 'square', 659.3, 659.3, 0.004)
      tone(ac, out, at + 0.15, 0.3, 0.08, 'sine', 1318.5, 1318.5, 0.004)
    },

    gameOver() {
      const ac = begin()
      if (!ac) return
      const at = ac.currentTime
      const out = output(ac, { reverb: 0.5 })
      tone(ac, out, at, 0.5, 0.22, 'sawtooth', 220, 110, 0.01)
      tone(ac, out, at + 0.3, 0.9, 0.24, 'sawtooth', 146.8, 55, 0.01)
      burst(ac, out, at, 1, 0.14, 'lowpass', 900, 90)
    },
  }
}
