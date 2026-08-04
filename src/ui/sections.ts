// Builds every scroll stage from the content model. Markup only —
// behavior is wired in main.ts / fx.ts / detail.ts.
import { content, type Project } from "../content"
import { STAGES } from "./stages"

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;")

const chips = (items: string[], cls = "chip") =>
  `<ul class="chip-list" role="list">${items.map((t) => `<li class="${cls}">${esc(t)}</li>`).join("")}</ul>`

function stageHead(idx: number, title: string, note: string): string {
  const s = STAGES[idx]
  return `
    <header class="stage-head rv">
      <span class="stage-id">NODE·${s.node} <span aria-hidden="true">⟶</span> ${s.name}</span>
      <h2>${esc(title)}</h2>
      <p class="stage-note micro">${esc(note)}</p>
    </header>`
}

/** Featured summaries map back to full projects by title for case-study links. */
function findProjectByTitle(title: string): Project | undefined {
  return content.projects.find((p) => p.title === title)
}

// ── 01 · INGEST — hero ──────────────────────────────────────────
function hero(): string {
  const p = content.profile
  const [first, ...rest] = p.name.split(" ")
  return `
  <section class="stage hero" id="home" data-stage="0" aria-label="Intro">
    <div class="hero-inner">
      <p class="hero-eyebrow micro rv">BREJ·OS // INFERENCE CONSOLE — ${esc(content.contact.location)}</p>
      <h1 class="hero-name">
        <span class="hero-name-row">${esc(first)}</span>
        <span class="hero-name-row hero-name-outline">${esc(rest.join(" "))}</span>
      </h1>
      <div class="hero-sub rv" data-rv-delay="0.24">
        <p class="hero-headline">${esc(p.headline)}</p>
        <p class="hero-tagline mono" aria-live="off"><span class="sig">&gt;&nbsp;</span><span id="tagline"></span><span class="caret" aria-hidden="true"></span></p>
      </div>
      ${p.statusText ? `
      <p class="hero-status rv" data-rv-delay="0.3">
        <span class="status-dot" aria-hidden="true"></span>
        <span class="mono">${esc(p.statusText)}</span>
      </p>` : ""}
      <div class="hero-ctas rv" data-rv-delay="0.36">
        <a class="btn btn-primary" href="#projects" data-magnetic="0.32">${esc(p.heroPrimaryCtaLabel)} <span aria-hidden="true">↓</span></a>
        <a class="btn btn-ghost" href="${esc(p.heroSecondaryCtaHref)}" download data-magnetic="0.32">${esc(p.heroSecondaryCtaLabel)} <span aria-hidden="true">⇩</span></a>
      </div>
    </div>
    <div class="hero-foot" aria-hidden="true">
      <div class="scroll-hint micro"><span class="scroll-hint-line"><i></i></span>SCROLL TO RUN PIPELINE</div>
      <div class="marquee" aria-hidden="true">
        <div class="marquee-track">
          ${[...content.techStack, ...content.techStack].map((t) => `<span class="marquee-item">${esc(t)}<b>·</b></span>`).join("")}
        </div>
      </div>
    </div>
  </section>`
}

// ── 02 · PARSE — identity terminal ──────────────────────────────
function identity(): string {
  const p = content.profile
  return `
  <section class="stage section" id="identity" data-stage="1" aria-label="About">
    ${stageHead(1, "Identity", "profile.readout — parsed from source")}
    <div class="identity-grid">
      <div class="terminal rv" id="terminal" data-rv-delay="0.05">
        <div class="terminal-bar">
          <span class="terminal-dots" aria-hidden="true"><i></i><i></i><i></i></span>
          <span class="terminal-title micro">${esc(p.handle ?? "brej")}@bengaluru:~ — profile.readout</span>
        </div>
        <div class="terminal-body mono" id="terminal-body">
          <div class="t-line"><span class="t-prompt">$</span> <span class="t-cmd" data-type="whoami"></span></div>
          <div class="t-out t-strong">${esc(p.name)} — ${esc(p.handle ?? "")}</div>
          <div class="t-out">${esc(p.headline)}</div>
          <div class="t-line"><span class="t-prompt">$</span> <span class="t-cmd" data-type="cat summary.log"></span></div>
          ${p.summaryBullets.map((b) => `<div class="t-out t-bullet">▸ ${esc(b)}</div>`).join("")}
          <div class="t-line"><span class="t-prompt">$</span> <span class="t-cmd" data-type="status --live"></span></div>
          <div class="t-out"><span class="t-key">STATUS</span> ${esc(p.statusText ?? "—")}</div>
          <div class="t-out"><span class="t-key">LOCATION</span> ${esc(p.location)}</div>
          <div class="t-out"><span class="t-key">LINKS</span> ${content.socialLinks
            .map((s) => `<a class="t-link" href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">${esc(s.name)}</a>`)
            .join(" <span class='t-sep'>·</span> ")}</div>
          <div id="terminal-out"></div>
          <form class="t-inputline" id="terminal-form" autocomplete="off">
            <label class="sr-only" for="terminal-input">Terminal command</label>
            <span class="t-prompt" aria-hidden="true">$</span>
            <input
              class="t-input"
              id="terminal-input"
              type="text"
              name="command"
              spellcheck="false"
              autocapitalize="off"
              autocorrect="off"
              placeholder="type help"
            />
          </form>
        </div>
      </div>
      <aside class="identity-side">
        <blockquote class="identity-quote rv" data-rv-delay="0.15">
          <p>${esc(p.footerTagline ?? "")}</p>
          <footer class="micro">— operating principle</footer>
        </blockquote>
        <div class="identity-meta rv" data-rv-delay="0.22">
          <div class="meta-row"><span class="micro">ROLE</span><span class="mono">ML / GenAI Engineer</span></div>
          <div class="meta-row"><span class="micro">BASE</span><span class="mono">${esc(content.contact.location)}</span></div>
          <div class="meta-row"><span class="micro">HANDLE</span><span class="mono">${esc(p.handle ?? "—")}</span></div>
          <div class="meta-row"><span class="micro">RESUME</span><a class="mono t-link" href="${esc(p.resumeUrl)}" download>${esc(p.resumeLabel)} ⇩</a></div>
        </div>
      </aside>
    </div>
  </section>`
}

// ── 03 · RETRIEVE — projects ────────────────────────────────────
function projects(): string {
  const featured = content.featuredProjects
    .map((f, i) => {
      const proj = findProjectByTitle(f.title)
      return `
      <article class="hit rv" data-rv-delay="${i * 0.04}">
        <div class="hit-rank mono" aria-hidden="true">HIT·${String(i + 1).padStart(2, "0")}</div>
        <div class="hit-main">
          <h3 class="hit-title">${
            proj
              ? `<button class="hit-open" data-project="${esc(proj.id)}" data-cursor="OPEN CASE">${esc(f.title)}<span class="hit-arrow" aria-hidden="true">↗</span></button>`
              : esc(f.title)
          }</h3>
          <p class="hit-summary">${esc(f.summary)}</p>
          <div class="hit-meta">
            ${chips(f.tags, "chip chip-tag")}
            <span class="hit-stack mono">${f.stack.map(esc).join(" · ")}</span>
          </div>
        </div>
        <div class="hit-side">
          ${proj ? `<span class="hit-date mono">${esc(proj.date)}</span>` : ""}
          <div class="hit-links">
            ${f.githubUrl ? `<a class="hit-ext mono" href="${esc(f.githubUrl)}" target="_blank" rel="noopener noreferrer">CODE ↗</a>` : ""}
            ${f.liveUrl ? `<a class="hit-ext mono" href="${esc(f.liveUrl)}" target="_blank" rel="noopener noreferrer">LIVE ↗</a>` : ""}
            ${proj ? `<button class="hit-ext hit-ext-case mono" data-project="${esc(proj.id)}">CASE·STUDY →</button>` : ""}
          </div>
        </div>
      </article>`
    })
    .join("")

  const corpus = content.projects
    .map(
      (p, i) => `
      <li class="corpus-row">
        <button class="corpus-btn" data-project="${esc(p.id)}" data-cursor="INSPECT">
          <span class="corpus-idx mono" aria-hidden="true">${String(i + 1).padStart(2, "0")}</span>
          <span class="corpus-title">${esc(p.title)}</span>
          <span class="corpus-line">${esc(p.oneLine)}</span>
          <span class="corpus-tags mono">${p.tags.slice(0, 2).map(esc).join(" · ")}</span>
          <span class="corpus-date mono">${esc(p.date)}</span>
          <span class="corpus-arrow" aria-hidden="true">→</span>
        </button>
      </li>`,
    )
    .join("")

  return `
  <section class="stage section" id="projects" data-stage="2" aria-label="Projects">
    ${stageHead(2, "Retrieved Work", `top-k=${content.featuredProjects.length} of ${content.projects.length} documents — ranked`)}
    <div class="hits">${featured}</div>
    <div class="corpus rv">
      <div class="corpus-head">
        <h3 class="corpus-heading micro">FULL CORPUS INDEX — ${content.projects.length} PROJECTS</h3>
        <span class="micro">SELECT ROW TO INSPECT</span>
      </div>
      <ul class="corpus-list" role="list">${corpus}</ul>
    </div>
  </section>`
}

// ── 04 · TRACE — experience ─────────────────────────────────────
function experience(): string {
  const spans = content.experience
    .map(
      (e, i) => `
    <article class="span rv" data-rv-delay="${i * 0.03}">
      <div class="span-node" aria-hidden="true"><i></i></div>
      <div class="span-card">
        <div class="span-top">
          <h3 class="span-role">${esc(e.role)}</h3>
          <span class="span-dates mono">${esc(e.dates)}</span>
        </div>
        <p class="span-org mono">${esc(e.company)} <span class="t-sep">·</span> ${esc(e.location)}</p>
        <ul class="span-bullets" role="list">
          ${e.bullets.map((b) => `<li>${esc(b)}</li>`).join("")}
        </ul>
        ${chips(e.techStack, "chip chip-dim")}
      </div>
    </article>`,
    )
    .join("")
  return `
  <section class="stage section" id="experience" data-stage="3" aria-label="Experience">
    ${stageHead(3, "Execution Trace", `${content.experience.length} spans — most recent first`)}
    <div class="trace">${spans}</div>
  </section>`
}

// ── 05 · WEIGHTS — skills ───────────────────────────────────────
function skills(): string {
  const categories = [...new Set(content.skills.map((s) => s.category))]
  const filters = ["All", ...categories]
    .map(
      (c, i) =>
        `<button class="filter-chip mono${i === 0 ? " active" : ""}" data-filter="${esc(c)}" aria-pressed="${i === 0}">${esc(c)}</button>`,
    )
    .join("")
  const cells = content.skills
    .map(
      (s) =>
        `<li class="skill" data-cat="${esc(s.category)}"><span class="skill-name">${esc(s.name)}</span><span class="skill-cat micro">${esc(s.category)}</span></li>`,
    )
    .join("")
  return `
  <section class="stage section" id="skills" data-stage="4" aria-label="Skills">
    ${stageHead(4, "Weight Matrix", `${content.skills.length} parameters across ${categories.length} layers`)}
    <div class="filters rv" role="group" aria-label="Filter skills by category">${filters}</div>
    <p class="skills-count micro rv" aria-live="polite"><span id="skills-count">${content.skills.length}</span> / ${content.skills.length} PARAMETERS LOADED</p>
    <ul class="skills-grid rv" id="skills-grid" role="list">${cells}</ul>
  </section>`
}

// ── 06 · METRICS — stats ────────────────────────────────────────
function metrics(): string {
  const cards = content.experienceStats
    .map(
      (s, i) => `
    <article class="metric rv" data-rv-delay="${(i % 3) * 0.05}">
      <span class="metric-corner" aria-hidden="true"></span>
      <p class="metric-value mono decode">${esc(s.value)}</p>
      <h3 class="metric-label">${esc(s.label)}</h3>
      <p class="metric-desc">${esc(s.description)}</p>
    </article>`,
    )
    .join("")
  return `
  <section class="stage section" id="metrics" data-stage="5" aria-label="Metrics">
    ${stageHead(5, "System Metrics", "measured outcomes — production + shipped ML systems")}
    <div class="metrics-grid">${cards}</div>
  </section>`
}

// ── 07 · EVAL — certificates ────────────────────────────────────
function certificates(): string {
  const rows = content.certificates
    .map(
      (c, i) => `
    <article class="check rv" data-rv-delay="${i * 0.03}">
      <span class="check-idx mono" aria-hidden="true">CHK·${String(i + 1).padStart(2, "0")}</span>
      <div class="check-main">
        <h3 class="check-title">${esc(c.title)}</h3>
        <p class="check-issuer mono">${esc(c.issuer)} <span class="t-sep">·</span> ${esc(c.date)}</p>
        ${chips(c.skillsTags, "chip chip-dim")}
      </div>
      <div class="check-side">
        <span class="check-pass mono" aria-label="passed">PASS</span>
        ${c.credentialUrl ? `<a class="hit-ext mono" href="${esc(c.credentialUrl)}" target="_blank" rel="noopener noreferrer">VERIFY ↗</a>` : ""}
      </div>
    </article>`,
    )
    .join("")
  return `
  <section class="stage section" id="certificates" data-stage="6" aria-label="Certificates">
    ${stageHead(6, "Eval Gates", `${content.certificates.length} checks — all passing`)}
    <div class="checks">${rows}</div>
  </section>`
}

// ── 08 · OUTPUT — contact + footer ──────────────────────────────
function contact(): string {
  const c = content.contact
  const socials = content.socialLinks
    .map(
      (s) =>
        `<a class="social-link mono" href="${esc(s.url)}" ${s.url.startsWith("mailto:") ? "" : 'target="_blank" rel="noopener noreferrer"'}>${esc(s.name)} <span aria-hidden="true">↗</span></a>`,
    )
    .join("")
  return `
  <section class="stage section contact" id="contact" data-stage="7" aria-label="Contact">
    ${stageHead(7, "Generate Output", "final node — response streaming")}
    <div class="contact-grid">
      <div class="contact-main">
        <p class="contact-avail mono rv"><span class="status-dot" aria-hidden="true"></span>${esc(c.availability)}</p>
        <h3 class="contact-line rv" data-rv-delay="0.08">Have a system that needs<br /><em>reliable</em> ML?</h3>
        <div class="contact-email-wrap rv" data-rv-delay="0.16">
          <a class="contact-email" href="mailto:${esc(c.email)}">${esc(c.email)}</a>
          <button class="copy-btn mono" id="copy-email" data-email="${esc(c.email)}" aria-label="Copy email address" data-magnetic="0.3">COPY</button>
        </div>
        <p class="contact-note micro rv" data-rv-delay="0.2">OPENS YOUR MAIL CLIENT — NO FORM, NO MIDDLEMAN</p>
      </div>
      <div class="contact-side rv" data-rv-delay="0.15">
        <p class="micro contact-side-head">CHANNELS</p>
        <div class="socials">${socials}</div>
        <p class="micro contact-side-head">BASE</p>
        <p class="mono contact-loc">${esc(c.location)}</p>
      </div>
    </div>
  </section>

  <footer class="footer" aria-label="Footer">
    <div class="footer-log mono" aria-hidden="true">
      <p><span class="t-prompt">$</span> pipeline run --complete</p>
      <p class="footer-ok"><span class="sig">✓</span> 8/8 nodes executed — exit 0</p>
    </div>
    <p class="footer-tagline">${esc(content.profile.footerTagline ?? "")}</p>
    <div class="footer-grid">
      <nav class="footer-nav" aria-label="Footer">${content.navItems
        .map((n) => `<a href="${esc(n.href === "/" ? "#home" : "#" + n.href.replace(/^\//, ""))}">${esc(n.label)}</a>`)
        .join("")}</nav>
      <div class="footer-social">${socials}</div>
    </div>
    <div class="footer-base">
      <span class="micro">© ${new Date().getFullYear()} ${esc(content.profile.name)} — BREJ·OS v1.0</span>
      <button class="to-top mono" id="to-top" data-magnetic="0.35">RE·RUN ↑</button>
    </div>
  </footer>`
}

export function buildSections() {
  document.getElementById("main")!.innerHTML =
    hero() + identity() + projects() + experience() + skills() + metrics() + certificates() + contact()
}
