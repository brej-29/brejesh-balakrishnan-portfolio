/**
 * Gentle procedural Web Audio soundscape for Elsewhere.
 * Zero external samples; every sound is synthesized softly on user interaction.
 */
export class ElsewhereAudio {
  private ctx: AudioContext | null = null;
  private enabled = false;
  private bloomStep = 0;

  // Pentatonic-warm chords tuned per island (Hz)
  private readonly islandChords: number[][] = [
    [392.0, 493.88, 587.33], // 0 Watchtower (G major)
    [440.0, 523.25, 659.25], // 1 Paper Library (A minor / C6)
    [349.23, 440.0, 523.25], // 2 Dream Studio (F major)
    [329.63, 440.0, 659.25], // 3 Forecast Garden (E sus / A)
    [293.66, 440.0, 587.33], // 4 Number Mill (D5)
    [392.0, 523.25, 659.25], // 5 Journey Station (C/G)
    [493.88, 587.33, 739.99], // 6 Medal Observatory (B minor 7)
  ];

  private readonly bloomScale = [
    523.25, 587.33, 659.25, 783.99, 880.0, 1046.5,
  ];

  setEnabled(value: boolean) {
    this.enabled = value;
    if (value) {
      this.ensureContext();
      this.playToggle(true);
    }
  }

  isEnabled() {
    return this.enabled;
  }

  private ensureContext(): AudioContext | null {
    if (!this.enabled) return null;
    try {
      this.ctx ??= new AudioContext();
      if (this.ctx.state === "suspended") void this.ctx.resume();
      return this.ctx;
    } catch {
      this.enabled = false;
      return null;
    }
  }

  private tone(
    freq: number,
    delay: number,
    duration: number,
    volume: number,
    type: OscillatorType = "sine",
    slideTo?: number,
  ) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(
        Math.max(40, slideTo),
        t0 + duration,
      );
    }
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(volume, t0 + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + duration + 0.03);
  }

  playToggle(on: boolean) {
    this.tone(on ? 523.25 : 440, 0, 0.25, 0.03, "triangle");
    this.tone(on ? 659.25 : 349.23, 0.06, 0.3, 0.025, "sine");
  }

  playIsland(index: number, stampedFresh: boolean) {
    const chord =
      this.islandChords[((index % this.islandChords.length) + this.islandChords.length) % this.islandChords.length];
    chord.forEach((f, i) => {
      this.tone(f, i * 0.075, 0.65, 0.032, "sine");
      this.tone(f * 2, i * 0.075 + 0.01, 0.35, 0.01, "triangle");
    });
    if (stampedFresh) {
      // Soft tactile rubber-stamp thump
      this.tone(135, 0.02, 0.11, 0.045, "triangle", 68);
    }
  }

  playBloom() {
    const note = this.bloomScale[this.bloomStep++ % this.bloomScale.length];
    this.tone(note, 0, 0.38, 0.035, "sine");
    this.tone(note * 1.5, 0.07, 0.42, 0.02, "triangle");
  }

  playTrainWhistle() {
    // Classic warm two-tone miniature steam whistle
    this.tone(740, 0, 0.22, 0.025, "triangle", 765);
    this.tone(932, 0.02, 0.2, 0.018, "sine", 955);
    this.tone(740, 0.28, 0.36, 0.028, "triangle", 720);
    this.tone(932, 0.3, 0.34, 0.02, "sine", 910);
  }

  playPip() {
    // Playful little double chirp
    this.tone(680, 0, 0.12, 0.03, "sine", 980);
    this.tone(820, 0.11, 0.15, 0.028, "sine", 1180);
  }

  playMail() {
    this.tone(587.33, 0, 0.2, 0.026, "triangle");
    this.tone(880, 0.08, 0.32, 0.022, "sine");
  }

  playBalloon(takingOff: boolean) {
    if (takingOff) {
      this.tone(261.63, 0, 0.55, 0.028, "sine", 392);
      this.tone(392.0, 0.12, 0.55, 0.024, "triangle", 523.25);
      this.tone(523.25, 0.24, 0.65, 0.022, "sine");
    } else {
      this.tone(523.25, 0, 0.4, 0.024, "sine", 392);
      this.tone(392.0, 0.14, 0.5, 0.022, "triangle", 329.63);
    }
  }

  playEvening(isEvening: boolean) {
    const notes = isEvening
      ? [659.25, 587.33, 493.88, 392.0]
      : [392.0, 493.88, 587.33, 659.25];
    notes.forEach((n, i) => this.tone(n, i * 0.09, 0.55, 0.024, "sine"));
  }

  playCelebration() {
    const arp = [523.25, 659.25, 783.99, 987.77, 1046.5, 1318.5, 1567.98];
    arp.forEach((n, i) => {
      this.tone(n, i * 0.085, 0.9, 0.03, "sine");
      this.tone(n * 0.5, i * 0.085, 0.7, 0.016, "triangle");
    });
  }

  playHover() {
    this.tone(620, 0, 0.06, 0.01, "sine");
  }

  dispose() {
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}
