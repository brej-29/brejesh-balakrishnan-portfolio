// Motion utilities: scroll reveals, decode-in text, typewriter.
// All effects respect prefers-reduced-motion by resolving instantly.
import gsap from "gsap"
import { ScrollTrigger } from "gsap/ScrollTrigger"

gsap.registerPlugin(ScrollTrigger)

export const reducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches

const DECODE_CHARS = "█▓▒░<>/\\|=+*#%@01"

/** Scramble text into place — the site's signature reveal for mono values. */
export function decodeIn(el: HTMLElement, duration = 700) {
  const final = el.dataset.decode ?? el.textContent ?? ""
  el.dataset.decode = final
  if (reducedMotion()) {
    el.textContent = final
    return
  }
  const start = performance.now()
  const tickFrame = () => {
    const t = Math.min(1, (performance.now() - start) / duration)
    const settled = Math.floor(final.length * t)
    let out = final.slice(0, settled)
    for (let i = settled; i < final.length; i++) {
      const ch = final[i]
      out += ch === " " ? " " : DECODE_CHARS[(Math.random() * DECODE_CHARS.length) | 0]
    }
    el.textContent = out
    if (t < 1) requestAnimationFrame(tickFrame)
  }
  requestAnimationFrame(tickFrame)
}

/** Type text into an element, resolving instantly under reduced motion. */
export function typeIn(el: HTMLElement, text: string, cps = 55): Promise<void> {
  if (reducedMotion()) {
    el.textContent = text
    return Promise.resolve()
  }
  el.textContent = ""
  return new Promise((resolve) => {
    let i = 0
    const step = () => {
      // type 1-3 chars per frame for a natural, quick cadence
      i = Math.min(text.length, i + Math.max(1, Math.round(cps / 30)))
      el.textContent = text.slice(0, i)
      if (i < text.length) requestAnimationFrame(step)
      else resolve()
    }
    requestAnimationFrame(step)
  })
}

/** Rotating typewriter for hero taglines. Returns a stop function. */
export function rotateTaglines(el: HTMLElement, lines: string[]): () => void {
  if (reducedMotion() || lines.length === 0) {
    el.textContent = lines[0] ?? ""
    return () => {}
  }
  let idx = 0
  let alive = true
  let timer = 0
  const cycle = async () => {
    if (!alive) return
    await typeIn(el, lines[idx])
    timer = window.setTimeout(async () => {
      if (!alive) return
      // erase
      const text = lines[idx]
      for (let n = text.length; n >= 0; n -= 3) {
        el.textContent = text.slice(0, n)
        await new Promise((r) => setTimeout(r, 12))
        if (!alive) return
      }
      idx = (idx + 1) % lines.length
      cycle()
    }, 2600)
  }
  cycle()
  return () => {
    alive = false
    clearTimeout(timer)
  }
}

/** Wire all .rv elements to fade/rise in on scroll. */
export function initReveals() {
  if (reducedMotion()) return
  const els = document.querySelectorAll<HTMLElement>(".rv")
  els.forEach((el) => {
    const delay = Number(el.dataset.rvDelay ?? 0)
    gsap.fromTo(
      el,
      { autoAlpha: 0, y: 34 },
      {
        autoAlpha: 1,
        y: 0,
        duration: 0.9,
        delay,
        ease: "expo.out",
        scrollTrigger: { trigger: el, start: "top 88%", once: true },
      },
    )
  })

  // decode-in any .decode element when it scrolls into view
  document.querySelectorAll<HTMLElement>(".decode").forEach((el) => {
    ScrollTrigger.create({
      trigger: el,
      start: "top 90%",
      once: true,
      onEnter: () => decodeIn(el),
    })
  })
}

export { gsap, ScrollTrigger }
