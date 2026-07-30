// Persistent site shell: a quiet HUD frame around the experience.
// Top: mark, nav, sound + theme controls. Bottom: live telemetry.
// Right: the pipeline rail.
import { content } from "../content"
import { STAGES, navHrefToAnchor } from "./stages"
import { audio } from "../audio"
import { applyTheme, readTheme, type ThemeName } from "./interactions"

export interface HudApi {
  setStage: (index: number, progress: number) => void
  onThemeChange: (fn: (t: ThemeName) => void) => void
  /** Re-read the audio engine — the boot gate can enable sound after the
   *  HUD has already rendered. */
  syncSound: () => void
}

export function buildHud(): HudApi {
  const hud = document.getElementById("hud")!
  const rail = document.getElementById("stage-rail")!

  const navLinks = content.navItems
    .map(
      (n) =>
        `<a class="hud-nav-link" href="${navHrefToAnchor(n.href)}" data-nav="${navHrefToAnchor(n.href).slice(1)}">${n.label}</a>`,
    )
    .join("")

  const theme = readTheme()

  hud.innerHTML = `
    <div class="hud-top">
      <a class="hud-mark" href="#home" aria-label="Back to top — Brejesh Balakrishnan" data-magnetic="0.25">
        <span class="hud-mark-glyph" aria-hidden="true">b·</span>
        <span class="hud-mark-name">brej<span class="sig">.os</span></span>
      </a>
      <nav class="hud-nav" aria-label="Primary">${navLinks}</nav>
      <div class="hud-actions">
        <div class="hud-sound-group">
          <button class="hud-sound" id="sound-toggle" aria-pressed="${audio.enabled}" aria-label="${audio.enabled ? "Mute sound" : "Enable sound"}" data-magnetic="0.3">
            <span class="hud-sound-bars" aria-hidden="true"><i></i><i></i><i></i><i></i></span>
            <span class="hud-sound-label">SND·${audio.enabled ? "ON" : "OFF"}</span>
          </button>
          <label class="hud-volume">
            <span class="sr-only">Sound volume</span>
            <input type="range" id="volume" min="0" max="100" step="1" value="${Math.round(audio.volume * 100)}" aria-label="Sound volume" />
          </label>
        </div>
        <button class="hud-theme" id="theme-toggle" aria-label="Switch to ${theme === "dark" ? "diagnostic daylight" : "midnight"} mode" data-magnetic="0.3">
          <span class="hud-theme-dot" aria-hidden="true"></span>
          <span class="hud-theme-label">${theme === "dark" ? "NIGHT" : "DIAG"}</span>
        </button>
        <button class="hud-burger" id="menu-toggle" aria-expanded="false" aria-controls="mobile-menu" aria-label="Open menu">
          <i></i><i></i>
        </button>
      </div>
    </div>
    <div class="hud-bottom" aria-hidden="true">
      <div class="hud-tele">
        <span class="hud-tele-stage" id="tele-stage">NODE·01 / INGEST</span>
        <span class="hud-tele-bar"><i id="tele-fill"></i></span>
        <span class="hud-tele-pct" id="tele-pct">000%</span>
      </div>
      <div class="hud-tele-right">
        <span id="tele-clock">--:--:--</span>
        <span class="hud-tele-dot">·</span>
        <span>BLR</span>
      </div>
    </div>
    <div class="hud-frame" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
    <div class="mobile-menu" id="mobile-menu" role="dialog" aria-modal="true" aria-label="Menu" inert>
      <nav class="mobile-menu-nav" aria-label="Menu">${content.navItems
        .map(
          (n, i) =>
            `<a class="mobile-menu-link" style="--i:${i}" href="${navHrefToAnchor(n.href)}"><span class="micro">${String(i + 1).padStart(2, "0")}</span>${n.label}</a>`,
        )
        .join("")}</nav>
      <div class="mobile-menu-foot micro">${content.profile.handle ?? ""} — ${content.contact.location}</div>
    </div>
  `

  rail.innerHTML = STAGES.map(
    (s, i) => `
    <a class="rail-node" href="#${s.id}" data-rail="${i}" aria-label="${s.name} — section ${s.node}">
      <span class="rail-dot" aria-hidden="true"></span>
      <span class="rail-label">${s.node}·${s.name}</span>
    </a>`,
  ).join("")

  // ── sound ──
  const soundBtn = hud.querySelector<HTMLButtonElement>("#sound-toggle")!
  const soundLabel = soundBtn.querySelector(".hud-sound-label")!
  const syncSound = () => {
    soundBtn.setAttribute("aria-pressed", String(audio.enabled))
    soundBtn.setAttribute("aria-label", audio.enabled ? "Mute sound" : "Enable sound")
    soundBtn.classList.toggle("is-on", audio.enabled)
    soundLabel.textContent = `SND·${audio.enabled ? "ON" : "OFF"}`
    document.body.classList.toggle("sound-on", audio.enabled)
  }
  soundBtn.addEventListener("click", () => {
    audio.setEnabled(!audio.enabled)
    syncSound()
  })
  syncSound()

  const volume = hud.querySelector<HTMLInputElement>("#volume")!
  volume.addEventListener("input", () => audio.setVolume(Number(volume.value) / 100))

  // ── theme ──
  const themeBtn = hud.querySelector<HTMLButtonElement>("#theme-toggle")!
  const themeLabel = themeBtn.querySelector(".hud-theme-label")!
  let current: ThemeName = theme
  const themeListeners: Array<(t: ThemeName) => void> = []
  themeBtn.addEventListener("click", () => {
    current = current === "dark" ? "day" : "dark"
    applyTheme(current)
    themeLabel.textContent = current === "dark" ? "NIGHT" : "DIAG"
    themeBtn.setAttribute(
      "aria-label",
      `Switch to ${current === "dark" ? "diagnostic daylight" : "midnight"} mode`,
    )
    themeListeners.forEach((fn) => fn(current))
  })

  // ── mobile menu ──
  const burger = hud.querySelector<HTMLButtonElement>("#menu-toggle")!
  const menu = hud.querySelector<HTMLElement>("#mobile-menu")!
  const setMenu = (open: boolean) => {
    burger.setAttribute("aria-expanded", String(open))
    burger.setAttribute("aria-label", open ? "Close menu" : "Open menu")
    menu.classList.toggle("open", open)
    document.body.classList.toggle("menu-open", open)
    if (open) menu.removeAttribute("inert")
    else menu.setAttribute("inert", "")
    document.body.classList.toggle("locked", open)
    audio.cue("menu")
  }
  burger.addEventListener("click", () => setMenu(!menu.classList.contains("open")))
  menu.addEventListener("click", (e) => {
    if ((e.target as HTMLElement).closest("a")) setMenu(false)
  })
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && menu.classList.contains("open")) {
      setMenu(false)
      burger.focus()
    }
  })

  // ── clock ──
  const clock = hud.querySelector<HTMLElement>("#tele-clock")!
  const tickClock = () => {
    clock.textContent = new Date().toLocaleTimeString("en-GB", { hour12: false })
  }
  tickClock()
  setInterval(tickClock, 1000)

  // ── telemetry + active state ──
  const teleStage = hud.querySelector<HTMLElement>("#tele-stage")!
  const teleFill = hud.querySelector<HTMLElement>("#tele-fill")!
  const telePct = hud.querySelector<HTMLElement>("#tele-pct")!
  const railNodes = [...rail.querySelectorAll<HTMLElement>(".rail-node")]
  const navEls = [...hud.querySelectorAll<HTMLElement>(".hud-nav-link")]
  let lastStage = -1

  return {
    setStage(index, progress) {
      const pct = Math.round(progress * 100)
      teleFill.style.transform = `scaleX(${progress})`
      telePct.textContent = `${String(pct).padStart(3, "0")}%`
      if (index !== lastStage && STAGES[index]) {
        const first = lastStage === -1
        lastStage = index
        const s = STAGES[index]
        teleStage.textContent = `NODE·${s.node} / ${s.name}`
        railNodes.forEach((n, i) => n.classList.toggle("active", i === index))
        navEls.forEach((n) => n.classList.toggle("active", n.dataset.nav === s.id))
        if (!first) audio.cue("stage")
      }
    },
    onThemeChange(fn) {
      themeListeners.push(fn)
    },
    syncSound,
  }
}
