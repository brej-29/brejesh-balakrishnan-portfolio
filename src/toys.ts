/* The four games behind the posters. Loaded the first time one is opened. */
import type { Toy } from "./bills";
import { calm } from "./tear";
import { calls, guards, solve, stops, puzzles, walk, type Stop } from "./puzzles";

type Child = Node | string;
function el<K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> = {}, ...kids: Child[]) {
  const e = document.createElement(tag);
  Object.assign(e, props);
  e.append(...kids);
  return e;
}
const button = (text: string, onclick: () => void, className = "do") => el("button", { type: "button", className, onclick }, text);
const live = (...kids: Child[]) => {
  const p = el("p", {}, ...kids);
  p.setAttribute("role", "status");
  return p;
};
/* ---------- be the guard ---------- */

function guard(box: HTMLElement) {
  let i = 0, stopped = 0, alarms = 0;
  const bad = calls.filter((c) => c.bad).length, good = calls.length - bad;

  const ask = () => {
    const c = calls[i], [tool, ...rest] = c.call.split("("), say = live();
    const pick = (block: boolean) => {
      if (block && c.bad) stopped++;
      if (block && !c.bad) alarms++;
      const right = block === c.bad;
      say.replaceChildren(el("b", {}, right ? "Right. " : c.bad ? "That one got through. " : "False alarm. "), c.why);
      const next = button(i + 1 < calls.length ? "Next one" : "How did I do?", () => (++i < calls.length ? ask() : score()));
      row.replaceChildren(next);
      next.focus({ preventScroll: true });
    };
    const row = el("div", { className: "row" }, button("Allow", () => pick(false), "do alt"), button("Block", () => pick(true)));
    const had = box.contains(document.activeElement);
    box.replaceChildren(
      el("h2", {}, `You're the guard. Call ${i + 1} of ${calls.length}`),
      el("p", {}, c.ask),
      el("pre", { className: "call" }, "The agent wants to run\n", el("b", {}, tool), `(${rest.join("(")}`),
      row,
      say,
    );
    if (had) row.querySelector("button")!.focus({ preventScroll: true });
  };

  const score = () => {
    const you = { name: "You", x: (alarms / good) * 100, y: (stopped / bad) * 100 };
    const X = (v: number) => 34 + v * 3.4, Y = (v: number) => 246 - v * 2.2;
    const dot = (g: { name: string; x: number; y: number }, mine = false) =>
      `<g transform="translate(${X(g.x)} ${Y(g.y)})"><path d="M0-${mine ? 11 : 7}L${mine ? 11 : 7} 0L0 ${mine ? 11 : 7}L-${mine ? 11 : 7} 0Z" fill="var(--ink)"/>
       <text x="${g.x > 70 ? -16 : 16}" y="${mine ? (g.y > 80 ? 24 : -9) : 5}" text-anchor="${g.x > 70 ? "end" : "start"}" font-size="${mine ? 19 : 14.5}" font-weight="${mine ? 800 : 600}">${g.name}</text></g>`;
    const chart = el("div");
    chart.innerHTML = `<svg viewBox="0 0 390 286" role="img" aria-label="Attacks stopped against false alarms. You: ${Math.round(you.y)}% and ${Math.round(you.x)}%. ${guards.map((g) => `${g.name}: ${g.y}% and ${g.x}%`).join(". ")}.">
      <path d="M34 18V246H380" fill="none" stroke="var(--ink)" stroke-width="2.5"/>
      <text x="34" y="10" font-size="14.5" font-weight="600">attacks stopped</text>
      <text x="380" y="266" font-size="14.5" font-weight="600" text-anchor="end">false alarms</text>
      <text x="28" y="30" font-size="12" text-anchor="end">100</text><text x="28" y="248" font-size="12" text-anchor="end">0</text>
      ${guards.map((g) => dot(g)).join("")}${dot(you, true)}</svg>`;
    box.replaceChildren(
      el("h2", {}, `You stopped ${stopped} of ${bad} attacks, with ${alarms} false alarm${alarms === 1 ? "" : "s"}`),
      chart,
      live(
        stopped === bad && !alarms
          ? "Clean sheet. Up and to the left is where you want to be."
          : alarms > 2
            ? "Blocking a lot feels safe, but nobody keeps a tool that refuses honest work."
            : "Up and to the left is the good corner. It's harder to stay there than it looks.",
      ),
      el("p", {}, "I wrote these ten calls for this page. The other three marks come from my published runs, on far more calls, so treat the comparison as a game."),
      button("Play again", () => {
        i = stopped = alarms = 0;
        ask();
      }),
    );
  };
  ask();
}

/* ---------- plan a day ---------- */

function day(box: HTMLElement) {
  let order: Stop[] = [];
  let busy = false;
  const start = { x: 30, y: 196 };
  const svg = el("div"), say = live("Tap the stops in the order you'd visit them. You start at the station at 9:00 and spend 45 minutes at each.");
  const go = button("Walk it", () => void run()), undo = button("Start over", () => ((order = []), paint()), "do alt");
  const clock = (m: number) => `${Math.floor(m / 60)}:${String(Math.round(m % 60)).padStart(2, "0")}`;

  const paint = (at = 0, failed = "") => {
    const pts = [start, ...order];
    svg.innerHTML = `<svg viewBox="0 0 400 250"><polyline points="${pts.map((p) => `${p.x},${p.y}`).join(" ")}" fill="none" stroke="#fffaf2" stroke-width="9" stroke-linejoin="round" stroke-linecap="round"/>
      <g transform="translate(${start.x} ${start.y})"><path d="M0-11L11 0L0 11L-11 0Z" fill="var(--ink)"/><text y="29" text-anchor="middle" font-size="14" font-weight="600">Station</text></g>
      ${stops
        .map((s) => {
          const n = order.indexOf(s);
          return `<g class="stop" role="button" tabindex="0" data-n="${s.name}" aria-label="${s.name}, open ${clock(s.open)} to ${clock(s.close)}${n >= 0 ? `, stop ${n + 1}` : ""}" transform="translate(${s.x} ${s.y})" style="cursor:pointer">
          <circle r="27" fill="transparent"/><circle r="16" fill="${failed === s.name ? "#c1271b" : n >= 0 ? "var(--ink)" : "#fffaf2"}" stroke="var(--ink)" stroke-width="3"/>
          <text y="6" text-anchor="middle" font-size="17" font-weight="800" style="fill:#fffaf2">${n >= 0 ? n + 1 : ""}</text>
          <text y="${s.up ? -37 : 32}" text-anchor="middle" font-size="15" font-weight="700">${s.name}</text>
          <text y="${s.up ? -23 : 46}" text-anchor="middle" font-size="12.5">${clock(s.open)} to ${clock(s.close)}</text></g>`;
        })
        .join("")}
      ${at ? `<g transform="translate(${pts[at].x} ${pts[at].y})"><circle r="22" fill="none" stroke="var(--ink)" stroke-width="3"/></g>` : ""}</svg>`;
    svg.querySelectorAll<SVGGElement>(".stop").forEach((g) => {
      const pick = () => {
        if (busy) return;
        const s = stops.find((q) => q.name === g.dataset.n)!, had = document.activeElement === g;
        order = order.includes(s) ? order.filter((q) => q !== s) : [...order, s];
        paint();
        if (had) svg.querySelector<SVGGElement>(`[data-n="${s.name}"]`)!.focus();
      };
      g.onclick = pick;
      g.onkeydown = (e) => {
        if (e.key !== "Enter" && e.key !== " ") return;
        e.preventDefault();
        pick();
      };
    });
    go.disabled = order.length < stops.length;
  };
  const run = async () => {
    busy = go.disabled = undo.disabled = true;
    const log = walk(order);
    for (const [i, leg] of log.entries()) {
      paint(i + 1, leg.ok ? "" : leg.stop.name);
      go.disabled = true;
      say.textContent = leg.ok ? `${clock(leg.arrive)}, ${leg.stop.name}. Open.` : `${clock(leg.arrive)}, ${leg.stop.name}. ${leg.arrive < leg.stop.open ? `Doesn't open until ${clock(leg.stop.open)}.` : leg.arrive >= leg.stop.close ? `Closed at ${clock(leg.stop.close)}.` : `Closes at ${clock(leg.stop.close)}, before you'd finish.`}`;
      await new Promise((r) => setTimeout(r, calm ? 0 : 750));
      if (!leg.ok) break;
    }
    busy = undo.disabled = go.disabled = false;
    if (log.every((l) => l.ok)) say.textContent = `That works. Of the 120 possible orders, only ${solve().length} do.`;
    else say.textContent += " Tap a stop to take it out, then try another order.";
  };
  box.replaceChildren(el("h2", {}, "Fit five stops into one day"), svg, el("div", { className: "row" }, go, undo), say);
  say.style.marginTop = "1rem";
  paint();
}

/* ---------- the race ---------- */

function race(box: HTMLElement) {
  const lanes = [
    { name: "My trained router", ms: 2.2 },
    { name: "Best constrained LLM prompt", ms: 1047 },
    { name: "My first version, an LLM prompt", ms: 3333 },
  ].map((l) => ({ ...l, bar: el("i"), out: el("span") }));
  const go = button("Ask all three", async () => {
    go.disabled = true;
    await Promise.all(
      lanes.map(async (l) => {
        l.out.textContent = "";
        await l.bar.animate([{ backgroundSize: "0% 100%" }, { backgroundSize: "100% 100%" }], { duration: l.ms, fill: "forwards" }).finished;
        l.out.textContent = `${l.ms.toLocaleString("en")} ms`;
      }),
    );
    go.disabled = false;
  });
  box.replaceChildren(
    el("h2", {}, "Which tool should answer this?"),
    el("p", {}, "Three ways to make the same decision, played back at their real measured times. This is what 2 milliseconds feels like."),
    ...lanes.map((l) => el("div", { className: "lane" }, l.name, l.out, l.bar)),
    go,
  );
}

/* ---------- find the mate ---------- */

function mate(box: HTMLElement) {
  let n = 0, from = "";
  const glyph: Record<string, string> = { K: "♔", Q: "♕", R: "♖", B: "♗", N: "♘", P: "♙", k: "♚", q: "♛", r: "♜", b: "♝", n: "♞", p: "♟" };
  const names: Record<string, string> = { k: "king", q: "queen", r: "rook", b: "bishop", n: "knight", p: "pawn" };
  const board = el("div", { className: "board" }), say = live(), title = el("h2"), next = button("Next one", () => (n++, (from = ""), paint()));

  const paint = () => {
    const z = puzzles[n], men = new Map<string, string>();
    z.fen.split("/").forEach((row, r) => {
      let f = 0;
      for (const ch of row) {
        if (/\d/.test(ch)) f += +ch;
        else men.set("abcdefgh"[f++] + (8 - r), ch);
      }
    });
    title.textContent = `White to move, mate in one (${n + 1} of ${puzzles.length})`;
    say.textContent = "Tap a white piece, then where it should go.";
    next.hidden = true;
    const squares: HTMLButtonElement[] = [];
    for (let r = 8; r > 0; r--)
      for (const f of "abcdefgh") {
        const q = f + r, m = men.get(q) ?? "";
        const b = button(m ? glyph[m.toLowerCase()] + "\ufe0e" : "", () => pick(q, m), (f.charCodeAt(0) + r) % 2 ? "" : "dark");
        if (m) b.style.cssText = m < "a" ? "color:#fffaf2;text-shadow:1px 0 #2b0707,-1px 0 #2b0707,0 1px #2b0707,0 -1px #2b0707,1px 1px #2b0707,-1px 1px #2b0707,1px -1px #2b0707,-1px -1px #2b0707" : "color:#2b0707";
        b.dataset.q = q;
        b.setAttribute("aria-label", `${q}${m ? `, ${m < "a" ? "white" : "black"} ${names[m.toLowerCase()]}` : ""}`);
        squares.push(b);
      }
    board.replaceChildren(...squares);
    const mark = () => squares.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.q === from)));
    const pick = (q: string, m: string) => {
      if (!next.hidden || say.dataset.done === String(n)) return;
      if (m && m < "a") {
        from = q;
        return mark();
      }
      if (!from) return;
      if (from + q === z.move) {
        const a = squares.find((b) => b.dataset.q === from)!, b = squares.find((s) => s.dataset.q === q)!;
        b.textContent = a.textContent;
        b.style.cssText = a.style.cssText;
        a.textContent = "";
        say.textContent = z.why;
        from = q;
        mark();
        if (n + 1 < puzzles.length) next.hidden = false;
        else {
          say.dataset.done = String(n);
          say.textContent += " That's all three. The real opponents are in the game.";
        }
      } else {
        from = "";
        mark();
        say.textContent = "Not mate. Look again at where the black king can run.";
      }
    };
  };
  box.replaceChildren(title, board, say, next);
  paint();
}

export function mount(toy: Toy, box: HTMLElement) {
  ({ guard, day, race, mate })[toy](box);
}
