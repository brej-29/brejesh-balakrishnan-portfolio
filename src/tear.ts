/*
 * Paper you can rip.
 *
 * Sheets sit in layers over the wall. Grab one and a strip lifts and folds back over itself, so the
 * tear front travels half as far as the hand, the way real paper does. The hole is cut into the
 * sheet's canvas a few pixels at a time, the folded strip is drawn on one canvas above the page,
 * and when the strip comes free it becomes a loose piece that flutters off the bottom of the screen.
 * All positions are in page pixels, relative to the stage.
 */
import { print } from "./print";
import * as sound from "./sound";

type P = { x: number; y: number };
type Edge = P & { l: P; r: P; d: number };

export interface Sheet {
  el: HTMLElement;
  id: string;
  layer: 1 | 2;
  back: string;
  tint: string;
  gone: boolean;
  x: number;
  y: number;
  w: number;
  h: number;
  /** Set once the sheet has been touched. */
  kit?: { live: CanvasRenderingContext2D; shade: CanvasRenderingContext2D; print: HTMLCanvasElement; grid: Uint8Array; cols: number; left: number };
}
interface Hole { path: Path2D; box: [number, number, number, number] }
interface Strip {
  layer: 1 | 2;
  f: P;
  p: P;
  a: number;
  len: number;
  base: number;
  slack: number;
  going: boolean;
  edge: Edge[];
  bare: number;
  seed: number;
  sheets: Set<Sheet>;
  vel: P;
  ghost?: (s: Strip, dt: number) => boolean;
}
interface Piece {
  front: HTMLCanvasElement;
  back: string;
  tint: string;
  w: number;
  h: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vr: number;
  flip: number;
  vf: number;
  held?: Strip;
  wait: number;
}

const CELL = 10, STEP = 4;
export const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
export const sheets: Sheet[] = [];
export const tally = { strips: 0, longest: 0 };
/** Called while something solid is pulled, then once with done, or with "cancel" if the browser took over. */
type Drag = (dx: number, dy: number, done: boolean | "cancel") => void;
export const hooks = {
  /** A sheet has come off completely. */
  cleared: (_: Sheet) => {},
  ripped: (_length: number, _: Sheet) => {},
  landed: (_colour: string, _back: string) => {},
  /** Something other than paper was pressed. Return a drag handler to take the pointer. */
  solid: (_x: number, _y: number): Drag | null => null,
  /** Extra things to draw in the air. Return true while still moving. */
  air: (_c: CanvasRenderingContext2D, _dt: number): boolean => false,
};

let stage: HTMLElement, air: CanvasRenderingContext2D, scale = 1, vw = 0, vh = 0, running = false, last = 0;
const holes: Record<1 | 2, Hole[]> = { 1: [], 2: [] };
const strips = new Map<number, Strip>();
const pieces: Piece[] = [];
let ghosts = -1;

const rand = (a: number, b: number) => a + Math.random() * (b - a);
/** Smooth noise in -1..1, cheap and good enough for a paper edge. */
const wobble = (t: number, s: number) => Math.sin(t * 1.7 + s) * 0.5 + Math.sin(t * 3.9 + s * 2.3) * 0.3 + Math.sin(t * 7.7 + s * 5.1) * 0.2;

/* ---------- sheets ---------- */

function place(s: Sheet) {
  const r = s.el.getBoundingClientRect(), o = stage.getBoundingClientRect();
  s.x = r.left - o.left;
  s.y = r.top - o.top;
  s.w = r.width;
  s.h = r.height;
}
const layer = (k: 1 | 2) => sheets.filter((s) => s.layer === k && !s.gone);

/** Sheets nobody can see come off without a show: a phone can't hold canvases for all of them at once. */
const hidden = (s: Sheet) => {
  const top = s.y + stage.getBoundingClientRect().top;
  return calm || top > vh || top + s.h < 0;
};
const HALF_TORN = 8;

/** Swap the sheet's HTML for a picture of itself that can be cut. */
function ready(s: Sheet) {
  if (s.kit) return s.kit;
  // Each half-torn sheet keeps about 7 MB. Past a few, one that has scrolled away lets go.
  const kept = sheets.filter((q) => q.kit), old = kept.length >= HALF_TORN && kept.find(hidden);
  if (old) finish(old);
  const pic = print(s.el, s.w, s.h, scale), cols = Math.ceil(s.w / CELL), rows = Math.ceil(s.h / CELL);
  const make = (k: number, cls: string) => {
    const c = document.createElement("canvas");
    c.width = Math.ceil(s.w * k);
    c.height = Math.ceil(s.h * k);
    c.className = cls;
    const x = c.getContext("2d")!;
    return x;
  };
  const live = make(scale, "live"), shade = make(0.5, "shade");
  live.drawImage(pic, 0, 0);
  shade.fillRect(0, 0, 9999, 9999);
  live.scale(live.canvas.width / s.w, live.canvas.height / s.h);
  shade.scale(shade.canvas.width / s.w, shade.canvas.height / s.h);
  s.el.append(shade.canvas, live.canvas);
  s.el.classList.add("inked");
  return (s.kit = { live, shade, print: pic, grid: new Uint8Array(cols * rows).fill(1), cols, left: cols * rows });
}

const inside = (s: Sheet, x: number, y: number) => x >= s.x && y >= s.y && x < s.x + s.w && y < s.y + s.h;
function paper(s: Sheet, x: number, y: number) {
  if (s.gone || !inside(s, x, y)) return false;
  return !s.kit || s.kit.grid[Math.floor((y - s.y) / CELL) * s.kit.cols + Math.floor((x - s.x) / CELL)] === 1;
}
export const sheetAt = (k: 1 | 2, x: number, y: number) => sheets.find((s) => s.layer === k && paper(s, x, y));

/* ---------- ripping ---------- */

function strip(at: P, k: 1 | 2, a: number, base: number): Strip {
  layer(k).forEach(place);
  return { layer: k, f: { ...at }, p: { ...at }, a, len: 0, base, slack: 5, going: false, edge: [], bare: 0, seed: rand(0, 99), sheets: new Set(), vel: { x: 0, y: 0 } };
}

function cut(s: Strip, a: Edge, b: Edge) {
  const xs = [a.l.x, a.r.x, b.l.x, b.r.x], ys = [a.l.y, a.r.y, b.l.y, b.r.y];
  const x0 = Math.min(...xs) - 9, x1 = Math.max(...xs) + 9, y0 = Math.min(...ys) - 9, y1 = Math.max(...ys) + 9;
  for (const t of sheets) {
    if (t.layer !== s.layer || t.gone || x1 < t.x || x0 > t.x + t.w || y1 < t.y || y0 > t.y + t.h) continue;
    s.sheets.add(t);
    const { live, shade } = ready(t);
    // The paper's core shows as a ragged pale band along each side of the rip.
    live.globalCompositeOperation = "source-atop";
    live.fillStyle = t.layer === 2 ? "#e6e3dc" : "#fffdf6";
    for (const [p, q] of [[a.l, b.l], [a.r, b.r]] as const) {
      const cx = (a.x + b.x) / 2, cy = (a.y + b.y) / 2, ox = p.x - cx, oy = p.y - cy, m = Math.hypot(ox, oy) || 1;
      const g = 1.5 + Math.random() * 4.5, h = 1.5 + Math.random() * 4.5;
      live.beginPath();
      live.moveTo(p.x - t.x, p.y - t.y);
      live.lineTo(p.x - t.x + (ox / m) * g, p.y - t.y + (oy / m) * g);
      live.lineTo(q.x - t.x + (ox / m) * h, q.y - t.y + (oy / m) * h);
      live.lineTo(q.x - t.x, q.y - t.y);
      live.fill();
    }
    for (const c of [live, shade]) {
      c.globalCompositeOperation = "destination-out";
      c.fillStyle = "#000";
      c.lineWidth = c === shade ? 3 : 0.8; // covers the seams between steps
      c.beginPath();
      c.moveTo(a.l.x - t.x, a.l.y - t.y);
      c.lineTo(b.l.x - t.x, b.l.y - t.y);
      c.lineTo(b.r.x - t.x, b.r.y - t.y);
      c.lineTo(a.r.x - t.x, a.r.y - t.y);
      c.closePath();
      c.fill();
      c.stroke();
    }
  }
}

function advance(s: Strip, taper = 1) {
  const want = Math.atan2(s.p.y - s.f.y, s.p.x - s.f.x);
  let turn = want - s.a;
  turn = Math.atan2(Math.sin(turn), Math.cos(turn));
  if (taper === 1) s.a += Math.max(-0.09, Math.min(0.09, turn)) + wobble(s.len / 34, s.seed) * 0.02;
  s.f.x += Math.cos(s.a) * STEP;
  s.f.y += Math.sin(s.a) * STEP;
  s.len += STEP;
  const grow = Math.min(1, Math.sqrt(s.len / 85)) * s.base * taper, nx = -Math.sin(s.a), ny = Math.cos(s.a);
  const l = grow * (0.5 + 0.09 * wobble(s.len / 62, s.seed) + 0.03 * wobble(s.len / 13, s.seed)) + rand(-1.7, 1.7), r = grow * (0.5 + 0.09 * wobble(s.len / 71, s.seed + 9) + 0.03 * wobble(s.len / 11, s.seed)) + rand(-1.7, 1.7);
  const e: Edge = { ...s.f, d: s.len, l: { x: s.f.x - nx * l, y: s.f.y - ny * l }, r: { x: s.f.x + nx * r, y: s.f.y + ny * r } };
  const prev = s.edge.at(-1);
  if (prev) cut(s, prev, e);
  s.edge.push(e);
  s.bare = sheets.some((t) => t.layer === s.layer && (paper(t, s.f.x, s.f.y) || paper(t, e.l.x, e.l.y) || paper(t, e.r.x, e.r.y))) ? 0 : s.bare + 1;
}

/** Pull the tear front along behind the hand. Returns true when the strip has torn clean off. */
function pull(s: Strip) {
  const before = s.len;
  for (let i = 0; i < 90; i++) {
    const spare = Math.hypot(s.p.x - s.f.x, s.p.y - s.f.y) - s.len;
    if (!s.going && spare < s.slack) break;
    if (spare < 1) {
      s.going = false;
      s.slack = rand(2, 17); // Paper catches, then gives.
      break;
    }
    s.going = true;
    advance(s);
    if (s.bare > 3 && s.len > 24) return true;
  }
  if (s.len > before) sound.rip(s.len - before);
  return false;
}

function outline(edge: Edge[]) {
  const path = new Path2D(), box: Hole["box"] = [1e9, 1e9, -1e9, -1e9];
  const go = (p: P, i: number) => {
    if (i) path.lineTo(p.x, p.y);
    else path.moveTo(p.x, p.y);
    box[0] = Math.min(box[0], p.x);
    box[1] = Math.min(box[1], p.y);
    box[2] = Math.max(box[2], p.x);
    box[3] = Math.max(box[3], p.y);
  };
  [...edge.map((e) => e.l), ...edge.map((e) => e.r).reverse()].forEach(go);
  path.closePath();
  return { path, box };
}

/** Cut a loose piece out of the printed sheets, leaving out whatever was already torn away. */
function piece(hole: Hole, from: Iterable<Sheet>, k: 1 | 2, axis: number, mid: P, w: number, h: number): Piece {
  const c = document.createElement("canvas"), q = Math.min(scale, 1.5), list = [...from];
  c.width = Math.ceil(w * q);
  c.height = Math.ceil(h * q);
  const x = c.getContext("2d")!;
  x.scale(q, q);
  x.translate(w / 2, h / 2);
  x.rotate(-axis);
  x.translate(-mid.x, -mid.y);
  x.save();
  x.clip(hole.path);
  for (const s of list) if (s.kit) x.drawImage(s.kit.print, s.x, s.y, s.w, s.h);
  x.restore();
  x.globalCompositeOperation = "source-atop";
  x.strokeStyle = k === 2 ? "#e6e3dc" : "#fffdf6";
  x.lineWidth = 5;
  x.stroke(hole.path);
  x.globalCompositeOperation = "destination-out";
  for (const o of holes[k]) if (o.box[0] < hole.box[2] && o.box[2] > hole.box[0] && o.box[1] < hole.box[3] && o.box[3] > hole.box[1]) x.fill(o.path);
  const s = list[0];
  return { front: c, back: s?.back ?? "#fff", tint: s?.tint ?? "#fff", w, h, x: mid.x, y: mid.y, vx: 0, vy: 0, rot: axis, vr: 0, flip: 0, vf: 0, wait: 0 };
}

const probe = document.createElement("canvas").getContext("2d")!;
function punch(s: Sheet, hole: Hole) {
  const kit = ready(s), x0 = Math.max(0, Math.floor((hole.box[0] - s.x) / CELL)), x1 = Math.min(kit.cols - 1, Math.ceil((hole.box[2] - s.x) / CELL));
  const rows = kit.grid.length / kit.cols, y0 = Math.max(0, Math.floor((hole.box[1] - s.y) / CELL)), y1 = Math.min(rows - 1, Math.ceil((hole.box[3] - s.y) / CELL));
  for (let j = y0; j <= y1; j++)
    for (let i = x0; i <= x1; i++) {
      const n = j * kit.cols + i;
      if (kit.grid[n] && probe.isPointInPath(hole.path, s.x + (i + 0.5) * CELL, s.y + (j + 0.5) * CELL)) {
        kit.grid[n] = 0;
        kit.left--;
      }
    }
}

/** The strip is off. Turn it into a loose piece and see whether the rest of the sheet can hold on. */
function detach(s: Strip, held: boolean) {
  if (!held && s.bare < 4) for (let i = 1; i <= 9; i++) advance(s, 1 - i / 9);
  if (s.edge.length < 4) return null;
  const a = s.edge[0], b = s.edge.at(-1)!, axis = Math.atan2(b.y - a.y, b.x - a.x), len = Math.hypot(b.x - a.x, b.y - a.y);
  const hole = outline(s.edge), c = Math.cos(axis), n = Math.sin(axis);
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
  for (const e of s.edge)
    for (const p of [e.l, e.r]) {
      const u = (p.x - a.x) * c + (p.y - a.y) * n, v = -(p.x - a.x) * n + (p.y - a.y) * c;
      x0 = Math.min(x0, u), x1 = Math.max(x1, u), y0 = Math.min(y0, v), y1 = Math.max(y1, v);
    }
  const um = (x0 + x1) / 2, vm = (y0 + y1) / 2;
  const loose = piece(hole, s.sheets, s.layer, axis, { x: a.x + c * um - n * vm, y: a.y + n * um + c * vm }, x1 - x0 + 4, y1 - y0 + 4);
  // The fold is a mirror: the free strip starts out exactly where the folded one was drawn.
  const d = Math.atan2(s.p.y - s.f.y, s.p.x - s.f.x);
  loose.x = (s.f.x + s.p.x) / 2;
  loose.y = (s.f.y + s.p.y) / 2;
  loose.rot = d;
  loose.flip = Math.PI;
  loose.vx = Math.max(-900, Math.min(900, s.vel.x * 0.6));
  loose.vy = Math.max(-900, Math.min(500, s.vel.y * 0.6));
  loose.vr = rand(-1.6, 1.6);
  loose.vf = rand(3, 6) * (Math.random() < 0.5 ? -1 : 1);
  if (held) loose.held = s;
  pieces.push(loose);
  holes[s.layer].push(hole);
  tally.strips++;
  tally.longest = Math.max(tally.longest, len);
  sound.snap(Math.min(1, len / 300));
  if (len > 60) navigator.vibrate?.(12);
  for (const t of s.sheets) {
    if (t.gone) continue; // fell while this strip was still in the hand
    punch(t, hole);
    if (t.kit!.left < t.kit!.grid.length * 0.46) setTimeout(() => drop(t), calm ? 0 : 160);
  }
  const first = [...s.sheets][0];
  if (first) hooks.ripped(len, first);
  return loose;
}

/** Whatever is left of a sheet gives up and falls. */
export function drop(s: Sheet) {
  if (s.gone) return;
  place(s);
  if (hidden(s)) {
    for (let i = 0; i < 3; i++) hooks.landed(s.tint, s.back);
    return finish(s);
  }
  ready(s);
  const n = Math.max(2, Math.round(s.w / 190)), xs = Array.from({ length: n + 1 }, (_, i) => (i === 0 ? -2 : i === n ? s.w + 2 : (s.w * i) / n + rand(-24, 24)));
  const lines = xs.map((x, i) => Array.from({ length: 13 }, (_, j) => ({ x: s.x + x + (i % n ? wobble(j * 0.9, i * 7) * 16 + rand(-3, 3) : 0), y: s.y + (s.h * j) / 12 })));
  for (let i = 0; i < n; i++) {
    const edge = lines[i].map((l, j) => ({ ...l, d: 0, l, r: lines[i + 1][j] })), hole = outline(edge), [x0, y0, x1, y1] = hole.box;
    const p = piece(hole, [s], s.layer, 0, { x: (x0 + x1) / 2, y: (y0 + y1) / 2 }, x1 - x0, y1 - y0);
    p.wait = i * 0.05 + rand(0, 0.07);
    p.vx = rand(-60, 60);
    p.vr = rand(-1, 1);
    p.vf = rand(-2.6, 2.6);
    pieces.push(p);
  }
  sound.snap(0.8);
  finish(s);
  wake();
}
function finish(s: Sheet) {
  s.gone = true;
  s.el.classList.add("gone");
  if (s.kit) {
    s.kit.live.canvas.remove();
    s.kit.shade.canvas.remove();
    s.kit.live.canvas.width = s.kit.shade.canvas.width = s.kit.print.width = 0; // Safari holds the memory otherwise
    s.kit = undefined;
  }
  hooks.cleared(s);
}

const girth = () => Math.max(100, Math.min(186, stage.clientWidth * 0.27)) * rand(0.86, 1.14);

/** A strip pulled by nobody: for taps, the keyboard and links straight to a project. */
export function rip(s: Sheet, at?: P, then?: () => void) {
  if (s.gone) return;
  place(s);
  if (hidden(s)) {
    tally.strips++;
    hooks.ripped(0, s);
    return drop(s);
  }
  const right = !at || at.x < s.x + s.w / 2, from = at ?? { x: s.x + 6, y: s.y + s.h * rand(0.35, 0.6) };
  const a = (right ? 0 : Math.PI) + rand(-0.22, 0.22), t = strip(from, s.layer, a, girth());
  const reach = Math.min(at ? 330 : 900, (right ? s.x + s.w - from.x : from.x - s.x) + 30) * 2, time = 0.3 + reach / 1900;
  let k = 0;
  t.ghost = (g, dt) => {
    k = Math.min(1, k + dt / time);
    const e = k * k * (3 - 2 * k) * reach;
    g.p = { x: from.x + Math.cos(a) * e, y: from.y + Math.sin(a) * e - Math.sin(k * Math.PI) * 26 };
    g.vel = { x: Math.cos(a) * 420, y: -130 };
    return k < 1;
  };
  strips.set(ghosts--, t);
  if (then) setTimeout(then, time * 1000 + 60);
  wake();
}

/** Take a whole sheet off. */
export const strike = (s: Sheet) => rip(s, undefined, () => drop(s));

/* ---------- the hand ---------- */

function hands() {
  const at = (e: PointerEvent | MouseEvent): P => {
    const o = stage.getBoundingClientRect();
    return { x: e.clientX - o.left, y: e.clientY - o.top };
  };
  const top = (p: P) => {
    sheets.forEach((s) => !s.gone && place(s));
    return sheetAt(2, p.x, p.y) ?? sheetAt(1, p.x, p.y);
  };
  type Hold = { from: P; sheet?: Sheet; strip?: Strip; solid?: Drag; t: number };
  const holds = new Map<number, Hold>();
  let hush = false;

  stage.addEventListener("pointerdown", (e) => {
    hush = false; // a drag by touch sends no click, so it may still be set from last time
    if (e.button || (e.target as Element).closest("input, .keep")) return;
    sound.wake();
    const p = at(e), cv = (sheets.forEach((s) => !s.gone && place(s)), sheetAt(2, p.x, p.y));
    const solid = cv ? null : hooks.solid(p.x, p.y);
    const sheet = cv ?? (solid ? undefined : sheetAt(1, p.x, p.y));
    if (sheet || solid) holds.set(e.pointerId, { from: p, sheet, solid: solid ?? undefined, t: e.timeStamp });
  });
  addEventListener("pointermove", (e) => {
    const h = holds.get(e.pointerId);
    if (!h) return;
    const p = at(e);
    if (h.solid) return h.solid(p.x - h.from.x, p.y - h.from.y, false);
    if (!h.strip) {
      const d = Math.hypot(p.x - h.from.x, p.y - h.from.y);
      if (!h.sheet || d < 7) return;
      // A finger moving up or down is scrolling. The browser takes it from here and cancels the press.
      if (e.pointerType === "touch" && (d < 12 || Math.abs(p.y - h.from.y) > Math.abs(p.x - h.from.x) * 1.4)) return;
      hush = true;
      if (calm) {
        holds.delete(e.pointerId);
        return rip(h.sheet);
      }
      h.strip = strip(h.from, h.sheet.layer, Math.atan2(p.y - h.from.y, p.x - h.from.x), girth());
      strips.set(e.pointerId, h.strip);
      document.documentElement.classList.add("pulling");
    }
    const s = h.strip, dt = Math.max(4, e.timeStamp - h.t) / 1000;
    s.vel = { x: s.vel.x * 0.6 + ((p.x - s.p.x) / dt) * 0.4, y: s.vel.y * 0.6 + ((p.y - s.p.y) / dt) * 0.4 };
    s.p = p;
    h.t = e.timeStamp;
    wake();
  });
  const up = (e: PointerEvent) => {
    sound.wake(); // a finger only counts as permission for sound when it lifts
    const h = holds.get(e.pointerId);
    if (!h) return;
    holds.delete(e.pointerId);
    document.documentElement.classList.toggle("pulling", [...holds.values()].some((q) => q.strip));
    const lost = e.type === "pointercancel";
    if (h.solid) return h.solid(0, 0, lost ? "cancel" : true);
    if (h.strip && lost && h.strip.len < 24) strips.delete(e.pointerId);
    else if (h.strip) {
      const s = h.strip, loose = pieces.find((q) => q.held === s);
      strips.delete(e.pointerId);
      if (e.timeStamp - h.t > 90) s.vel = { x: 0, y: 0 };
      if (loose) {
        loose.held = undefined;
        loose.vx = s.vel.x * 0.6;
        loose.vy = Math.min(500, s.vel.y * 0.6);
      } else detach(s, false);
      wake();
    } else if (!lost && h.sheet) {
      // A press without a drag: use whatever can be seen there, otherwise pick at the paper.
      const use = document.elementsFromPoint(e.clientX, e.clientY).find((q) => q.closest("a, button"))?.closest<HTMLElement>("a, button");
      const mine = use && h.sheet.el.contains(use);
      if (!mine) rip(h.sheet, h.from);
    }
  };
  addEventListener("pointerup", up);
  addEventListener("pointercancel", up);

  // Clicks land on the topmost box, which may be a hole. Pass those through to what is showing.
  stage.addEventListener("click", (e) => {
    if (!e.detail) return; // keyboard
    const hit = (e.target as Element).closest<HTMLElement>("a, button"), p = at(e), s = top(p);
    if (hush) return void (hush = false, e.preventDefault(), e.stopPropagation());
    const owner = hit && sheets.find((q) => q.el.contains(hit));
    if (owner && owner !== s) return e.preventDefault(), e.stopPropagation();
    if (!hit) {
      const under = document.elementsFromPoint(e.clientX, e.clientY).map((q) => q.closest<HTMLElement>("a, button")).find((q) => q && (!s || s.el.contains(q)));
      if (under && s && sheets.some((q) => !q.gone && q.layer > s.layer && inside(q, p.x, p.y))) under.click();
    }
  }, true);
  stage.addEventListener("dragstart", (e) => e.preventDefault());
}

/* ---------- drawing ---------- */

function flap(s: Strip, oy: number, ox: number) {
  const n = s.edge.length;
  if (n < 2) return;
  const c = air, dx = s.p.x - s.f.x, dy = s.p.y - s.f.y, d = Math.hypot(dx, dy) || 1, ux = dx / d, uy = dy / d, k = d / s.len;
  const half = (e: Edge, p: P) => Math.hypot(p.x - e.x, p.y - e.y);
  const line = new Path2D();
  for (let pass = 0; pass < 2; pass++)
    for (let j = 0; j < n; j++) {
      const i = pass ? j : n - 1 - j, e = s.edge[i], u = (s.len - e.d) * k, side = pass ? half(e, e.r) : -half(e, e.l);
      const bow = Math.sin((u / d) * Math.PI) * Math.min(12, d * 0.05) * Math.sign(Math.sin(s.seed));
      const x = s.f.x + ux * u - uy * (side + bow), y = s.f.y + uy * u + ux * (side + bow);
      if (pass || j) line.lineTo(x, y);
      else line.moveTo(x, y);
    }
  line.closePath();
  const back = [...s.sheets][0]?.back ?? "#fff";
  c.save();
  c.translate(ox + 5, oy + 12);
  c.fillStyle = "rgba(20,12,24,.2)";
  c.fill(line);
  c.translate(-5, -12);
  c.fillStyle = back;
  c.fill(line);
  // Light rolls over the fold.
  const g = c.createLinearGradient(s.f.x, s.f.y, s.p.x, s.p.y), f = (px: number) => Math.min(0.96, px / d);
  g.addColorStop(0, "rgba(30,20,40,.42)");
  g.addColorStop(f(7), "rgba(30,20,40,.12)");
  g.addColorStop(f(15), "rgba(255,255,255,.75)");
  g.addColorStop(f(34), "rgba(40,30,50,.02)");
  g.addColorStop(f(90), "rgba(40,30,50,.08)");
  g.addColorStop(1, "rgba(40,30,50,.16)");
  c.fillStyle = g;
  c.fill(line);
  c.restore();
}

function loose(p: Piece, dt: number, ox: number, oy: number) {
  if (p.wait > 0) p.wait -= dt;
  else if (p.held) {
    const s = p.held, reach = p.w / 2, tx = p.x + Math.cos(p.rot) * reach, ty = p.y + Math.sin(p.rot) * reach;
    // Hangs from the fingers and swings.
    let off = -Math.PI / 2 - p.rot;
    off = Math.atan2(Math.sin(off), Math.cos(off));
    p.vr += (off * 26 - p.vr * 3.2 + (s.p.x - tx) * 0.1) * dt;
    p.rot += p.vr * dt;
    p.flip += (Math.PI + Math.sin(performance.now() / 300) * 0.35 - p.flip) * Math.min(1, dt * 6);
    p.x += s.p.x - tx;
    p.y += s.p.y - ty;
  } else {
    const face = Math.abs(Math.cos(p.flip));
    p.vy += (1500 - p.vy * (1.4 + face * 2.6)) * dt;
    p.vx += (Math.sin(p.flip * 2) * 260 - p.vx * 1.5) * dt;
    p.vf += Math.sin(p.flip * 2 + p.rot) * 3 * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.rot += p.vr * dt;
    p.flip += p.vf * dt;
  }
  const c = air, k = Math.cos(p.flip), sx = Math.abs(k) < 0.05 ? 0.05 * Math.sign(k || 1) : k;
  c.save();
  c.translate(p.x + ox, p.y + oy);
  c.rotate(p.rot);
  c.scale(sx, 1);
  if (k < 0) c.drawImage(blank(p), -p.w / 2, -p.h / 2, p.w, p.h);
  else c.drawImage(p.front, -p.w / 2, -p.h / 2, p.w, p.h);
  c.restore();
}
const backs = new WeakMap<Piece, HTMLCanvasElement>();
function blank(p: Piece) {
  let b = backs.get(p);
  if (!b) {
    b = document.createElement("canvas");
    b.width = p.front.width;
    b.height = p.front.height;
    const c = b.getContext("2d")!;
    c.drawImage(p.front, 0, 0);
    c.globalCompositeOperation = "source-in";
    c.fillStyle = p.back;
    c.fillRect(0, 0, b.width, b.height);
    c.globalCompositeOperation = "source-atop";
    const g = c.createLinearGradient(0, 0, b.width, 0);
    g.addColorStop(0, "rgba(40,30,50,.13)");
    g.addColorStop(0.5, "rgba(40,30,50,0)");
    g.addColorStop(1, "rgba(40,30,50,.18)");
    c.fillStyle = g;
    c.fillRect(0, 0, b.width, b.height);
    backs.set(p, b);
  }
  return b;
}

function frame(now: number) {
  try {
    draw(now);
  } catch (e) {
    // Most likely a phone out of canvas memory. Let go of everything so the next press starts clean.
    strips.clear();
    pieces.length = 0;
    running = false;
    throw e;
  }
}
function draw(now: number) {
  const dt = Math.min(0.04, (now - last) / 1000 || 0.016);
  last = now;
  const o = stage.getBoundingClientRect();
  air.setTransform(scale, 0, 0, scale, 0, 0);
  air.clearRect(0, 0, vw, vh);
  for (const [id, s] of strips) {
    const more = s.ghost?.(s, dt) ?? true;
    if (pieces.some((q) => q.held === s)) continue;
    const off = pull(s);
    if (off || !more) {
      detach(s, off && !s.ghost);
      if (s.ghost) strips.delete(id);
    } else flap(s, o.top, o.left);
  }
  for (let i = pieces.length - 1; i >= 0; i--) {
    const p = pieces[i];
    loose(p, dt, o.left, o.top);
    const y = p.y + o.top, size = Math.max(p.w, p.h);
    if (y - size > vh || (!p.held && y + size < -vh)) {
      pieces.splice(i, 1);
      p.front.width = 0;
      const b = backs.get(p);
      if (b) b.width = 0;
      hooks.landed(p.tint, p.back);
    }
  }
  const busy = hooks.air(air, dt);
  if (strips.size || pieces.length || busy) requestAnimationFrame(frame);
  else {
    air.clearRect(0, 0, vw, vh);
    running = false;
  }
}
export function wake() {
  if (running) return;
  running = true;
  last = performance.now();
  requestAnimationFrame(frame);
}

export function start(root: HTMLElement, sky: HTMLCanvasElement) {
  stage = root;
  air = sky.getContext("2d")!;
  let wide = document.documentElement.clientWidth; // unlike innerWidth, pinch zoom leaves it alone
  const fit = () => {
    scale = Math.min(devicePixelRatio || 1, 2);
    vw = document.documentElement.clientWidth;
    vh = innerHeight;
    sky.width = vw * scale;
    sky.height = vh * scale;
    sky.style.width = `${vw}px`;
    sky.style.height = `${vh}px`;
    // ponytail: a half-torn sheet can't reflow, so turning the phone lets it fall.
    if (wide !== vw) sheets.filter((s) => s.kit && !s.gone).forEach(finish);
    wide = vw;
  };
  fit();
  addEventListener("resize", fit);
  hands();
}
