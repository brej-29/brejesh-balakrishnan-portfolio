// Project case-study overlay. Deep-linkable via #/project/:id — the hash
// is only ever used as a lookup key into the content model, never rendered.
import { content, type Project } from "../content"
import { audio } from "../audio"
import { morphFrom } from "./interactions"

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;")

const HASH_PREFIX = "#/project/"

function render(p: Project): string {
  const idx = content.projects.findIndex((x) => x.id === p.id)
  const prev = content.projects[(idx - 1 + content.projects.length) % content.projects.length]
  const next = content.projects[(idx + 1) % content.projects.length]
  return `
  <div class="detail-scrim" data-close></div>
  <article class="detail-panel" role="dialog" aria-modal="true" aria-labelledby="detail-title">
    <div class="detail-top">
      <span class="micro">DOC·${String(idx + 1).padStart(2, "0")} / ${content.projects.length} — RETRIEVED</span>
      <button class="detail-close mono" data-close aria-label="Close project details">ESC ×</button>
    </div>
    <header class="detail-head">
      <h2 id="detail-title" class="detail-title">${esc(p.title)}</h2>
      <p class="detail-oneline">${esc(p.oneLine)}</p>
      <div class="detail-facts mono">
        <span><b class="micro">DATE</b>${esc(p.date)}</span>
        <span><b class="micro">TAGS</b>${p.tags.map(esc).join(" · ")}</span>
      </div>
    </header>
    <div class="detail-body">
      <section class="detail-block">
        <h3 class="micro">OVERVIEW</h3>
        <p>${esc(p.description)}</p>
      </section>
      <section class="detail-block">
        <h3 class="micro">KEY RESULTS</h3>
        <ul class="detail-highlights" role="list">
          ${p.highlights.map((h) => `<li><span class="sig" aria-hidden="true">▸</span> ${esc(h)}</li>`).join("")}
        </ul>
      </section>
      <section class="detail-block">
        <h3 class="micro">STACK</h3>
        <ul class="chip-list" role="list">${p.stack.map((s) => `<li class="chip">${esc(s)}</li>`).join("")}</ul>
      </section>
      <div class="detail-links">
        ${p.links.github ? `<a class="btn btn-primary" href="${esc(p.links.github)}" target="_blank" rel="noopener noreferrer">VIEW CODE ↗</a>` : ""}
        ${p.links.demo ? `<a class="btn btn-ghost" href="${esc(p.links.demo)}" target="_blank" rel="noopener noreferrer">LIVE DEMO ↗</a>` : ""}
        ${!p.links.github && !p.links.demo ? `<p class="micro">PRIVATE BUILD — CODE ON REQUEST</p>` : ""}
      </div>
    </div>
    <footer class="detail-nav">
      <button class="detail-step mono" data-goto="${esc(prev.id)}">← ${esc(prev.title)}</button>
      <button class="detail-step mono detail-step-next" data-goto="${esc(next.id)}">${esc(next.title)} →</button>
    </footer>
  </article>`
}

export interface DetailOptions {
  /** Fired when a case study opens — used to surge the background scene. */
  onOpen?: () => void
}

export function initDetail(opts: DetailOptions = {}) {
  const root = document.getElementById("detail")!
  let lastFocus: HTMLElement | null = null
  let openId: string | null = null

  const close = () => {
    if (!openId) return
    openId = null
    root.classList.remove("open")
    document.body.classList.remove("locked")
    root.innerHTML = ""
    if (location.hash.startsWith(HASH_PREFIX)) {
      history.pushState(null, "", location.pathname + location.search + "#projects")
    }
    audio.cue("close")
    lastFocus?.focus()
  }

  const mount = (p: Project, viaHash: boolean) => {
    root.innerHTML = render(p)
    root.classList.add("open")
    document.body.classList.add("locked")
    if (!viaHash) history.pushState(null, "", HASH_PREFIX + p.id)
    const panel = root.querySelector<HTMLElement>(".detail-panel")!
    panel.scrollTop = 0
    root.querySelector<HTMLElement>(".detail-close")?.focus()
  }

  const open = (id: string, viaHash = false, trigger: HTMLElement | null = null) => {
    const p = content.projects.find((x) => x.id === id)
    if (!p) return close()
    if (openId === id) return
    openId = id
    lastFocus = (document.activeElement as HTMLElement) ?? null
    audio.cue("open")
    opts.onOpen?.()
    morphFrom(trigger, () => mount(p, viaHash))
  }

  // openers anywhere in the page
  document.addEventListener("click", (e) => {
    const t = (e.target as HTMLElement).closest<HTMLElement>("[data-project]")
    if (t?.dataset.project) {
      e.preventDefault()
      open(t.dataset.project, false, t.closest<HTMLElement>(".hit, .corpus-row") ?? t)
    }
  })

  // overlay interactions
  root.addEventListener("click", (e) => {
    const el = e.target as HTMLElement
    if (el.closest("[data-close]")) return close()
    const step = el.closest<HTMLElement>("[data-goto]")
    if (step?.dataset.goto) {
      history.replaceState(null, "", HASH_PREFIX + step.dataset.goto)
      openId = null
      open(step.dataset.goto, true)
    }
  })

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && openId) close()
    // basic focus trap
    if (e.key === "Tab" && openId) {
      const focusables = root.querySelectorAll<HTMLElement>("a[href], button")
      if (focusables.length === 0) return
      const first = focusables[0]
      const last = focusables[focusables.length - 1]
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault()
        last.focus()
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault()
        first.focus()
      }
    }
  })

  // deep links + back/forward
  const syncFromHash = () => {
    if (location.hash.startsWith(HASH_PREFIX)) {
      open(location.hash.slice(HASH_PREFIX.length), true)
    } else if (openId) {
      openId = null
      root.classList.remove("open")
      document.body.classList.remove("locked")
      root.innerHTML = ""
    }
  }
  addEventListener("hashchange", syncFromHash)
  addEventListener("popstate", syncFromHash)
  syncFromHash()
}
