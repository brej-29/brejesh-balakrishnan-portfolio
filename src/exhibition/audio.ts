import type { SkyMood } from "./places";

/**
 * Procedural Web Audio soundscape & tactile foley for Elsewhere.
 * Zero external audio samples: synthesized cleanly on user opt-in.
 */
export class ElsewhereAudio {
  private ctx: AudioContext | null = null;
  private enabled = false;
  private bloomStep = 0;
  private droneGain: GainNode | null = null;
  private droneOscs: OscillatorNode[] = [];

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
    523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66,
  ];

  setEnabled(value: boolean) {
    this.enabled = value;
    if (value) {
      this.ensureContext();
      this.startAmbientPad();
      this.playToggle(true);
    } else {
      this.stopAmbientPad();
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

  private startAmbientPad() {
    const ctx = this.ensureContext();
    if (!ctx || this.droneGain) return;
    const master = ctx.createGain();
    master.gain.setValueAtTime(0.0001, ctx.currentTime);
    master.gain.linearRampToValueAtTime(0.009, ctx.currentTime + 1.4);
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(620, ctx.currentTime);
    master.connect(filter).connect(ctx.destination);
    this.droneGain = master;

    for (const freq of [196.0, 293.66, 392.0]) {
      const osc = ctx.createOscillator();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, ctx.currentTime);
      osc.connect(master);
      osc.start();
      this.droneOscs.push(osc);
    }
  }

  private stopAmbientPad() {
    if (this.ctx && this.droneGain) {
      const now = this.ctx.currentTime;
      this.droneGain.gain.setTargetAtTime(0.0001, now, 0.15);
    }
    this.droneOscs.forEach((o) => {
      try {
        o.stop();
      } catch {
        // ignore already stopped
      }
    });
    this.droneOscs = [];
    this.droneGain = null;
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
    gain.gain.linearRampToValueAtTime(volume, t0 + 0.014);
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
      this.islandChords[
        ((index % this.islandChords.length) + this.islandChords.length) %
          this.islandChords.length
      ];
    chord.forEach((f, i) => {
      this.tone(f, i * 0.07, 0.62, 0.032, "sine");
      this.tone(f * 2, i * 0.07 + 0.01, 0.34, 0.011, "triangle");
    });
    if (stampedFresh) {
      this.tone(140, 0.02, 0.11, 0.048, "triangle", 66);
    }
  }

  playBloom() {
    const note = this.bloomScale[this.bloomStep++ % this.bloomScale.length];
    this.tone(note, 0, 0.36, 0.034, "sine");
    this.tone(note * 1.5, 0.065, 0.42, 0.02, "triangle");
  }

  playTrainWhistle() {
    this.tone(740, 0, 0.22, 0.026, "triangle", 765);
    this.tone(932, 0.02, 0.2, 0.018, "sine", 955);
    this.tone(740, 0.27, 0.36, 0.028, "triangle", 720);
    this.tone(932, 0.29, 0.34, 0.02, "sine", 910);
  }

  playPip() {
    this.tone(680, 0, 0.12, 0.03, "sine", 980);
    this.tone(820, 0.11, 0.15, 0.028, "sine", 1180);
  }

  playMail() {
    this.tone(587.33, 0, 0.2, 0.026, "triangle");
    this.tone(880, 0.08, 0.32, 0.022, "sine");
  }

  playBalloon(takingOff: boolean) {
    if (takingOff) {
      this.tone(261.63, 0, 0.52, 0.028, "sine", 392);
      this.tone(392.0, 0.11, 0.52, 0.024, "triangle", 523.25);
      this.tone(523.25, 0.22, 0.62, 0.022, "sine");
    } else {
      this.tone(523.25, 0, 0.38, 0.024, "sine", 392);
      this.tone(392.0, 0.13, 0.48, 0.022, "triangle", 329.63);
    }
  }

  playBoost() {
    this.tone(180, 0, 0.32, 0.035, "triangle", 360);
    this.tone(523.25, 0.05, 0.36, 0.024, "sine", 783.99);
  }

  playContraption() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) =>
      this.tone(n, i * 0.055, 0.38, 0.026, i % 2 ? "triangle" : "sine"),
    );
  }

  playMeteor() {
    const shimmer = [1318.5, 1174.66, 987.77, 783.99, 659.25];
    shimmer.forEach((n, i) => this.tone(n, i * 0.05, 0.45, 0.018, "sine"));
  }

  playMood(mood: SkyMood) {
    const palettes: Record<SkyMood, number[]> = {
      day: [392.0, 493.88, 587.33, 783.99],
      sunset: [349.23, 440.0, 587.33, 698.46],
      evening: [659.25, 587.33, 493.88, 392.0],
      aurora: [523.25, 783.99, 987.77, 1318.5],
    };
    palettes[mood].forEach((n, i) =>
      this.tone(n, i * 0.08, 0.58, 0.024, "sine"),
    );
    if (this.ctx && this.droneOscs.length === 3) {
      const roots: Record<SkyMood, [number, number, number]> = {
        day: [196.0, 293.66, 392.0],
        sunset: [174.61, 261.63, 349.23],
        evening: [164.81, 246.94, 329.63],
        aurora: [196.0, 293.66, 440.0],
      };
      const t = this.ctx.currentTime;
      roots[mood].forEach((f, idx) =>
        this.droneOscs[idx]?.frequency.exponentialRampToValueAtTime(f, t + 0.8),
      );
    }
  }

  playPage() {
    this.tone(480, 0, 0.06, 0.012, "triangle", 620);
  }

  playCelebration() {
    const arp = [523.25, 659.25, 783.99, 987.77, 1046.5, 1318.5, 1567.98];
    arp.forEach((n, i) => {
      this.tone(n, i * 0.08, 0.9, 0.03, "sine");
      this.tone(n * 0.5, i * 0.08, 0.7, 0.016, "triangle");
    });
  }

  playHover() {
    this.tone(640, 0, 0.055, 0.009, "sine");
  }

  dispose() {
    this.stopAmbientPad();
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}
