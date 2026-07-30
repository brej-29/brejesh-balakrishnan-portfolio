// Boot sequence. A short, deliberately paced system handshake that doubles
// as the required user gesture for audio. Real readiness (fonts, first
// scene frame) drives the progress bar, so the bar never lies — and it can
// always be skipped.
import { content } from "../content"
import { audio } from "../audio"
import { reducedMotion } from "./fx"

const SEEN_KEY = "brejos-booted"

const BOOT_LINES = [
  "brej.os v1.0 — inference console",
  "mounting content model … ok",
  `${content.projects.length} documents indexed · ${content.skills.length} parameters registered`,
  "compositing latent space … ok",
  "pipeline nodes 01–08 armed",
]

export interface BootOptions {
  /** Resolves when the experience is genuinely ready to be revealed. */
  ready: Promise<unknown>
  onEnter: (soundOn: boolean) => void
}

export function runBoot({ ready, onEnter }: BootOptions) {
  const root = document.getElementById("boot")!
  const fast = reducedMotion() || sessionStorage.getItem(SEEN_KEY) === "1"

  root.innerHTML = `
    <div class="boot-inner" role="dialog" aria-modal="true" aria-label="Site intro">
      <div class="boot-head mono micro">
        <span>MODULE://BREJ.OS</span>
        <span>${new Date().toISOString().slice(0, 19)}Z</span>
      </div>

      <div class="boot-mark" aria-hidden="true">
        <svg viewBox="0 0 120 120" fill="none">
          <rect class="boot-mark-frame" x="4" y="4" width="112" height="112" rx="4" stroke="currentColor" stroke-width="1" />
          <text class="boot-mark-glyph" x="60" y="76" text-anchor="middle">b·</text>
          <line class="boot-mark-scan" x1="4" y1="60" x2="116" y2="60" stroke="currentColor" stroke-width="1" />
        </svg>
      </div>

      <div class="boot-log mono" id="boot-log" aria-live="off"></div>

      <div class="boot-meter">
        <div class="boot-progress" aria-hidden="true"><i id="boot-fill"></i></div>
        <span class="boot-pct mono micro" id="boot-pct">000</span>
      </div>

      <div class="boot-gate" id="boot-gate" hidden>
        <p class="micro boot-gate-label">// AUDIO·RX — SELECT CHANNEL STATE TO INITIALIZE</p>
        <div class="boot-gate-btns">
          <button class="btn btn-primary" id="boot-on" data-magnetic="0.3">SOUND ON — ENTER</button>
          <button class="btn btn-ghost" id="boot-off" data-magnetic="0.3">SOUND OFF — ENTER</button>
        </div>
        <p class="micro boot-gate-note">SYNTHESIZED SFX + AMBIENCE · NO TRACKING · CHANGE ANYTIME FROM THE HUD</p>
      </div>

      <button class="boot-skip mono micro" id="boot-skip">SKIP INTRO →</button>
    </div>
    <div class="boot-wipe" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></div>
  `
  document.body.classList.add("locked", "booting")

  const log = root.querySelector<HTMLElement>("#boot-log")!
  const fill = root.querySelector<HTMLElement>("#boot-fill")!
  const pct = root.querySelector<HTMLElement>("#boot-pct")!
  const gate = root.querySelector<HTMLElement>("#boot-gate")!
  const skip = root.querySelector<HTMLButtonElement>("#boot-skip")!

  let progress = 0
  let gateShown = false
  let done = false

  const setProgress = (v: number) => {
    progress = Math.max(progress, Math.min(1, v))
    fill.style.transform = `scaleX(${progress})`
    pct.textContent = String(Math.round(progress * 100)).padStart(3, "0")
  }

  const finish = (sound: boolean) => {
    if (done) return
    done = true
    try {
      sessionStorage.setItem(SEEN_KEY, "1")
    } catch {
      /* private mode — the intro simply plays again next time */
    }
    audio.setEnabled(sound)
    if (sound) audio.startup()
    root.classList.add("done")
    root.setAttribute("inert", "")
    document.body.classList.remove("locked", "booting")
    onEnter(sound)
    setTimeout(() => root.remove(), 1400)
  }

  const showGate = () => {
    if (gateShown || done) return
    gateShown = true
    setProgress(1)
    gate.hidden = false
    skip.hidden = true
    root.querySelector<HTMLElement>("#boot-on")!.focus()
    root.querySelector("#boot-on")!.addEventListener("click", () => finish(true))
    root.querySelector("#boot-off")!.addEventListener("click", () => finish(false))
  }

  skip.addEventListener("click", showGate)
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !gateShown && !done) showGate()
  })

  // real readiness feeds the bar; the timeline below only paces the reveal
  const fonts = (document as unknown as { fonts?: FontFaceSet }).fonts
  const fontsReady = fonts?.ready ?? Promise.resolve()
  let readyDone = false
  Promise.all([ready, fontsReady])
    .catch(() => {})
    .then(() => {
      readyDone = true
      setProgress(1)
    })

  if (fast) {
    BOOT_LINES.forEach((l) => {
      const div = document.createElement("div")
      div.className = "boot-line"
      div.textContent = l
      log.appendChild(div)
    })
    setProgress(1)
    showGate()
    return
  }

  root.classList.add("boot-animating")

  let i = 0
  const step = () => {
    if (done) return
    if (i < BOOT_LINES.length) {
      const div = document.createElement("div")
      div.className = "boot-line"
      div.innerHTML = `<span class="boot-line-key">[boot]</span> ${BOOT_LINES[i]}`
      log.appendChild(div)
      i++
      setProgress((i / BOOT_LINES.length) * 0.85)
      setTimeout(step, 120 + Math.random() * 130)
    } else {
      const ok = document.createElement("div")
      ok.className = "boot-line boot-ready"
      ok.textContent = "SESSION·READY"
      log.appendChild(ok)
      // hold only as long as real work is still outstanding
      const waitForReady = () => {
        if (readyDone) setTimeout(showGate, 180)
        else setTimeout(waitForReady, 80)
      }
      waitForReady()
    }
  }
  setTimeout(step, 240)
}
