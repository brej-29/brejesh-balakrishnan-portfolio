// Pointer, typography and transition behaviour. Everything here is additive:
// with JS disabled, touch input, or reduced motion the page keeps working and
// simply loses the flourish.
import { gsap } from "./fx"
import { audio } from "../audio"

const finePointer = () => matchMedia("(pointer: fine)").matches
const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches

// ── custom cursor ──────────────────────────────────────────────
/** Two-part cursor: a hard dot that tracks exactly, a ring that lags and
 *  stretches along the direction of travel. Desktop pointers only. */
export function initCursor() {
  if (!finePointer() || reduced()) return

  const root = document.createElement("div")
  root.id = "cursor"
  root.setAttribute("aria-hidden", "true")
  root.innerHTML = `<i class="cursor-ring"></i><i class="cursor-dot"></i><span class="cursor-label mono"></span>`
  document.body.appendChild(root)

  const ring = root.querySelector<HTMLElement>(".cursor-ring")!
  const dot = root.querySelector<HTMLElement>(".cursor-dot")!
  const label = root.querySelector<HTMLElement>(".cursor-label")!

  let mx = innerWidth / 2
  let my = innerHeight / 2
  let rx = mx
  let ry = my
  let dx = mx
  let dy = my
  let vel = 0

  addEventListener(
    "pointermove",
    (e) => {
      mx = e.clientX
      my = e.clientY
      const target = e.target as HTMLElement | null
      const hit = target?.closest?.("a, button, [data-magnetic], input") as HTMLElement | null
      root.classList.toggle("on-link", !!hit)
      const cue = hit?.dataset?.cursor ?? ""
      root.classList.toggle("has-label", !!cue)
      if (cue) label.textContent = cue
    },
    { passive: true },
  )
  addEventListener("pointerdown", () => root.classList.add("down"), { passive: true })
  addEventListener("pointerup", () => root.classList.remove("down"), { passive: true })
  addEventListener("pointerleave", () => root.classList.add("gone"), { passive: true })
  addEventListener("pointerenter", () => root.classList.remove("gone"), { passive: true })

  const loop = () => {
    const px = rx
    const py = ry
    dx += (mx - dx) * 0.9
    dy += (my - dy) * 0.9
    rx += (mx - rx) * 0.16
    ry += (my - ry) * 0.16

    // velocity stretches the ring along its direction of travel
    const vx = rx - px
    const vy = ry - py
    const speed = Math.hypot(vx, vy)
    vel += (speed - vel) * 0.25
    const stretch = Math.min(0.55, vel * 0.045)
    const angle = (Math.atan2(vy, vx) * 180) / Math.PI

    dot.style.transform = `translate3d(${dx}px, ${dy}px, 0)`
    ring.style.transform = `translate3d(${rx}px, ${ry}px, 0) rotate(${angle}deg) scale(${1 + stretch}, ${1 - stretch * 0.7})`
    label.style.transform = `translate3d(${rx}px, ${ry}px, 0)`
    requestAnimationFrame(loop)
  }
  loop()
}

// ── magnetic elements ──────────────────────────────────────────
/** Pulls an element toward the pointer inside a radius. Transform-only, so
 *  hit areas and click targets are never displaced out from under the click. */
export function initMagnetic() {
  if (!finePointer() || reduced()) return
  const els = [...document.querySelectorAll<HTMLElement>("[data-magnetic]")]
  if (!els.length) return

  const state = els.map((el) => ({ el, x: 0, y: 0, tx: 0, ty: 0, active: false }))

  addEventListener(
    "pointermove",
    (e) => {
      for (const s of state) {
        const r = s.el.getBoundingClientRect()
        if (!r.width) continue
        const cx = r.left + r.width / 2
        const cy = r.top + r.height / 2
        const dist = Math.hypot(e.clientX - cx, e.clientY - cy)
        const radius = Math.max(r.width, r.height) * 0.9 + 40
        if (dist < radius) {
          const pull = Math.min(1, 1 - dist / radius) * (Number(s.el.dataset.magnetic) || 0.35)
          s.tx = (e.clientX - cx) * pull
          s.ty = (e.clientY - cy) * pull
          if (!s.active) {
            s.active = true
            audio.cue("magnet")
          }
        } else {
          s.tx = 0
          s.ty = 0
          s.active = false
        }
      }
    },
    { passive: true },
  )

  const loop = () => {
    for (const s of state) {
      s.x += (s.tx - s.x) * 0.16
      s.y += (s.ty - s.y) * 0.16
      s.el.style.setProperty("--mx", `${s.x.toFixed(2)}px`)
      s.el.style.setProperty("--my", `${s.y.toFixed(2)}px`)
    }
    requestAnimationFrame(loop)
  }
  loop()
}

// ── kinetic typography ─────────────────────────────────────────
/** Wraps each character of a short heading so it can be animated
 *  individually. Never call this on body copy — it would shred the text for
 *  screen readers and cost a node per glyph. */
export function splitChars(el: HTMLElement): HTMLElement[] {
  const text = el.textContent ?? ""
  if (text.length > 40) return []
  el.setAttribute("aria-label", text)
  el.textContent = ""
  const out: HTMLElement[] = []
  for (const ch of text) {
    const span = document.createElement("span")
    span.className = "char"
    span.setAttribute("aria-hidden", "true")
    span.textContent = ch === " " ? " " : ch
    el.appendChild(span)
    out.push(span)
  }
  return out
}

/** Hero entrance: characters rise out of a clip mask, staggered. */
export function heroEntrance() {
  const rows = [...document.querySelectorAll<HTMLElement>(".hero-name-row")]
  if (!rows.length) return
  if (reduced()) {
    rows.forEach((r) => r.classList.add("is-in"))
    document.querySelector(".hero-inner")?.classList.add("is-in")
    return
  }

  const tl = gsap.timeline({ delay: 0.12 })
  rows.forEach((row, i) => {
    const chars = splitChars(row)
    row.classList.add("is-in")
    if (!chars.length) return
    tl.fromTo(
      chars,
      { yPercent: 118, opacity: 0, filter: "blur(9px)" },
      {
        yPercent: 0,
        opacity: 1,
        filter: "blur(0px)",
        duration: 1.05,
        ease: "expo.out",
        stagger: { each: 0.028, from: i === 0 ? "start" : "end" },
      },
      i * 0.16,
    )
  })
  document.querySelector(".hero-inner")?.classList.add("is-in")
}

/** Hero name reacts to scroll velocity along the font's width axis. */
export function initVariableType() {
  const name = document.querySelector<HTMLElement>(".hero-name")
  if (!name || reduced()) return
  let last = scrollY
  let v = 0
  const loop = () => {
    const d = Math.abs(scrollY - last)
    last = scrollY
    v += (Math.min(1, d / 60) - v) * 0.12
    // narrows as the visitor accelerates away — the mark reacts to momentum
    name.style.setProperty("--wdth", String(125 - v * 22))
    name.style.setProperty("--wght", String(820 - v * 90))
    requestAnimationFrame(loop)
  }
  loop()
}

// ── case-study transition ──────────────────────────────────────
/**
 * Cinematic hand-off from a project trigger to its case study: a veil grows
 * from the clicked element to fill the panel's footprint. Uses the View
 * Transitions API for the title morph where supported, and works identically
 * without it.
 */
export function morphFrom(trigger: HTMLElement | null, run: () => void) {
  const startViewTransition = (
    document as unknown as { startViewTransition?: (cb: () => void) => { finished: Promise<void> } }
  ).startViewTransition?.bind(document)

  if (reduced() || !trigger) {
    if (startViewTransition) startViewTransition(run)
    else run()
    return
  }

  const r = trigger.getBoundingClientRect()
  const veil = document.createElement("div")
  veil.className = "morph-veil"
  veil.setAttribute("aria-hidden", "true")
  Object.assign(veil.style, {
    left: `${r.left}px`,
    top: `${r.top}px`,
    width: `${r.width}px`,
    height: `${r.height}px`,
  })
  document.body.appendChild(veil)

  const panelWidth = Math.min(760, innerWidth)
  gsap.to(veil, {
    left: innerWidth - panelWidth,
    top: 0,
    width: panelWidth,
    height: innerHeight,
    duration: 0.52,
    ease: "expo.inOut",
    onComplete: () => {
      if (startViewTransition) startViewTransition(run)
      else run()
      gsap.to(veil, {
        opacity: 0,
        duration: 0.3,
        delay: 0.05,
        onComplete: () => veil.remove(),
      })
    },
  })
}

// ── theme ──────────────────────────────────────────────────────
export type ThemeName = "dark" | "day"
const THEME_KEY = "brejos-theme"

export function readTheme(): ThemeName {
  try {
    return localStorage.getItem(THEME_KEY) === "day" ? "day" : "dark"
  } catch {
    return "dark"
  }
}

export function applyTheme(t: ThemeName) {
  document.documentElement.dataset.theme = t
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute("content", t === "dark" ? "#030509" : "#eef2f6")
  try {
    localStorage.setItem(THEME_KEY, t)
  } catch {
    /* ignore */
  }
}
