import { bills } from "./bills";
import { grain } from "./print";
import * as sound from "./sound";
import { calm, drop, hooks, sheets, start, strike, tally, wake, type Sheet } from "./tear";

const $ = <T extends HTMLElement>(q: string) => document.querySelector<T>(q)!;
const all = <T extends HTMLElement>(q: string) => [...document.querySelectorAll<T>(q)];
const billOf = (id: string) => bills.find((b) => b.id === id)!;
const rand = (a: number, b: number) => a + Math.random() * (b - a);
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/* ---------- the notice, which has opinions ---------- */

const say = $("#say"), said = new Set<string>();
let quietUntil = 0;
function tell(line: string, hold = 2600) {
  if (say.textContent === line) return;
  say.textContent = line;
  quietUntil = performance.now() + hold;
  if (!calm) say.animate([{ transform: "rotate(-1.6deg) scale(1.035)" }, { transform: "none" }], { duration: 260, easing: "cubic-bezier(.2,.8,.2,1)" });
}
const once = (key: string, line: string, hold?: number) => !said.has(key) && (said.add(key), tell(line, hold), true);

const opened = new Set<string>(), confessed = new Set<string>(), tested = new Set<string>();
const steps: [number, string][] = [
  [1, "YOU TOUCHED IT."],
  [2, "PLEASE STOP."],
  [4, "THAT WAS THE GOOD PAPER."],
  [7, "FINE. IT WAS BORING ANYWAY."],
  [12, "YOU'RE GOOD AT THIS."],
  [20, "THE POSTERS COME OFF TOO, YOU KNOW."],
  [34, "I'M PUTTING THIS ON YOUR CV."],
  [55, "SOMEBODY HAS TO SWEEP THIS UP."],
];

/* ---------- paper ---------- */

const stage = $("#wall");
const cellOf = (id: string) => document.getElementById(id)!;
const part = (id: string, layer: 1 | 2) => sheets.find((s) => s.id === id && s.layer === layer)!;

function setUp() {
  for (const cell of all(".cell")) {
    const cv = cell.querySelector<HTMLElement>("[data-cv]")!, bill = cell.querySelector<HTMLElement>("[data-bill]")!, bg = bill.style.getPropertyValue("--bg");
    const common = { id: cell.id, gone: false, x: 0, y: 0, w: 0, h: 0 };
    sheets.push({ ...common, el: cv, layer: 2, back: "#f3f1ea", tint: "#fdfdfb" }, { ...common, el: bill, layer: 1, back: "#f6eedd", tint: bg });
    bill.inert = true;
    cell.querySelector(".paint")!.setAttribute("aria-hidden", "true");
    for (const b of cell.querySelectorAll<HTMLButtonElement>(".pull"))
      b.onclick = () => {
        const s = part(cell.id, b.dataset.pull === "cv" ? 2 : 1);
        b.disabled = true;
        byKey = true;
        sound.wake();
        strike(s);
      };
  }
  start(stage, $("#air") as HTMLCanvasElement);
}
let byKey = false;

hooks.ripped = () => {
  const s = steps.find(([n]) => n === tally.strips);
  if (s) tell(s[1]);
  for (const cv of all(".cv.inked")) cv.closest(".cell")!.querySelector<HTMLElement>("[data-bill]")!.inert = false; // buttons showing through a hole work
  mess();
};
hooks.cleared = (s: Sheet) => {
  const cell = cellOf(s.id);
  if (s.layer === 2) {
    opened.add(s.id);
    const bill = cell.querySelector<HTMLElement>("[data-bill]")!;
    bill.inert = false;
    if (byKey) bill.querySelector<HTMLElement>(".shout")!.focus({ preventScroll: true });
    if (billOf(s.id).toy) import("./toys").catch(() => {}); // ready before it is asked for
    const plate = cell.querySelector<HTMLElement>(".plate");
    if (plate) {
      plate.tabIndex = 0;
      plate.setAttribute("role", "button");
      plate.onkeydown = (e) => {
        if (e.repeat || (e.key !== "Enter" && e.key !== " ")) return;
        e.preventDefault();
        sound.wake();
        strain(plate)(0, 0, true);
      };
    }
    if (plate) once("plate", "THE METAL BITS DON'T COME OFF. TRY ONE.", 5000);
    if (opened.size === bills.length) tell("THAT'S ALL OF IT. THERE'S A BROOM DOWNSTAIRS.", 9000);
  } else {
    confessed.add(s.id);
    const p = cell.querySelector<HTMLElement>(".paint")!;
    p.removeAttribute("aria-hidden");
    if (byKey) (p.tabIndex = -1), p.focus({ preventScroll: true });
    if (!once("wall", "NOBODY WAS MEANT TO READ THE WALL.", 4000) && performance.now() > quietUntil) tell(`${confessed.size} OF ${bills.length} CONFESSIONS FOUND.`);
  }
  byKey = false;
  mess();
};

/* ---------- metal ---------- */

const grumbles = ["BOLTED ON. IT'S MEASURED.", "STILL THERE.", "YOU CAN'T TEAR A MEASUREMENT.", "THE BOLTS ARE REAL. SORT OF.", "GO ON, ONE MORE."];
let hits = 0;
function strain(plate: HTMLElement) {
  const loose = plate.classList.contains("loose"), id = plate.closest(".cell")!.id;
  let far = 0;
  return (dx: number, dy: number, done: boolean | "cancel") => {
    const d = Math.hypot(dx, dy) || 1, give = Math.min(loose ? 16 : 6, Math.sqrt(d) * 0.6);
    far = Math.max(far, d);
    if (!done) {
      plate.style.transform = `translate(${(dx / d) * give}px, ${(dy / d) * give}px) rotate(${loose ? (dx / d) * 7 : (dx / d) * 0.8}deg)`;
      return;
    }
    const from = plate.style.transform || "translate(0, 2px)";
    plate.style.transform = "";
    if (done === "cancel") return;
    const amp = loose ? 9 : 1.6, frames: Keyframe[] = [{ transform: from }];
    for (let i = 1; i < 9; i++) frames.push({ transform: `rotate(${amp * Math.cos(i * Math.PI) * Math.exp(-i * 0.42)}deg)` });
    frames.push({ transform: "none" });
    if (!calm) plate.animate(frames, { duration: loose ? 1500 : 520, easing: "ease-out" });
    sound.clang(+plate.style.getPropertyValue("--tone"));
    navigator.vibrate?.([18, 30, 10]);
    tested.add(id);
    tell(loose ? "ONE BOLT'S MISSING. THAT'S WHY IT NEEDS BACKUP." : grumbles[hits++ % grumbles.length]);
    mess();
  };
}
hooks.solid = (x, y) => {
  const o = stage.getBoundingClientRect();
  const plate = all(".plate").find((p) => {
    const r = p.getBoundingClientRect();
    return x + o.left >= r.left && x + o.left <= r.right && y + o.top >= r.top && y + o.top <= r.bottom;
  });
  return plate ? strain(plate) : null;
};

/* ---------- glass ---------- */

const glass = $<HTMLButtonElement>("#glass");
interface Shard { pts: number[][]; x: number; y: number; vx: number; vy: number; r: number; vr: number; a: number }
const shards: Shard[] = [];
let blows = 0;
function hitGlass(e: MouseEvent) {
  const r = glass.getBoundingClientRect(), key = !e.detail, x = key ? r.width * 0.5 : e.clientX - r.left, y = key ? r.height * 0.45 : e.clientY - r.top;
  sound.wake();
  blows++;
  if (blows < 3) {
    let d = "";
    for (let i = 0, n = 9; i < n; i++) {
      let a = (i / n) * 6.28 + rand(-0.3, 0.3), px = x, py = y;
      d += `M${x} ${y}`;
      for (let k = 0; k < 3 + blows * 2; k++) d += `L${(px += Math.cos((a += rand(-0.35, 0.35))) * rand(14, 44))} ${(py += Math.sin(a) * rand(14, 44))}`;
    }
    glass.insertAdjacentHTML("beforeend", `<svg width="100%" height="100%" aria-hidden="true"><path d="${d}" fill="none" stroke="#fff" stroke-width="1.6"/><path d="${d}" transform="translate(1.4 1.4)" fill="none" stroke="#12343a" stroke-opacity=".45"/></svg>`);
    sound.chip();
    if (!calm) glass.animate([{ transform: "translate(2px,-1px)" }, { transform: "translate(-2px,1px)" }, { transform: "none" }], { duration: 110 });
    tell(blows === 1 ? "HARDER." : "ONE MORE.");
    return;
  }
  sound.smash();
  navigator.vibrate?.([30, 20, 40]);
  tell("THAT'S THE RIGHT WAY TO REACH ME.", 6000);
  if (!calm) {
    const cols = Math.ceil(r.width / 74), rows = Math.ceil(r.height / 64), at = Array.from({ length: (cols + 1) * (rows + 1) }, (_, i) => {
      const c = i % (cols + 1), q = Math.floor(i / (cols + 1));
      return [(c / cols) * r.width + (c % cols ? rand(-24, 24) : 0), (q / rows) * r.height + (q % rows ? rand(-20, 20) : 0)];
    });
    for (let q = 0; q < rows; q++)
      for (let c = 0; c < cols; c++) {
        const i = q * (cols + 1) + c, quad = [at[i], at[i + 1], at[i + cols + 2], at[i + cols + 1]];
        for (const t of Math.random() < 0.5 ? [[0, 1, 2], [0, 2, 3]] : [[0, 1, 3], [1, 2, 3]]) {
          const pts = t.map((k) => quad[k]), mx = (pts[0][0] + pts[1][0] + pts[2][0]) / 3, my = (pts[0][1] + pts[1][1] + pts[2][1]) / 3, d = Math.hypot(mx - x, my - y) + 40;
          shards.push({ pts: pts.map((p) => [p[0] - mx, p[1] - my]), x: r.left + mx, y: r.top + my, vx: ((mx - x) / d) * 260 + rand(-30, 30), vy: ((my - y) / d) * 200 - rand(20, 160), r: 0, vr: rand(-6, 6), a: rand(0.35, 0.8) });
        }
      }
    wake();
  }
  const held = document.activeElement === glass;
  glass.remove();
  $("#contact .inner").inert = false;
  if (held) $("#contact .mail a").focus();
}
hooks.air = (c, dt) => {
  for (let i = shards.length - 1; i >= 0; i--) {
    const s = shards[i];
    s.vy += 1900 * dt;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.r += s.vr * dt;
    c.save();
    c.translate(s.x, s.y);
    c.rotate(s.r);
    c.beginPath();
    s.pts.forEach((p, k) => (k ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])));
    c.closePath();
    c.fillStyle = `rgba(214,240,240,${s.a * (0.45 + 0.4 * Math.abs(Math.cos(s.r * 1.3)))})`;
    c.fill();
    c.strokeStyle = "rgba(255,255,255,.9)";
    c.stroke();
    c.restore();
    if (s.y > innerHeight + 60) shards.splice(i, 1);
  }
  return shards.length > 0;
};

/* ---------- games, pasted over the screen ---------- */

const pasted = $<HTMLDialogElement>("#pasted"), box = pasted.querySelector<HTMLElement>(".box")!;
function openToy(b: HTMLElement) {
  const bill = b.closest<HTMLElement>("[data-bill]")!;
  pasted.style.cssText = bill.style.cssText;
  pasted.setAttribute("aria-label", b.textContent!);
  box.textContent = "";
  import("./toys").then((t) => {
    t.mount(b.dataset.toy as never, box);
    const h = box.querySelector("h2")!;
    h.tabIndex = -1;
    if (pasted.open) h.focus(); // not the close button, or Enter would shut it again
  }, () => (box.textContent = "The game didn't load. Check your connection and try again."));
  pasted.showModal();
  sound.slap();
  if (!calm) pasted.animate([{ transform: "scale(1.16) rotate(2.4deg)", opacity: 0 }, { transform: "scale(.99) rotate(-.4deg)", opacity: 1, offset: 0.7 }, { transform: "none" }], { duration: 240, easing: "cubic-bezier(.2,.9,.3,1)" });
}
async function shut() {
  if (!pasted.open || pasted.dataset.going) return;
  sound.snap(1);
  if (!calm) {
    pasted.dataset.going = "1";
    await pasted.animate([{ transform: "none" }, { transform: "translate(3vw, 6vh) rotate(5deg)", offset: 0.25, easing: "ease-in" }, { transform: "translate(8vw, 120vh) rotate(24deg)" }], { duration: 520, easing: "ease-out" }).finished.catch(() => {});
    delete pasted.dataset.going;
  }
  pasted.close();
}
pasted.querySelector<HTMLElement>(".shut")!.onclick = () => void shut();
pasted.addEventListener("cancel", (e) => (e.preventDefault(), void shut()));
pasted.addEventListener("click", (e) => e.target === pasted && void shut());

/* ---------- the pavement ---------- */

const pile = $("#pile") as HTMLCanvasElement, heap = pile.getContext("2d")!;
let landed = 0;
function sizePile() {
  const r = $("#street").getBoundingClientRect(), k = Math.min(devicePixelRatio || 1, 2);
  if (Math.round(r.width * k) === pile.width) return;
  pile.width = Math.round(r.width * k);
  pile.height = Math.round(pile.clientHeight * k);
  heap.setTransform(k, 0, 0, k, 0, 0);
  for (let i = 0; i < Math.min(landed, 70); i++) scrap("#fdfdfb", "#e9e6dd");
}
function scrap(tint: string, back: string) {
  const w = pile.clientWidth, h = pile.clientHeight, spread = Math.min(w * 0.46, 420), t = (Math.random() + Math.random() + Math.random()) / 1.5 - 1;
  const lift = Math.min(h * 0.62, landed * 1.5) * (1 - t * t) * Math.random();
  heap.save();
  heap.translate(w / 2 + t * spread, h - 26 - lift + rand(-8, 8));
  heap.rotate(rand(-0.7, 0.7));
  const a = rand(24, 62), b = rand(12, 26), pts = Array.from({ length: 11 }, (_, i) => [Math.cos((i / 11) * 6.28) * a * rand(0.72, 1.05), Math.sin((i / 11) * 6.28) * b * rand(0.7, 1.1)]);
  const shape = new Path2D(`M${pts.map((p) => p.join(" ")).join("L")}Z`);
  heap.translate(2, 5);
  heap.fillStyle = "rgba(16,26,32,.28)";
  heap.fill(shape);
  heap.translate(-2, -5);
  heap.fillStyle = Math.random() < 0.35 ? back : tint;
  heap.fill(shape);
  heap.clip(shape);
  heap.fillStyle = "rgba(30,20,40,.13)";
  heap.beginPath();
  heap.moveTo(-a, 2);
  heap.lineTo(a, rand(-8, 8));
  heap.lineTo(a, b * 2);
  heap.lineTo(-a, b * 2);
  heap.fill();
  heap.restore();
}
hooks.landed = (tint, back) => {
  landed++;
  if (landed < 160) scrap(tint, back);
};
const broom = $<HTMLButtonElement>("#broom");
function mess() {
  const n = tally.strips;
  $("#mess").textContent = n ? `${plural(n, "rip")} so far. ${plural(opened.size, "sheet")} of ${bills.length} down.` : "Nothing to sweep yet. Suspiciously tidy.";
  broom.textContent = opened.size ? "Sweep up the mess" : "Pull the whole lot down";
}

const dog = $("#dog"), pot = $("#pot");
let naps = 0;
function stir(ms = 2600) {
  dog.classList.add("up");
  clearTimeout(naps);
  naps = window.setTimeout(() => dog.classList.remove("up"), ms);
}
dog.onclick = () => {
  stir();
  dog.setAttribute("aria-label", "A street dog, wagging");
  tell(pot.classList.contains("full") ? "GOOD DOG." : "HE'S THIRSTY, I THINK.");
};
pot.onclick = () => {
  sound.wake();
  for (let i = 0; i < 5; i++) setTimeout(sound.drip, i * 120);
  pot.classList.add("full");
  pot.setAttribute("aria-label", "A full water pot");
  stir(5200);
  dog.classList.add("drinks");
  setTimeout(() => dog.classList.remove("drinks"), 4600);
  tell("THAT'S ONE. IN COLLEGE HE PUT OUT OVER 200.", 5200);
};

/* ---------- the honest CV ---------- */

const palette = ["#ff86b8", "#ffd935", "#8bdc6a", "#ff9a45", "#7ed0f2", "#fdfdfb"];
/** A ragged strip outline, in percentages so it survives any width. */
const ragged = () => {
  const n = 14, top = Array.from({ length: n + 1 }, (_, i) => `${((i / n) * 100).toFixed(1)}% ${rand(0, 5).toFixed(1)}px`);
  const low = Array.from({ length: n + 1 }, (_, i) => `${(100 - (i / n) * 100).toFixed(1)}% calc(100% - ${rand(0, 5).toFixed(1)}px)`);
  return `polygon(${[...top, ...low].join(",")})`;
};
function slip(text: string | Node, cls = "") {
  const s = document.createElement("span");
  s.className = `slip ${cls}`;
  s.style.cssText = `background:${palette[Math.floor(Math.random() * palette.length)]};clip-path:${ragged()};rotate:${rand(-0.9, 0.9).toFixed(2)}deg`;
  s.append(text);
  return s;
}
function items(title: string, rows: { id: string; text: string }[]) {
  const h = document.createElement("h3"), u = document.createElement("ul");
  h.append(slip(title, "head"));
  for (const r of rows) {
    const li = document.createElement("li"), a = document.createElement("b");
    a.textContent = billOf(r.id).name;
    const s = slip(a);
    s.append(` ${r.text}`);
    li.append(s);
    u.append(li);
  }
  return rows.length ? [h, u] : [];
}

/** Shrinks each half of the name until its strips fit across. */
function fitName() {
  for (const w of all("#honest .word")) {
    w.style.fontSize = "";
    const wide = [...w.children].reduce((n, s) => n + (s as HTMLElement).offsetWidth, 0);
    w.style.fontSize = `min(${((5.1 * 0.97 * w.clientWidth) / wide).toFixed(2)}rem, 5.1rem)`;
  }
}

function sweep() {
  if (!opened.size) {
    tell("RIGHT. STAND BACK.", 4000);
    scrollTo({ top: 0, behavior: calm ? "auto" : "smooth" });
    const left = sheets.filter((s) => s.layer === 2 && !s.gone);
    broom.disabled = true;
    left.forEach((s, i) => setTimeout(() => (i < 4 ? strike(s) : drop(s)), calm ? 0 : 500 + i * 170));
    setTimeout(() => (broom.disabled = false), calm ? 100 : 700 + left.length * 170);
    return;
  }
  const honest = $("#honest"), seen = [...opened].map(billOf).sort((a, b) => bills.indexOf(a) - bills.indexOf(b)), found = seen.filter((b) => confessed.has(b.id));
  const name = document.createElement("h2");
  name.id = "honest-t";
  name.tabIndex = -1;
  name.setAttribute("aria-label", "Brejesh Balakrishnan, the honest CV");
  for (const word of ["BREJESH", "BALAKRISHNAN"]) {
    const w = document.createElement("span");
    w.className = "word";
    w.setAttribute("aria-hidden", "true");
    for (const ch of word) {
      const s = slip(ch, "letter");
      s.style.rotate = `${rand(-7, 7).toFixed(1)}deg`;
      s.style.fontStretch = Math.random() < 0.35 ? "125%" : "75%";
      if (Math.random() < 0.28) (s.style.background = "#1c1230"), (s.style.color = "#fdfdfb");
      w.append(s);
    }
    name.append(w, " ");
  }
  const lead = document.createElement("p");
  lead.append(slip("AI engineer. I check whether the rules on AI agents actually hold.", "lead"));
  const hidden = bills.length - opened.size, unread = opened.size - confessed.size;
  const rest = document.createElement("p");
  rest.className = "rest";
  rest.textContent = [hidden && `${plural(hidden, "sheet is", "sheets are")} still up`, unread > 0 && `${plural(unread, "confession")} still behind ${unread === 1 ? "a poster" : "posters"}`].filter(Boolean).join(", ");
  rest.textContent = rest.textContent ? `${rest.textContent}. This CV gets longer if you go back.` : "You found everything. That's the whole of me, as far as paper goes.";
  const damage = document.createElement("p"), acts = document.createElement("p");
  damage.className = "report";
  damage.textContent = `Damage: ${plural(tally.strips, "rip")}, the longest ${Math.round(tally.longest / 37.8)} cm. ${tested.size ? `You failed to move ${plural(tested.size, "metal plate")}.` : "You never even tried the metal plates."}`;
  acts.className = "acts";
  const button = (t: string, f: () => void) => Object.assign(document.createElement("button"), { type: "button", className: "btn", textContent: t, onclick: f });
  const mail = Object.assign(document.createElement("a"), { className: "btn", href: $<HTMLAnchorElement>("#contact .mail a").href, textContent: "Write to me" });
  acts.append(mail, button("Take the damage report", () => void takeReport()), button("Paste it all back up", () => (scrollTo(0, 0), location.replace(location.pathname))));
  honest.replaceChildren(
    name, lead,
    ...items("MEASURED", seen.filter((b) => b.plate).map((b) => ({ id: b.id, text: `${b.plate!.of}: ${b.plate!.got}${b.plate!.set ? ` (${b.plate!.set})` : ""}.` }))),
    ...items("OWNED UP TO", found.map((b) => ({ id: b.id, text: b.wall }))),
    rest, damage, acts,
  );
  honest.hidden = false;
  fitName();
  report = makeReport();
  tell("THERE. THAT'S THE CV I SHOULD HAVE PUT UP.", 8000);
  heap.clearRect(0, 0, 9999, 9999);
  landed = 0;
  sound.rip(40);
  const from = $("#street").getBoundingClientRect();
  if (!calm)
    [...honest.querySelectorAll<HTMLElement>(".slip")].slice(0, 70).forEach((s, i) => {
      const r = s.getBoundingClientRect(), dx = from.left + from.width / 2 - r.left - r.width / 2 + rand(-160, 160), dy = Math.min(900, from.bottom - r.top - 60);
      s.animate(
        [{ transform: `translate(${dx}px, ${dy}px) rotate(${rand(-200, 200)}deg) scale(.5)`, opacity: 0 }, { opacity: 1, offset: 0.2 }, { transform: `translate(0, -12px) rotate(${rand(-5, 5)}deg) scale(1.06)`, offset: 0.82 }, { transform: "none" }],
        { duration: 760, delay: 120 + i * 26, easing: "cubic-bezier(.25,.8,.35,1)", fill: "backwards" },
      ).finished.then(() => i % 4 === 0 && sound.snap(0.25), () => {});
    });
  name.scrollIntoView({ block: "start", behavior: calm ? "auto" : "smooth" });
  name.focus({ preventScroll: true });
  mess();
}
broom.onclick = sweep;

/** A poster of the damage, to keep or send. Drawn ahead, because phones only allow sharing right after a tap. */
let report: Promise<File>;
async function makeReport() {
  await document.fonts.load("condensed 800 100px Anek").catch(() => {});
  const c = document.createElement("canvas"), x = c.getContext("2d")!, W = (c.width = 1080), H = (c.height = 1350);
  x.fillStyle = "#ffd935";
  x.fillRect(0, 0, W, H);
  let y = 0;
  const rows: [string, string?, string?][] = [
    ["I RIPPED UP"],
    ["BREJESH'S CV", "#c4161c", "#ffd935"],
    [plural(tally.strips, "TIME", "TIMES")],
    [`LONGEST RIP ${Math.round(tally.longest / 37.8)} CM`, "#1f1410", "#ffd935"],
    [`${confessed.size} OF ${bills.length} CONFESSIONS FOUND`],
  ];
  const put = ([t, bg, fg = "#1f1410"]: [string, string?, string?], ink = true) => {
    x.font = "800 condensed 100px Anek";
    const size = Math.min(300, (100 * (W - 120 - (bg ? 40 : 0))) / x.measureText(t).width);
    x.font = `800 condensed ${size}px Anek`;
    if (!ink) return void (y += size * (bg ? 0.98 : 0.86));
    if (bg) (x.fillStyle = bg), x.fillRect(60, y, W - 120, size * 0.92);
    x.fillStyle = fg;
    x.textAlign = "center";
    x.fillText(t, W / 2, y + size * 0.77);
    y += size * (bg ? 0.98 : 0.86);
  };
  rows.forEach((r) => put(r, false));
  y = (H - 130 - y) / 2 + 20;
  rows.forEach((r) => put(r));
  x.font = "600 44px Anek";
  x.fillText("brejesh.is-a.dev", W / 2, H - 62);
  // Tear the bottom corner off, for the look of it.
  x.globalCompositeOperation = "destination-out";
  x.beginPath();
  x.moveTo(W, H - 210);
  for (let i = 0; i <= 20; i++) x.lineTo(W - i * 13 + rand(-7, 7), H - 210 + i * 10.5 + rand(-7, 7));
  x.lineTo(W, H);
  x.fill();
  const blob = await new Promise<Blob>((r) => c.toBlob((b) => r(b!), "image/png"));
  return new File([blob], "damage-report.png", { type: "image/png" });
}
async function takeReport() {
  const file = await report;
  if (matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files: [file] })) {
    const why = await navigator.share({ files: [file] }).then(() => "", (e: Error) => e.name);
    if (!why || why === "AbortError") return; // anything else: hand over the file instead
  }
  const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(file), download: file.name });
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

/* ---------- leaf shadows over everything ---------- */

function leaves() {
  const c = document.createElement("canvas"), x = c.getContext("2d")!, N = 460;
  c.width = c.height = N;
  x.fillStyle = "#0c2a33";
  // Mango leaves: long blades fanning off a few drooping twigs, kept clear of the canvas edge.
  for (const [tx, ty, ta] of [[430, 40, 2.6], [410, 120, 2.25], [330, 30, 2.1], [250, 40, 2.4], [440, 220, 2.0]]) {
    let px = tx, py = ty, a = ta;
    for (let i = 0; i < 7; i++) {
      px += Math.cos(a) * 21;
      py += Math.sin(a) * 21;
      a += rand(-0.1, 0.16);
      const side = i % 2 ? 1 : -1, len = rand(34, 52), t = a + side * rand(0.4, 0.95), wide = len * 0.17;
      const ex = px + Math.cos(t) * len * 2, ey = py + Math.sin(t) * len * 2;
      if (ex < 24 || ey > N - 24 || ex > N - 10 || ey < 10) continue;
      x.beginPath();
      x.moveTo(px, py);
      x.quadraticCurveTo(px + Math.cos(t) * len - Math.sin(t) * wide * 2, py + Math.sin(t) * len + Math.cos(t) * wide * 2, ex, ey);
      x.quadraticCurveTo(px + Math.cos(t) * len + Math.sin(t) * wide * 2, py + Math.sin(t) * len - Math.cos(t) * wide * 2, px, py);
      x.fill();
    }
  }
  c.id = "leaves";
  c.setAttribute("aria-hidden", "true");
  document.body.append(c);
}

/* ---------- go ---------- */

function begin() {
  grain.src = "/grain.webp";
  setUp();
  $("#contact .inner").inert = true;
  glass.onclick = hitGlass;
  all("[data-toy]").forEach((b) => (b.onclick = () => openToy(b)));
  const snd = $("#sound"), label = () => {
    snd.textContent = sound.on ? "Sound on" : "Sound off";
    snd.setAttribute("aria-pressed", String(sound.on));
  };
  label();
  snd.onclick = () => (sound.toggle(), label());
  sizePile();
  addEventListener("resize", () => (sizePile(), fitName()));
  mess();

  // A link straight to a project opens it.
  const jump = () => {
    const id = location.hash.slice(1), s = id && sheets.find((q) => q.id === id && q.layer === 2 && !q.gone);
    if (!s) return;
    cellOf(id).scrollIntoView({ block: "center" });
    setTimeout(() => strike(s), 350);
  };
  addEventListener("hashchange", jump);
  jump();

  let idle = window.setTimeout(() => tally.strips || once("idle", "GOOD. KEEP NOT TOUCHING IT."), 9000);
  addEventListener("scroll", () => {
    if (tally.strips || said.has("scroll")) return;
    clearTimeout(idle);
    once("scroll", "READING IS FINE. TOUCHING ISN'T.");
  }, { passive: true });
  new IntersectionObserver((e) => e[0].isIntersecting && !opened.size && once("street", "YOU GOT TO THE END WITHOUT TOUCHING ANYTHING?", 5000)).observe($("#street"));
  if (!calm) (window.requestIdleCallback ?? setTimeout)(leaves);
}
if (document.documentElement.classList.contains("js")) begin();
