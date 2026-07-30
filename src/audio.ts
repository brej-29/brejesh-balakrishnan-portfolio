// BREJ·OS sound design. Every sound here is synthesised at runtime — no
// audio files ship with the site, so nothing is licensed, nothing blocks
// first paint, and a missing asset can never break the page.
//
// Signal path:  [ambient bus] ─┐
//                              ├─→ [master] → [analyser] → destination
//               [sfx bus] ─────┘
// The ambient bus ducks under voice lines and important UI feedback.
//
// Audio only ever starts from an explicit user gesture (the boot screen's
// sound choice, or the HUD toggle).
const PREF_KEY = "brejos-sound"
const VOL_KEY = "brejos-volume"
/** Optional voice-over. If absent we fall back to SpeechSynthesis. */
const VOICE_URL = "/audio/login.mp3"
const VOICE_LINE = "Logging in to system."

export type CueName =
  | "hover"
  | "click"
  | "tick"
  | "stage"
  | "open"
  | "close"
  | "menu"
  | "magnet"
  | "confirm"
  | "boot"

class AudioEngine {
  private ctx: AudioContext | null = null
  private master: GainNode | null = null
  private ambientBus: GainNode | null = null
  private sfxBus: GainNode | null = null
  private analyser: AnalyserNode | null = null
  private reverb: ConvolverNode | null = null
  private freqData: Uint8Array | null = null
  private ambientNodes: Array<() => void> = []
  private blipTimer = 0
  private lastCueAt = 0
  private started = false
  private voiceStarted = false

  enabled = false
  volume = 0.7

  constructor() {
    this.enabled = localStorage.getItem(PREF_KEY) === "on"
    const v = Number(localStorage.getItem(VOL_KEY))
    if (Number.isFinite(v) && v >= 0 && v <= 1) this.volume = v
  }

  // ── graph ────────────────────────────────────────────────────
  private ensureCtx(): boolean {
    if (this.ctx) return true
    try {
      const Ctor =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
      if (!Ctor) return false
      const ctx = new Ctor()
      this.ctx = ctx

      this.master = ctx.createGain()
      this.master.gain.value = this.volume

      this.analyser = ctx.createAnalyser()
      this.analyser.fftSize = 128
      this.analyser.smoothingTimeConstant = 0.82
      this.freqData = new Uint8Array(this.analyser.frequencyBinCount)

      this.ambientBus = ctx.createGain()
      this.ambientBus.gain.value = 0
      this.sfxBus = ctx.createGain()
      this.sfxBus.gain.value = 1

      // procedural impulse response — a small dark room, no asset needed
      this.reverb = ctx.createConvolver()
      this.reverb.buffer = this.makeImpulse(2.6, 3.4)
      const revGain = ctx.createGain()
      revGain.gain.value = 0.32
      this.reverb.connect(revGain)
      revGain.connect(this.master)

      this.ambientBus.connect(this.master)
      this.sfxBus.connect(this.master)
      this.master.connect(this.analyser)
      this.analyser.connect(ctx.destination)
      return true
    } catch {
      this.ctx = null
      return false
    }
  }

  private makeImpulse(seconds: number, decay: number): AudioBuffer {
    const ctx = this.ctx!
    const rate = ctx.sampleRate
    const len = Math.floor(rate * seconds)
    const buf = ctx.createBuffer(2, len, rate)
    for (let c = 0; c < 2; c++) {
      const data = buf.getChannelData(c)
      for (let i = 0; i < len; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay)
      }
    }
    return buf
  }

  private noiseBuffer(seconds = 2): AudioBuffer {
    const ctx = this.ctx!
    const len = Math.floor(ctx.sampleRate * seconds)
    const buf = ctx.createBuffer(1, len, ctx.sampleRate)
    const d = buf.getChannelData(0)
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1
    return buf
  }

  // ── public control ───────────────────────────────────────────
  setEnabled(on: boolean) {
    this.enabled = on
    try {
      localStorage.setItem(PREF_KEY, on ? "on" : "off")
    } catch {
      /* storage can be denied; sound still works for this session */
    }
    if (!on) {
      this.stopAmbient()
      window.speechSynthesis?.cancel()
      return
    }
    if (!this.ensureCtx()) return
    this.ctx!.resume().catch(() => {})
    this.startAmbient()
  }

  setVolume(v: number) {
    this.volume = Math.max(0, Math.min(1, v))
    try {
      localStorage.setItem(VOL_KEY, String(this.volume))
    } catch {
      /* ignore */
    }
    if (this.master && this.ctx) {
      this.master.gain.cancelScheduledValues(this.ctx.currentTime)
      this.master.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.05)
    }
  }

  /** 0..1 loudness for audio-reactive visuals. Cheap enough to poll per frame. */
  level(): number {
    if (!this.enabled || !this.analyser || !this.freqData) return 0
    // Uint8Array<ArrayBuffer> vs ArrayBufferLike: the DOM lib types are
    // stricter than the runtime, and the buffer is always a plain ArrayBuffer
    this.analyser.getByteFrequencyData(this.freqData as Uint8Array<ArrayBuffer>)
    let sum = 0
    for (let i = 0; i < this.freqData.length; i++) sum += this.freqData[i]
    return Math.min(1, sum / this.freqData.length / 118)
  }

  /** Pull the ambient bed down briefly so a cue or voice line reads clearly. */
  duck(depth = 0.35, hold = 0.6) {
    if (!this.ctx || !this.ambientBus) return
    const t = this.ctx.currentTime
    const g = this.ambientBus.gain
    g.cancelScheduledValues(t)
    g.setTargetAtTime(depth, t, 0.08)
    g.setTargetAtTime(1, t + hold, 0.5)
  }

  // ── startup sequence ─────────────────────────────────────────
  /**
   * Boot handshake: sub thump → riser → voice line → init chirps → ambience.
   * The tail of the sequence is scheduled against the voice's real duration,
   * so a longer read is never talked over. Never awaited by the caller: a
   * missing or slow voice cannot delay entry to the site.
   */
  async startup() {
    if (!this.enabled || !this.ensureCtx()) return
    const ctx = this.ctx!
    await ctx.resume().catch(() => {})
    const t0 = ctx.currentTime

    // 1 · sub thump — the system takes a breath
    this.tone({ type: "sine", from: 82, to: 34, at: t0, dur: 0.9, gain: 0.32, curve: "exp" })
    // 2 · riser into the login
    this.tone({ type: "sawtooth", from: 90, to: 520, at: t0 + 0.12, dur: 0.75, gain: 0.055, filter: 1400 })

    // 3 · voice line. Returns when it knows how long the line runs.
    const voiceEnd = await this.speak(t0 + 0.5)
    if (!this.enabled) return

    // 4 · initialisation chirps, once the voice has finished
    for (let i = 0; i < 5; i++) {
      this.tone({
        type: "square",
        from: 900 + i * 240,
        to: 900 + i * 240,
        at: voiceEnd + 0.2 + i * 0.11,
        dur: 0.05,
        gain: 0.022,
      })
    }
    // 5 · completion chord
    ;[392, 587.3, 784].forEach((f, i) =>
      this.tone({ type: "sine", from: f, to: f, at: voiceEnd + 0.85 + i * 0.05, dur: 1.5, gain: 0.05, reverb: true }),
    )

    // ambience rises so it is at full level as the voice resolves
    this.startAmbient(Math.max(2, voiceEnd - ctx.currentTime + 0.8))
  }

  /**
   * Plays the voice-over: a licensed audio file if one has been added at
   * VOICE_URL, otherwise SpeechSynthesis, otherwise nothing.
   * Returns the context time at which the line finishes.
   */
  private async speak(at: number): Promise<number> {
    const ctx = this.ctx!
    // the line must never double up, whichever path ends up playing it
    if (this.voiceStarted) return Math.max(at, ctx.currentTime)
    this.voiceStarted = true

    // 1 · preferred: decode into the mixer, so the voice sits in the same
    //     reverb and ducking graph as everything else.
    //     `no-cache` forces revalidation — a 404 cached from before the asset
    //     existed would otherwise pin this to the fallback path permanently.
    try {
      const res = await fetch(VOICE_URL, { cache: "no-cache" })
      if (res.ok) {
        const bytes = await res.arrayBuffer()
        try {
          const buf = await ctx.decodeAudioData(bytes)
          const start = Math.max(at, ctx.currentTime)
          const src = ctx.createBufferSource()
          src.buffer = buf
          const g = ctx.createGain()
          g.gain.value = 0.9
          src.connect(g)
          g.connect(this.sfxBus!)
          if (this.reverb) g.connect(this.reverb)
          src.start(start)
          src.onended = () => {
            src.disconnect()
            g.disconnect()
          }
          // hold the ambient bed down for the whole read
          this.duck(0.18, buf.duration + 0.3)
          return start + buf.duration
        } catch {
          // 2 · the file is there but WebAudio could not decode it — play it
          //     as a media element rather than dropping to a robot voice
          const dur = await this.playVoiceElement()
          if (dur !== null) return ctx.currentTime + dur
        }
      }
    } catch {
      /* no voice asset at all — expected on a fresh clone */
    }

    // 3 · last resort. SpeechSynthesis gives no reliable duration.
    this.duck(0.18, 2.2)
    this.speechFallback()
    return Math.max(at, ctx.currentTime) + 1.8
  }

  /** Plays the voice file through an <audio> element. Resolves with its
   *  duration, or null if it cannot be played at all. */
  private playVoiceElement(): Promise<number | null> {
    return new Promise((resolve) => {
      let settled = false
      const done = (v: number | null) => {
        if (settled) return
        settled = true
        clearTimeout(guard)
        resolve(v)
      }
      const guard = window.setTimeout(() => done(null), 3000)
      try {
        const el = new Audio(VOICE_URL)
        el.preload = "auto"
        el.volume = Math.min(1, this.volume + 0.1)
        el.addEventListener("error", () => done(null), { once: true })
        el.addEventListener(
          "loadedmetadata",
          () => {
            const d = Number.isFinite(el.duration) && el.duration > 0 ? el.duration : 2
            this.duck(0.18, d + 0.3)
            el.play().then(() => done(d)).catch(() => done(null))
          },
          { once: true },
        )
      } catch {
        done(null)
      }
    })
  }

  private speechFallback() {
    try {
      const synth = window.speechSynthesis
      if (!synth || typeof SpeechSynthesisUtterance === "undefined") return

      // The voice list loads asynchronously on some platforms, so this races
      // a `voiceschanged` listener against a timeout. Whichever wins must
      // cancel the other, or the line is spoken twice.
      let spoken = false
      let timer = 0
      const onVoices = () => say()

      const say = () => {
        if (spoken) return
        spoken = true
        clearTimeout(timer)
        synth.removeEventListener("voiceschanged", onVoices)

        const u = new SpeechSynthesisUtterance(VOICE_LINE)
        u.rate = 0.92
        u.pitch = 0.65
        u.volume = Math.min(1, this.volume + 0.15)
        // prefer a calm, low English voice when the platform offers a choice
        const voices = synth.getVoices()
        const pick =
          voices.find((v) => /en-GB/i.test(v.lang) && /male|daniel|george/i.test(v.name)) ??
          voices.find((v) => /en/i.test(v.lang) && /male|david|alex|daniel/i.test(v.name)) ??
          voices.find((v) => /en/i.test(v.lang))
        if (pick) u.voice = pick
        synth.cancel() // drop anything already queued
        synth.speak(u)
      }

      if (synth.getVoices().length === 0) {
        synth.addEventListener("voiceschanged", onVoices)
        timer = window.setTimeout(say, 350)
      } else {
        say()
      }
    } catch {
      /* speech unavailable — the boot sequence simply stays instrumental */
    }
  }

  // ── ambience ─────────────────────────────────────────────────
  private startAmbient(fadeIn = 3) {
    if (!this.enabled || !this.ensureCtx() || this.started) return
    const ctx = this.ctx!
    this.started = true

    // sub drone: two detuned oscillators through a slowly breathing lowpass
    const droneGain = ctx.createGain()
    droneGain.gain.value = 0.5
    const lp = ctx.createBiquadFilter()
    lp.type = "lowpass"
    lp.frequency.value = 190
    lp.Q.value = 4
    const o1 = ctx.createOscillator()
    o1.type = "sine"
    o1.frequency.value = 55
    const o2 = ctx.createOscillator()
    o2.type = "triangle"
    o2.frequency.value = 55.6
    const o3 = ctx.createOscillator()
    o3.type = "sine"
    o3.frequency.value = 82.5
    const o3g = ctx.createGain()
    o3g.gain.value = 0.22

    const lfo = ctx.createOscillator()
    lfo.frequency.value = 0.05
    const lfoGain = ctx.createGain()
    lfoGain.gain.value = 90
    lfo.connect(lfoGain)
    lfoGain.connect(lp.frequency)

    o1.connect(lp)
    o2.connect(lp)
    o3.connect(o3g)
    o3g.connect(lp)
    lp.connect(droneGain)
    droneGain.connect(this.ambientBus!)

    // air: filtered noise, the room tone of a machine hall
    const noise = ctx.createBufferSource()
    noise.buffer = this.noiseBuffer(4)
    noise.loop = true
    const bp = ctx.createBiquadFilter()
    bp.type = "bandpass"
    bp.frequency.value = 900
    bp.Q.value = 0.7
    const noiseGain = ctx.createGain()
    noiseGain.gain.value = 0.02
    const nLfo = ctx.createOscillator()
    nLfo.frequency.value = 0.033
    const nLfoGain = ctx.createGain()
    nLfoGain.gain.value = 420
    nLfo.connect(nLfoGain)
    nLfoGain.connect(bp.frequency)
    noise.connect(bp)
    bp.connect(noiseGain)
    noiseGain.connect(this.ambientBus!)

    o1.start(); o2.start(); o3.start(); lfo.start(); nLfo.start(); noise.start()

    const t = ctx.currentTime
    this.ambientBus!.gain.cancelScheduledValues(t)
    this.ambientBus!.gain.setValueAtTime(0.0001, t)
    this.ambientBus!.gain.linearRampToValueAtTime(1, t + fadeIn)

    // distant telemetry blips, irregular so it never sounds like a loop
    const scheduleBlip = () => {
      if (!this.enabled) return
      const notes = [523.25, 587.33, 698.46, 783.99, 1046.5]
      this.tone({
        type: "sine",
        from: notes[(Math.random() * notes.length) | 0],
        to: notes[(Math.random() * notes.length) | 0],
        at: this.ctx!.currentTime + 0.01,
        dur: 0.9,
        gain: 0.016,
        reverb: true,
        bus: "ambient",
      })
      this.blipTimer = window.setTimeout(scheduleBlip, 5000 + Math.random() * 9000)
    }
    this.blipTimer = window.setTimeout(scheduleBlip, 4200)

    this.ambientNodes = [
      () => {
        try {
          o1.stop(); o2.stop(); o3.stop(); lfo.stop(); nLfo.stop(); noise.stop()
          o1.disconnect(); o2.disconnect(); o3.disconnect(); o3g.disconnect()
          lfo.disconnect(); lfoGain.disconnect(); nLfo.disconnect(); nLfoGain.disconnect()
          noise.disconnect(); bp.disconnect(); noiseGain.disconnect(); lp.disconnect(); droneGain.disconnect()
        } catch {
          /* already torn down */
        }
      },
    ]
  }

  private stopAmbient() {
    clearTimeout(this.blipTimer)
    if (!this.ctx || !this.ambientBus) {
      this.started = false
      return
    }
    const t = this.ctx.currentTime
    this.ambientBus.gain.cancelScheduledValues(t)
    this.ambientBus.gain.setTargetAtTime(0.0001, t, 0.2)
    const nodes = this.ambientNodes
    this.ambientNodes = []
    this.started = false
    setTimeout(() => nodes.forEach((stop) => stop()), 900)
  }

  // ── one-shot voice ───────────────────────────────────────────
  private tone(o: {
    type: OscillatorType
    from: number
    to: number
    at: number
    dur: number
    gain: number
    curve?: "exp" | "lin"
    filter?: number
    reverb?: boolean
    bus?: "sfx" | "ambient"
  }) {
    if (!this.ctx) return
    const ctx = this.ctx
    const at = Math.max(o.at, ctx.currentTime)
    const osc = ctx.createOscillator()
    osc.type = o.type
    const g = ctx.createGain()
    let node: AudioNode = osc

    if (o.filter) {
      const f = ctx.createBiquadFilter()
      f.type = "lowpass"
      f.frequency.value = o.filter
      osc.connect(f)
      node = f
    }
    node.connect(g)
    g.connect(o.bus === "ambient" ? this.ambientBus! : this.sfxBus!)
    if (o.reverb && this.reverb) g.connect(this.reverb)

    osc.frequency.setValueAtTime(o.from, at)
    if (o.to !== o.from) {
      if (o.curve === "exp") osc.frequency.exponentialRampToValueAtTime(Math.max(1, o.to), at + o.dur)
      else osc.frequency.linearRampToValueAtTime(o.to, at + o.dur)
    }
    g.gain.setValueAtTime(0.0001, at)
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, o.gain), at + Math.min(0.03, o.dur * 0.2))
    g.gain.exponentialRampToValueAtTime(0.0001, at + o.dur)

    osc.start(at)
    osc.stop(at + o.dur + 0.05)
    osc.onended = () => {
      osc.disconnect()
      g.disconnect()
    }
  }

  /** Interaction cues. Silent unless the visitor opted in. */
  cue(kind: CueName) {
    if (!this.enabled || !this.ensureCtx()) return
    const now = performance.now()
    if ((kind === "hover" || kind === "magnet") && now - this.lastCueAt < 80) return
    this.lastCueAt = now
    const ctx = this.ctx!
    const t = ctx.currentTime

    switch (kind) {
      case "hover":
        this.tone({ type: "sine", from: 1420, to: 1420, at: t, dur: 0.05, gain: 0.012 })
        break
      case "magnet":
        this.tone({ type: "sine", from: 1980, to: 2320, at: t, dur: 0.07, gain: 0.008 })
        break
      case "tick":
        this.tone({ type: "square", from: 2600, to: 2600, at: t, dur: 0.025, gain: 0.005 })
        break
      case "click":
        this.tone({ type: "triangle", from: 700, to: 1120, at: t, dur: 0.11, gain: 0.04 })
        break
      case "stage":
        // two-note motif as the pipeline advances a node
        this.tone({ type: "sine", from: 660, to: 660, at: t, dur: 0.16, gain: 0.02, reverb: true })
        this.tone({ type: "sine", from: 990, to: 990, at: t + 0.075, dur: 0.3, gain: 0.014, reverb: true })
        this.duck(0.62, 0.25)
        break
      case "open":
        this.duck(0.4, 0.5)
        this.tone({ type: "sawtooth", from: 180, to: 620, at: t, dur: 0.3, gain: 0.03, filter: 1800 })
        this.tone({ type: "sine", from: 880, to: 1320, at: t + 0.06, dur: 0.35, gain: 0.028, reverb: true })
        break
      case "close":
        this.tone({ type: "sine", from: 880, to: 420, at: t, dur: 0.24, gain: 0.028 })
        break
      case "menu":
        this.tone({ type: "triangle", from: 420, to: 760, at: t, dur: 0.16, gain: 0.03 })
        break
      case "confirm":
        this.duck(0.5, 0.4)
        ;[659.25, 987.77].forEach((f, i) =>
          this.tone({ type: "sine", from: f, to: f, at: t + i * 0.09, dur: 0.5, gain: 0.04, reverb: true }),
        )
        break
      case "boot":
        this.tone({ type: "sine", from: 320, to: 960, at: t, dur: 0.45, gain: 0.05, reverb: true })
        break
    }
  }

  /** Hover/click cues for every interactive element, bound once. */
  attachGlobal() {
    document.addEventListener(
      "pointerenter",
      (e) => {
        const el = e.target as HTMLElement
        if (el instanceof HTMLElement && el.closest("a, button")) this.cue("hover")
      },
      { capture: true, passive: true },
    )
    document.addEventListener(
      "click",
      (e) => {
        const el = e.target as HTMLElement
        if (el instanceof HTMLElement && el.closest("a, button")) this.cue("click")
      },
      { capture: true, passive: true },
    )
  }
}

export const audio = new AudioEngine()
