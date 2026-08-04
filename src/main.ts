import "@fontsource-variable/archivo/wdth.css"
import "@fontsource/ibm-plex-mono/400.css"
import "@fontsource/ibm-plex-mono/500.css"
import "@fontsource/ibm-plex-mono/600.css"
import "./styles/tokens.css"
import "./styles/base.css"
import "./styles/app.css"

import { content } from "./content"
import { buildSections } from "./ui/sections"
import { buildHud } from "./ui/hud"
import { initDetail } from "./ui/detail"
import { initTerminal } from "./ui/terminal"
import { runBoot } from "./ui/boot"
import { initReveals, rotateTaglines, typeIn, reducedMotion } from "./ui/fx"
import {
  initCursor,
  initMagnetic,
  initVariableType,
  heroEntrance,
  applyTheme,
  readTheme,
} from "./ui/interactions"
import { createScene, type SceneApi } from "./gl/scene"
import { audio } from "./audio"
import { STAGES } from "./ui/stages"

applyTheme(readTheme())
buildSections()
const hud = buildHud()
let scene: SceneApi | null = null
initDetail({ onOpen: () => scene?.pulse(0.9) })
audio.attachGlobal()

// The scene is the most expensive thing on the page, so it is built after
// the first paint — the boot overlay is already on screen and interactive.
const sceneReady = new Promise<void>((resolve) => {
  requestAnimationFrame(() => {
    scene = createScene(document.getElementById("gl")!, reducedMotion())
    scene.setTheme(readTheme())
    hud.onThemeChange((t) => scene?.setTheme(t))
    resolve()
  })
})

// ── scroll → pipeline progress ──────────────────────────────────
const sectionEls = STAGES.map((s) => document.getElementById(s.id)!).filter(Boolean)
let midpoints: number[] = []

function measure() {
  midpoints = sectionEls.map((el) => el.offsetTop + el.offsetHeight / 2)
}
measure()
addEventListener("resize", measure)

let ticking = false
function onScroll() {
  if (ticking) return
  ticking = true
  requestAnimationFrame(() => {
    ticking = false
    const center = scrollY + innerHeight / 2
    let p: number
    if (center <= midpoints[0]) p = 0
    else if (center >= midpoints[midpoints.length - 1]) p = midpoints.length - 1
    else {
      let i = 0
      while (center > midpoints[i + 1]) i++
      p = i + (center - midpoints[i]) / (midpoints[i + 1] - midpoints[i])
    }
    scene?.setProgress(p)

    const docH = document.documentElement.scrollHeight - innerHeight
    const overall = docH > 0 ? Math.min(1, Math.max(0, scrollY / docH)) : 0
    hud.setStage(Math.round(p), overall)
  })
}
addEventListener("scroll", onScroll, { passive: true })
addEventListener("load", () => {
  measure()
  onScroll()
})

// ── boot, then the experience comes alive ──────────────────────
runBoot({
  ready: sceneReady,
  onEnter: () => {
    // the gate may have switched sound on after the HUD was built
    hud.syncSound()
    initReveals()
    heroEntrance()
    initCursor()
    initMagnetic()
    initVariableType()
    const tagline = document.getElementById("tagline")
    if (tagline) rotateTaglines(tagline, content.profile.heroTaglines)
    measure()
    onScroll()
    scene?.pulse(1.2)
  },
})

// ── audio-reactive background ──────────────────────────────────
// Polled rather than per-frame: the analyser is smoothed anyway, and this
// keeps the render loop free of cross-module work.
setInterval(() => {
  if (!audio.enabled) {
    scene?.setAudioLevel(0)
    return
  }
  scene?.setAudioLevel(audio.level())
}, 90)

// ── PARSE terminal: typed command sequence on first view ───────
const terminal = document.getElementById("terminal")
if (terminal) {
  const body = terminal.querySelector<HTMLElement>("#terminal-body")!
  const lines = [...body.children] as HTMLElement[]
  if (!reducedMotion()) {
    lines.forEach((l) => l.classList.add("t-hidden"))
    let played = false
    const io = new IntersectionObserver(
      async (entries) => {
        if (played || !entries.some((e) => e.isIntersecting)) return
        played = true
        io.disconnect()
        for (const line of lines) {
          line.classList.remove("t-hidden")
          const cmd = line.querySelector<HTMLElement>(".t-cmd")
          if (cmd) {
            audio.cue("tick")
            await typeIn(cmd, cmd.dataset.type ?? "", 30)
            await new Promise((r) => setTimeout(r, 140))
          } else {
            await new Promise((r) => setTimeout(r, 70))
          }
          // the body scrolls now that it is interactive — keep pace with it
          body.scrollTop = body.scrollHeight
        }
      },
      { threshold: 0.35 },
    )
    io.observe(terminal)
  } else {
    lines.forEach((l) => {
      const cmd = l.querySelector<HTMLElement>(".t-cmd")
      if (cmd) cmd.textContent = cmd.dataset.type ?? ""
    })
  }
  initTerminal()
}

// ── WEIGHTS: category filtering ────────────────────────────────
const grid = document.getElementById("skills-grid")
if (grid) {
  const cells = [...grid.querySelectorAll<HTMLElement>(".skill")]
  const countEl = document.getElementById("skills-count")!
  document.querySelectorAll<HTMLButtonElement>(".filter-chip").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".filter-chip").forEach((b) => {
        b.classList.toggle("active", b === btn)
        b.setAttribute("aria-pressed", String(b === btn))
      })
      const f = btn.dataset.filter!
      let shown = 0
      cells.forEach((c) => {
        const show = f === "All" || c.dataset.cat === f
        c.classList.toggle("skill-hidden", !show)
        if (show) shown++
      })
      countEl.textContent = String(shown)
      scene?.pulse(0.3)
    })
  })
}

// ── OUTPUT: copy email ─────────────────────────────────────────
const copyBtn = document.getElementById("copy-email") as HTMLButtonElement | null
if (copyBtn) {
  copyBtn.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(copyBtn.dataset.email!)
      copyBtn.textContent = "COPIED ✓"
      copyBtn.classList.add("copied")
      audio.cue("confirm")
      scene?.pulse(0.6)
    } catch {
      copyBtn.textContent = "SELECT ↑"
    }
    setTimeout(() => {
      copyBtn.textContent = "COPY"
      copyBtn.classList.remove("copied")
    }, 1800)
  })
}

// ── footer: re-run ─────────────────────────────────────────────
document.getElementById("to-top")?.addEventListener("click", () => {
  scrollTo({ top: 0, behavior: reducedMotion() ? "auto" : "smooth" })
})
