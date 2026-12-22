/* Small synthesised sounds. They only ever answer something the visitor just did. */
let ac: AudioContext | null = null, out: GainNode, hiss: GainNode, band: BiquadFilterNode, noise: AudioBuffer;
const read = () => {
  try {
    return localStorage.getItem("quiet") !== "1";
  } catch {
    return true;
  }
};
export let on = read();

export function toggle() {
  on = !on;
  try {
    localStorage.setItem("quiet", on ? "0" : "1");
  } catch { /* private mode */ }
  if (on) wake();
  else void ac?.suspend(); // or the phone keeps its audio open for nothing
  return on;
}

/** Browsers only allow sound after a press, so this runs on the first one. */
export function wake() {
  if (!on) return;
  if (!ac) {
    ac = new AudioContext();
    out = new GainNode(ac, { gain: 0.42 });
    out.connect(ac.destination);
    noise = new AudioBuffer({ length: ac.sampleRate, sampleRate: ac.sampleRate });
    const d = noise.getChannelData(0);
    // Crackle on top of hiss: paper fibres let go one at a time.
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (Math.random() < 0.02 ? 1 : 0.28);
    const src = new AudioBufferSourceNode(ac, { buffer: noise, loop: true });
    hiss = new GainNode(ac, { gain: 0 });
    band = new BiquadFilterNode(ac, { type: "bandpass", frequency: 2400, Q: 0.55 });
    src.connect(band).connect(hiss).connect(out);
    src.start();
  }
  if (ac.state !== "running") void ac.resume();
}

export function rip(px: number) {
  if (!on || !ac) return;
  const t = ac.currentTime, v = Math.min(1, px / 46);
  band.frequency.setTargetAtTime(1500 + v * 3200 + Math.random() * 500, t, 0.012);
  hiss.gain.setTargetAtTime(0.16 + v * 0.75, t, 0.008);
  hiss.gain.setTargetAtTime(0, t + 0.03, 0.028);
}

function burst(freq: number, q: number, gain: number, len: number, type: BiquadFilterType = "bandpass") {
  if (!on || !ac) return;
  const t = ac.currentTime, s = new AudioBufferSourceNode(ac, { buffer: noise }), g = new GainNode(ac, { gain });
  g.gain.setTargetAtTime(0, t + 0.004, len);
  s.connect(new BiquadFilterNode(ac, { type, frequency: freq, Q: q })).connect(g).connect(out);
  s.start(t, Math.random() * 0.5, len * 7);
}
function ring(freqs: number[], gain: number, len: number) {
  if (!on || !ac) return;
  const t = ac.currentTime;
  freqs.forEach((f, i) => {
    const o = new OscillatorNode(ac!, { frequency: f }), g = new GainNode(ac!, { gain: gain / (i + 1.4) });
    g.gain.setTargetAtTime(0, t + 0.002, len / (1 + i * 0.45));
    o.connect(g).connect(out);
    o.start(t);
    o.stop(t + len * 7);
  });
}
export const snap = (v: number) => burst(3400, 0.5, 0.35 + v * 0.7, 0.03 + v * 0.03);
export const slap = () => (burst(420, 0.6, 1.5, 0.05, "lowpass"), burst(2600, 0.5, 0.4, 0.02));
export const clang = (n: number) => (ring([412, 1097, 1741, 2630, 3522].map((f) => f * (1 + (n % 5) * 0.045)), 0.3, 0.16), burst(5200, 0.8, 0.3, 0.012));
export const chip = () => (ring([3100, 4710, 6020], 0.12, 0.04), burst(6800, 0.8, 0.5, 0.02));
export const smash = () => {
  burst(5200, 0.4, 1.3, 0.12, "highpass");
  for (let i = 0; i < 9; i++) setTimeout(() => ring([2200 + Math.random() * 4200, 5000 + Math.random() * 3000], 0.1, 0.05), 40 + i * i * 9);
};
export const drip = () => ring([620 + Math.random() * 260], 0.2, 0.05);
