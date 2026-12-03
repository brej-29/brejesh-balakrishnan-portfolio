import "@fontsource-variable/archivo/wdth.css";
import "@fontsource/ibm-plex-mono/400.css";
import "./styles/exhibition.css";
import "./styles/world.css";
import gsap from "gsap";
import archive from "./content/exhibition.json";
import { createWorld } from "./exhibition/world";
import {
  places,
  placeForProject,
  projectCallouts,
  type SkyMood,
} from "./exhibition/places";
import { ElsewhereAudio } from "./exhibition/audio";
import {
  labForProjectId,
  mountInteractiveLab,
  renderEvidenceTab,
  type LabId,
} from "./exhibition/labs";

const projects = [...archive.Projects].sort((a, b) => +a.order - +b.order);
const profile = archive.Profile[0];
const audio = new ElsewhereAudio();

const esc = (s: unknown) =>
  String(s ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ]!,
  );
const split = (s: string) => s.split(";").filter(Boolean);
const icon = (name: string) => {
  const paths: Record<string, string> = {
    next: "M5 12h14m-6-6 6 6-6 6",
    prev: "M19 12H5m6-6-6 6 6 6",
    out: "M7 17 17 7M7 7h10v10",
    close: "m6 6 12 12M6 18 18 6",
    book: "M4 4h7v16H4zM13 4h7v16h-7",
    search: "M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zm9 16-4.35-4.35",
    spark: "m13 2-8 11h6l-1 9 9-12h-6z",
    play: "m9 5 10 7-10 7z",
    pause: "M8 5v14M16 5v14",
    sound: "M4 10h4l5-5v14l-5-5H4zM17 8q6 4 0 8",
    soundOff: "M4 10h4l5-5v14l-5-5H4zM17 9l5 6m0-6-5 6",
  };
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[name] || paths.out}"/></svg>`;
};
const link = (url: string | null, label: string) =>
  url && /^(https:\/\/|mailto:)/.test(url)
    ? `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(label)}${icon("out")}</a>`
    : "";

const MOOD_ORDER: SkyMood[] = ["day", "sunset", "evening", "aurora"];
const MOOD_META: Record<
  SkyMood,
  { label: string; glyph: string; toast: string; nextLabel: string }
> = {
  day: {
    label: "Sunlit",
    glyph: "☀",
    toast: "Sunlit afternoon over Elsewhere. Brass astrolabe and sky-bridges gleaming.",
    nextLabel: "Switch sky to Sunset",
  },
  sunset: {
    label: "Sunset",
    glyph: "◐",
    toast: "Golden dusk settles across the archipelago. Long amber shadows and warm brass.",
    nextLabel: "Switch sky to Evening",
  },
  evening: {
    label: "Evening",
    glyph: "☾",
    toast: "Lanterns, lighthouse beacon and golden fireflies are awake.",
    nextLabel: "Switch sky to Aurora",
  },
  aurora: {
    label: "Aurora",
    glyph: "✦",
    toast: "Midnight Aurora Borealis unfurled! Watch for shooting stars above the Observatory.",
    nextLabel: "Switch sky to Sunlit",
  },
};

const app = document.querySelector<HTMLDivElement>("#app")!;
app.innerHTML = `
<a class="skip" href="#open-catalog">Skip to the projects</a>
<main class="elsewhere mood-day" aria-label="Elsewhere, an interactive sky observatory by Brejesh Balakrishnan">
  <div class="sky-atmosphere" aria-hidden="true"></div>
  <div class="sky-sunset-layer" aria-hidden="true"></div>
  <div class="sky-evening-layer" aria-hidden="true"></div>
  <div class="sky-aurora-layer" aria-hidden="true"></div>
  <div class="sky-sun" aria-hidden="true"><span class="sun-crescent"></span></div>
  <div class="sky-stars" aria-hidden="true">${Array.from({ length: 56 }, (_, i) => `<i style="left:${(i * 37 + 11) % 100}%;top:${(i * 23 + 5) % 72}%;width:${i % 4 === 0 ? 3 : 2}px;height:${i % 4 === 0 ? 3 : 2}px;--twinkle-delay:${((i * 0.37) % 3.6).toFixed(2)}s"></i>`).join("")}</div>
  <div class="sky-grain" aria-hidden="true"></div>

  <div class="world-heading">
    <p>BREJESH BALAKRISHNAN · KINETIC OBSERVATORY</p>
    <h1>elsewhere<span>.</span></h1>
    <span class="welcome-line">AI agents, guardrails &amp; pre-registered evaluations.</span>
  </div>

  <button class="maker-mark" id="about" aria-label="About Brejesh Balakrishnan">
    <span class="maker-seal">b.</span>
    <span class="maker-copy">
      <strong>Brejesh Balakrishnan <i class="live-dot" aria-hidden="true"></i></strong>
      <small>AI Engineer · Agent Safety &amp; Evaluation</small>
    </span>
  </button>

  <div class="sky-switcher" role="group" aria-label="Atmosphere mood">
    <button type="button" data-mood="day" aria-pressed="true" title="Sunlit afternoon">☀<span>Sunlit</span></button>
    <button type="button" data-mood="sunset" aria-pressed="false" title="Golden sunset">◐<span>Sunset</span></button>
    <button type="button" data-mood="evening" aria-pressed="false" title="Starlit evening">☾<span>Evening</span></button>
    <button type="button" data-mood="aurora" aria-pressed="false" title="Midnight Aurora Borealis">✦<span>Aurora</span></button>
  </div>

  <div class="top-right-dock">
    <button id="open-palette" class="finder-pill" aria-label="Quick jump palette (Ctrl+K)" title="Quick jump to any island, project or sky mode (Ctrl+K)">
      ${icon("search")}
      <span>Explore</span>
      <kbd>⌘K</kbd>
    </button>
    <button id="open-catalog" class="guide-button">
      ${icon("book")}
      <span>Field guide<small>15 projects, ledger &amp; bio</small></span>
      ${icon("out")}
    </button>
  </div>

  <div class="world-extras">
    <button id="open-ledger" class="ledger-pill">✦ Evidence &amp; misses</button>
    <button id="instructions">How to wander</button>
    <button id="calling-card">Calling card ↗</button>
  </div>

  <div id="flight-hud" class="flight-hud" aria-live="polite" hidden>
    <span class="flight-dot" aria-hidden="true"></span>
    <span class="flight-label"><em id="flight-mode-tag">SCENIC TOUR</em> · OVER <strong id="flight-over">The Watchtower</strong></span>
    <span class="flight-track" aria-hidden="true"><i id="flight-fill"></i></span>
    <div class="flight-controls">
      <button type="button" id="hud-boost" title="Burner boost (Space)">🔥 Boost</button>
      <button type="button" id="hud-seed" title="Drop flower seed pod (F)">✿ Drop seed</button>
      <button type="button" id="hud-land-here" title="Visit island below">Step in ↗</button>
    </div>
  </div>

  <div id="world" data-destination="map" data-flight="docked" aria-label="Interactive 3D floating archipelago. Drag to orbit, scroll to zoom, or press WASD to fly the airship."></div>

  <div class="place-labels" aria-label="Places in Elsewhere">
    ${places
      .map(
        (p, i) =>
          `<button class="place-label" data-place="${i}" aria-label="Visit ${p.name}" style="--place-color:${p.color}"><span class="label-number">0${i + 1}</span><span class="label-text">${esc(p.name)}</span><span class="label-check" aria-hidden="true">✓</span><span class="label-arrow" aria-hidden="true">↗</span></button>`,
      )
      .join("")}
  </div>

  <div class="travel-note" aria-hidden="true">
    <span class="tiny-star">✳</span>
    <p>Drag to orbit · Scroll to zoom<br>Press <strong>WASD</strong> to fly the airship<br>Click grass to grow blooms</p>
  </div>

  <div class="world-tools" aria-label="Play with the world">
    <button id="ride" aria-pressed="false" title="Fly the striped airship (or press WASD)">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M6 8a6 6 0 0 1 12 0c0 4-4 8-4 8h-4S6 12 6 8Z M9 3c-2 5 1 13 1 13m5-13c2 5-1 13-1 13m-4 2h4v4h-4z"/></svg>
      <span>Fly airship</span>
    </button>
    <button id="plant" title="Plant a flower on the grass">✿<span>Plant joy</span></button>
    <button id="meteors" title="Launch shooting stars across the sky">☄<span>Meteors</span></button>
    <button id="daylight" class="sr-only-desktop" aria-pressed="false" aria-label="Make it evening">☾<span>Evening</span></button>
    <button id="home" aria-label="Reset world view" title="Reset world view (H)">⌖</button>
  </div>

  <aside class="passport" aria-label="Your travel passport">
    <div class="passport-head">
      <span>THE WANDERER'S PASSPORT</span>
      <span id="stamp-count">0 / 7</span>
    </div>
    <div class="passport-bar" aria-hidden="true"><i id="stamp-progress"></i></div>
    <div class="stamps">
      ${places
        .map(
          (p, i) =>
            `<button data-stamp="${i}" aria-label="Visit ${p.name}" title="${p.name} · ${p.subtitle}" style="--place-color:${p.color}"><span>${p.glyph}</span><small>0${i + 1}</small></button>`,
        )
        .join("")}
    </div>
    <div class="passport-foot">
      <p id="passport-note">Seven islands. Collect all stamps for a visitor.</p>
      <button type="button" id="summon-whale" class="whale-btn" hidden title="Summon the Sky Whale again">🐋 Whale</button>
    </div>
    <span class="wax-seal" aria-hidden="true">★</span>
  </aside>

  <section id="island-room" class="island-room" aria-labelledby="room-title" hidden>
    <div class="room-heading">
      <div class="room-identity">
        <span id="room-emblem" class="room-emblem" aria-hidden="true">✦</span>
        <div>
          <span id="room-kind">YOU ARE HERE</span>
          <h2 id="room-title" tabindex="-1"></h2>
        </div>
      </div>
      <div class="room-actions">
        <button type="button" id="room-contraption" class="contraption-btn" title="Trigger this island's 3D kinetic contraption">${icon("spark")}<span id="contraption-text">Pulse shield</span></button>
        <button type="button" id="room-lab-toggle" class="lab-toggle-btn" aria-expanded="false" hidden>🧪 Interactive lab</button>
        <button id="room-prev" class="room-nav" aria-label="Previous island" title="Previous island">${icon("prev")}</button>
        <button id="room-next" class="room-nav" aria-label="Next island" title="Next island">${icon("next")}</button>
        <button id="leave-island">← Map</button>
      </div>
    </div>
    <p id="room-note"></p>
    <div id="room-lab-drawer" class="room-lab-drawer" hidden></div>
    <div id="room-objects"></div>
  </section>

  <section class="postcard" aria-label="Discoveries at this destination">
    <div class="postcard-top">
      <span id="place-name">DISCOVERY TICKET</span>
      <span id="exhibit-number">01 / 15</span>
    </div>
    <div id="arrival" aria-live="polite">
      <p id="place-note">Measured agent, RAG and evaluation builds.</p>
      <button id="inspect">
        <span class="ticket-metric" id="project-metric"></span>
        <span id="project-title"></span>
        <span id="project-snippet" class="ticket-snippet"></span>
        <span class="open-note">Open field note &amp; lab ${icon("out")}</span>
      </button>
    </div>
    <p id="project-line" class="sr-only"></p>
    <span id="category" class="sr-only"></span>
    <div class="ticket-bottom">
      <button id="prev" aria-label="Previous project">${icon("prev")}</button>
      <div id="local-projects" aria-label="Projects at this place"></div>
      <button id="next" aria-label="Next project">${icon("next")}</button>
    </div>
  </section>

  <div class="world-footer">
    <span>IMAGINARY ARCHIPELAGO · MEASURED ENGINEERING</span>
    <div>
      <button id="motion" aria-label="Pause motion" aria-pressed="false" title="Pause or resume motion">${icon("pause")}</button>
      <button id="sound" aria-label="Enable sound" aria-pressed="false" title="Toggle synthesized chimes &amp; wind pad">${icon("soundOff")}</button>
      <span>Cloud202 · Bengaluru · Open code &amp; published misses.</span>
    </div>
  </div>
</main>

<dialog id="catalog" aria-labelledby="catalog-title">
  <div class="catalog-shell">
    <div class="catalog-head">
      <span class="catalog-mark">ELSEWHERE OBSERVATORY / FIELD GUIDE</span>
      <button id="close" aria-label="Close catalog">${icon("close")}</button>
    </div>
    <div class="catalog-body">
      <aside class="catalog-index">
        <h2 id="catalog-title">Notes from<br>elsewhere.</h2>
        <p>Real AI engineering.<br>Pass marks &amp; misses included.</p>
        <div class="tabs" role="group" aria-label="Catalog sections">
          <button data-tab="projects">The projects <span>15</span></button>
          <button data-tab="evidence">Evidence &amp; misses <span>12</span></button>
          <button data-tab="about">The person</button>
          <button data-tab="experience">The journey <span>06</span></button>
          <button data-tab="credentials">Credentials <span>10</span></button>
          <button data-tab="contact">Send a note</button>
        </div>
        <span class="index-footer">Brejesh Balakrishnan<br>AI Engineer · Cloud202</span>
      </aside>
      <div id="catalog-content" tabindex="-1"></div>
    </div>
  </div>
</dialog>

<dialog id="palette" aria-labelledby="palette-title">
  <div class="palette-shell">
    <div class="palette-top">
      ${icon("search")}
      <input id="palette-input" type="search" placeholder="Jump to an island, project, Aurora sky, airship, resume..." autocomplete="off" aria-labelledby="palette-title" />
      <span id="palette-title" class="sr-only">Quick jump command palette</span>
      <button type="button" id="palette-close" aria-label="Close quick jump">ESC</button>
    </div>
    <div id="palette-results" class="palette-results" role="listbox"></div>
  </div>
</dialog>

<dialog id="welcome" aria-labelledby="welcome-title">
  <div class="welcome-paper">
    <div class="airmail-band" aria-hidden="true"></div>
    <div class="welcome-top">
      <span class="welcome-stamp">✳ ELSEWHERE / OBSERVATORY GUIDE</span>
      <span class="welcome-meta">07 ISLANDS · 15 FIELD NOTES · 05 LIVE LABS</span>
    </div>
    <h2 id="welcome-title">A kinetic sky world.<br><em>Measured engineering inside.</em></h2>
    <p class="welcome-lead">Hi, I'm Brejesh, an AI engineer at Cloud202 working on agent governance and evaluation. Every island here pairs a playable contraption with real benchmarks, source links, and the thresholds that missed.</p>
    <ol class="welcome-grid">
      <li><span class="wg-icon" aria-hidden="true">✦</span><div><strong>Step onto any island</strong><span>Zoom in, fire its 3D contraption, and test interactive mini-labs.</span></div></li>
      <li><span class="wg-icon" aria-hidden="true">◎</span><div><strong>Pilot the airship (WASD)</strong><span>Take the scenic tour or steer freely with WASD, Space boost &amp; F seed drops.</span></div></li>
      <li><span class="wg-icon" aria-hidden="true">✦</span><div><strong>4 celestial skies</strong><span>Switch smoothly between Sunlit, Sunset, Evening &amp; Aurora Borealis.</span></div></li>
      <li><span class="wg-icon" aria-hidden="true">▤</span><div><strong>Evidence &amp; misses</strong><span>Inspect 12 measured signals and 5 published misses in the Field Guide.</span></div></li>
    </ol>
    <div class="welcome-tear" aria-hidden="true"></div>
    <div class="welcome-actions">
      <button id="begin-wandering">Back to the sky world ↗</button>
      <button id="welcome-guide">Open the Field Guide</button>
    </div>
    <p class="welcome-footnote">Tip: Press Ctrl+K (or /) anytime to teleport anywhere.</p>
  </div>
</dialog>
<div id="toast" role="status"></div>`;

const $ = <T extends HTMLElement = HTMLElement>(id: string) =>
  document.getElementById(id) as T;

let selected = 0;
let activePlace = -1;
let nearestFlightPlace = 0;
let sound = false;
let paused = matchMedia("(prefers-reduced-motion: reduce)").matches;
let skyMood: SkyMood = "day";
let world: ReturnType<typeof createWorld> | undefined;
let toastTimer = 0;
const visited = new Set<number>();

function message(text: string) {
  clearTimeout(toastTimer);
  const toast = $("toast");
  toast.textContent = text;
  toast.classList.add("show");
  toastTimer = window.setTimeout(() => toast.classList.remove("show"), 4600);
}

function syncHoverUI(index: number) {
  document
    .querySelectorAll<HTMLElement>("[data-place]")
    .forEach((el) =>
      el.classList.toggle("is-hovered", +el.dataset.place! === index),
    );
  document
    .querySelectorAll<HTMLElement>("[data-stamp]")
    .forEach((el) =>
      el.classList.toggle("is-hovered", +el.dataset.stamp! === index),
    );
}

function stampPassport(index: number, announceIfFresh = true): boolean {
  const fresh = !visited.has(index);
  visited.add(index);

  document.querySelectorAll<HTMLElement>("[data-place]").forEach((b) => {
    const idx = +b.dataset.place!;
    b.classList.toggle("visited", visited.has(idx));
  });
  document.querySelectorAll<HTMLElement>("[data-stamp]").forEach((b) => {
    const idx = +b.dataset.stamp!;
    b.classList.toggle("stamped", visited.has(idx));
    b.setAttribute(
      "aria-label",
      `${visited.has(idx) ? "Revisit" : "Visit"} ${places[idx].name}`,
    );
  });

  $("stamp-count").textContent = `${visited.size} / ${places.length}`;
  $("stamp-progress").style.width = `${(visited.size / places.length) * 100}%`;
  const completed = visited.size === places.length;
  document.querySelector(".passport")!.classList.toggle("complete", completed);
  $("summon-whale").hidden = !completed;

  if (fresh && announceIfFresh) {
    if (completed) {
      $("passport-note").textContent = "Officially, wonderfully lost.";
      message(
        "All 7 stamps collected! Look to the horizon: the Celestial Sky Whale has arrived.",
      );
      world?.celebrate();
      audio.playCelebration();
    } else {
      $("passport-note").textContent =
        `${places.length - visited.size} more ${visited.size === places.length - 1 ? "island" : "islands"} to complete your passport.`;
      message(`Passport stamped: ${places[index].name}.`);
      audio.playIsland(index, true);
    }
  }
  return fresh;
}

function visit(index: number, project?: number) {
  activePlace = index;
  const place = places[index];
  const fresh = stampPassport(index, true);
  if (!fresh) audio.playIsland(index, false);

  document.querySelectorAll<HTMLElement>("[data-place]").forEach((b) => {
    b.setAttribute("aria-pressed", String(+b.dataset.place! === index));
  });

  $("place-name").textContent = place.name;
  $("place-note").textContent = place.note;
  document
    .querySelector<HTMLElement>(".postcard")!
    .style.setProperty("--ticket-accent", place.color);
  document.querySelector(".elsewhere")!.classList.add("exploring");
  world?.visit(index);

  selected = project ?? place.projects[0] ?? selected;
  updateTicket();
  enterIsland(index);
}

function updateTicket() {
  const p = projects[selected];
  const callout = projectCallouts[p.id];
  $("project-title").textContent = p.title;
  $("project-metric").textContent = callout?.metric ?? p.tags.split(";")[0];
  $("project-snippet").textContent = callout?.detail ?? p.oneLine;
  $("project-line").textContent = p.oneLine;
  $("exhibit-number").textContent =
    `${String(selected + 1).padStart(2, "0")} / 15`;
  $("category").textContent = p.tags.split(";")[0];

  const ownerPlace = activePlace >= 0 ? activePlace : placeForProject(selected);
  const local =
    places[ownerPlace >= 0 && places[ownerPlace].projects.length ? ownerPlace : 0]
      .projects;
  $("local-projects").innerHTML = local
    .map(
      (n, i) =>
        `<button data-select="${n}" aria-pressed="${n === selected}" aria-label="Discover ${esc(projects[n].title)}"><span>${String(i + 1).padStart(2, "0")}</span></button>`,
    )
    .join("");
  $("local-projects")
    .querySelectorAll<HTMLButtonElement>("[data-select]")
    .forEach((b) => (b.onclick = () => select(+b.dataset.select!)));
}

function select(index: number) {
  const n = (index + projects.length) % projects.length;
  visit(placeForProject(n), n);
}

// =========================================================================
// SKY MOOD SWITCHER (4 Celestial Moods: Sunlit, Sunset, Evening, Aurora)
// =========================================================================
function applySkyMood(mood: SkyMood, announce = true) {
  skyMood = mood;
  world?.setMood(mood);
  const root = document.querySelector(".elsewhere")!;
  root.classList.remove("mood-day", "mood-sunset", "mood-evening", "mood-aurora");
  root.classList.add(`mood-${mood}`);
  const isDark = mood === "evening" || mood === "aurora";
  root.classList.toggle("evening", isDark);

  document
    .querySelectorAll<HTMLButtonElement>("[data-mood]")
    .forEach((btn) =>
      btn.setAttribute("aria-pressed", String(btn.dataset.mood === mood)),
    );

  // Keep #daylight accessible & deterministic for keyboard/screen-reader toggles
  $("daylight").setAttribute("aria-pressed", String(isDark));
  $("daylight").setAttribute(
    "aria-label",
    isDark ? "Make it afternoon" : "Make it evening",
  );
  $("daylight").innerHTML = `${isDark ? "☀" : "☾"}<span>${isDark ? "Afternoon" : "Evening"}</span>`;

  if (announce) {
    audio.playMood(mood);
    message(MOOD_META[mood].toast);
  }
}

document.querySelectorAll<HTMLButtonElement>("[data-mood]").forEach((btn) => {
  btn.onclick = () => applySkyMood(btn.dataset.mood as SkyMood, true);
});

$("daylight").onclick = () => {
  const isDark = skyMood === "evening" || skyMood === "aurora";
  applySkyMood(isDark ? "day" : "evening", true);
};

$("meteors").onclick = () => {
  if (skyMood === "day") applySkyMood("aurora", false);
  world?.summonMeteors();
  message("Seven golden meteors streaking across the observatory sky!");
};

$("summon-whale").onclick = () => {
  world?.celebrate();
  audio.playCelebration();
  message("The Celestial Sky Whale glides across the archipelago once more!");
};

// =========================================================================
// FIELD GUIDE DIALOG & INTERACTIVE TABS
// =========================================================================
const dialog = $<HTMLDialogElement>("catalog");
let returnFocus: HTMLElement | null = null;

function openCatalog(tab = "projects", project?: number) {
  if (!dialog.open) returnFocus = document.activeElement as HTMLElement;
  renderTab(tab, project);
  if (!dialog.open) dialog.showModal();
  world?.pause(true);
  document.body.classList.add("reading");
  $("catalog-content").scrollTop = 0;
  audio.playPage();
}
function closeCatalog() {
  dialog.close();
}
dialog.addEventListener("close", () => {
  world?.pause(false);
  document.body.classList.remove("reading");
  history.replaceState(null, "", location.pathname + location.search);
  returnFocus?.focus();
});
dialog.addEventListener("click", (e) => {
  if (e.target === dialog) closeCatalog();
});

$("close").onclick = closeCatalog;
$("open-catalog").onclick = () => openCatalog();
$("open-ledger").onclick = () => openCatalog("evidence");
$("about").onclick = () => openCatalog("about");
$("inspect").onclick = () => openCatalog("projects", selected);
$("prev").onclick = () => select(selected - 1);
$("next").onclick = () => select(selected + 1);

document.querySelectorAll<HTMLButtonElement>("[data-place]").forEach((b) => {
  const idx = +b.dataset.place!;
  b.onclick = () => visit(idx);
  b.onmouseenter = () => {
    world?.highlight(idx);
    syncHoverUI(idx);
  };
  b.onmouseleave = () => {
    world?.highlight(-1);
    syncHoverUI(-1);
  };
});
document.querySelectorAll<HTMLButtonElement>("[data-stamp]").forEach((b) => {
  const idx = +b.dataset.stamp!;
  b.onclick = () => visit(idx);
  b.onmouseenter = () => {
    world?.highlight(idx);
    syncHoverUI(idx);
  };
  b.onmouseleave = () => {
    world?.highlight(-1);
    syncHoverUI(-1);
  };
});
document.querySelectorAll<HTMLButtonElement>("[data-tab]").forEach((b) => {
  b.onclick = () => {
    audio.playPage();
    renderTab(b.dataset.tab!);
  };
});

// =========================================================================
// AIRSHIP FLIGHT, LIVE WASD PILOTING & HUD CONTROLS
// =========================================================================
function syncRide() {
  const riding = world?.isRiding() ?? false;
  $("ride").setAttribute("aria-pressed", String(riding));
  $("ride").querySelector("span")!.textContent = riding
    ? "Land airship"
    : "Fly airship";
  document.querySelector(".elsewhere")!.classList.toggle("flying", riding);
  $("flight-hud").hidden = !riding;
}

$("ride").onclick = () => {
  if (paused && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
    paused = false;
    syncMotion();
  }
  leaveRoom();
  world?.ride();
  syncRide();
};

$("hud-boost").onclick = () => {
  world?.boost();
  message("Burner boost! Roaring golden flame surge.");
};
$("hud-seed").onclick = () => {
  world?.dropSeed();
  message("Parachute seed pod away! Watch it bloom below.");
};
$("hud-land-here").onclick = () => {
  visit(nearestFlightPlace);
};

$("plant").onclick = () => {
  world?.plant();
};

$("home").onclick = () => {
  leaveIsland();
  message("Back overlooking the whole sky archipelago.");
};

function syncMotion() {
  $("motion").innerHTML = icon(paused ? "play" : "pause");
  $("motion").setAttribute(
    "aria-label",
    paused ? "Resume motion" : "Pause motion",
  );
  $("motion").setAttribute("aria-pressed", String(paused));
  world?.run(!paused);
}
$("motion").onclick = () => {
  paused = !paused;
  syncMotion();
};
matchMedia("(prefers-reduced-motion: reduce)").addEventListener(
  "change",
  (e) => {
    paused = e.matches;
    syncMotion();
  },
);

$("sound").onclick = () => {
  sound = !sound;
  audio.setEnabled(sound);
  $("sound").setAttribute("aria-pressed", String(sound));
  $("sound").setAttribute(
    "aria-label",
    sound ? "Disable sound" : "Enable sound",
  );
  $("sound").innerHTML = icon(sound ? "sound" : "soundOff");
};

// =========================================================================
// QUICK-JUMP COMMAND PALETTE (Ctrl+K / Cmd+K / /)
// =========================================================================
const paletteDialog = $<HTMLDialogElement>("palette");
const paletteInput = $<HTMLInputElement>("palette-input");
const paletteResults = $("palette-results");

interface PaletteItem {
  group: string;
  title: string;
  sub: string;
  keywords: string;
  run: () => void;
}

function getPaletteItems(): PaletteItem[] {
  const items: PaletteItem[] = [
    {
      group: "Sky & Actions",
      title: "Switch Sky to Midnight Aurora Borealis",
      sub: "Unfurl procedural GLSL northern lights & stars",
      keywords: "aurora night stars shader sky",
      run: () => applySkyMood("aurora", true),
    },
    {
      group: "Sky & Actions",
      title: "Switch Sky to Golden Sunset",
      sub: "Warm amber dusk across the islands",
      keywords: "sunset dusk golden sky",
      run: () => applySkyMood("sunset", true),
    },
    {
      group: "Sky & Actions",
      title: "Fly the Sky-Cruiser Airship",
      sub: "Take the scenic tour or steer freely with WASD",
      keywords: "airship balloon fly ride tour wasd",
      run: () => {
        leaveRoom();
        world?.ride();
        syncRide();
      },
    },
    {
      group: "Sky & Actions",
      title: "Launch Golden Meteor Shower",
      sub: "Streak seven shooting stars across Elsewhere",
      keywords: "meteor shooting stars observatory",
      run: () => {
        if (skyMood === "day") applySkyMood("aurora", false);
        world?.summonMeteors();
      },
    },
    {
      group: "Field Guide",
      title: "Evidence & Published Misses Ledger",
      sub: "12 measured signals & 5 thresholds that missed",
      keywords: "evidence misses benchmarks stats evaluation",
      run: () => openCatalog("evidence"),
    },
    {
      group: "Field Guide",
      title: "Calling Card, Email & Resume PDF",
      sub: "Download vCard, copy email or read resume",
      keywords: "contact email vcard resume pdf Brejesh",
      run: () => openCatalog("contact"),
    },
    ...places.map((p, idx) => ({
      group: "Islands",
      title: `${p.glyph} ${p.name}`,
      sub: p.subtitle,
      keywords: `${p.name} ${p.subtitle} island 0${idx + 1}`,
      run: () => visit(idx),
    })),
    ...projects.map((p, idx) => ({
      group: "Projects",
      title: p.title,
      sub: projectCallouts[p.id]?.metric ?? p.oneLine,
      keywords: `${p.title} ${p.tags} ${p.stack} ${p.oneLine}`,
      run: () => {
        select(idx);
        openCatalog("projects", idx);
      },
    })),
  ];
  return items;
}

let paletteActiveIdx = 0;
let filteredPalette: PaletteItem[] = [];

function renderPaletteList(q: string) {
  const all = getPaletteItems();
  const norm = q.trim().toLowerCase();
  filteredPalette = norm
    ? all.filter((it) =>
        `${it.title} ${it.sub} ${it.keywords}`.toLowerCase().includes(norm),
      )
    : all.slice(0, 14);
  paletteActiveIdx = 0;

  if (!filteredPalette.length) {
    paletteResults.innerHTML = `<p class="palette-empty">No matches. Try "Aurora", "GovBench", "Mozhi", or "Watchtower".</p>`;
    return;
  }
  paletteResults.innerHTML = filteredPalette
    .map(
      (it, i) => `
      <button type="button" class="palette-item ${i === paletteActiveIdx ? "is-active" : ""}" data-pidx="${i}" role="option" aria-selected="${i === paletteActiveIdx}">
        <div>
          <span class="palette-group">${esc(it.group)}</span>
          <strong>${esc(it.title)}</strong>
        </div>
        <small>${esc(it.sub)}</small>
      </button>`,
    )
    .join("");
  paletteResults
    .querySelectorAll<HTMLButtonElement>(".palette-item")
    .forEach((btn) => {
      btn.onclick = () => {
        const chosen = filteredPalette[+btn.dataset.pidx!];
        paletteDialog.close();
        chosen?.run();
      };
    });
}

function openPalette() {
  if (!paletteDialog.open) {
    returnFocus = document.activeElement as HTMLElement;
    paletteInput.value = "";
    renderPaletteList("");
    paletteDialog.showModal();
    paletteInput.focus();
  }
}
paletteDialog.addEventListener("close", () => {
  if (!dialog.open) returnFocus?.focus();
});
paletteDialog.addEventListener("click", (e) => {
  if (e.target === paletteDialog) paletteDialog.close();
});
$("open-palette").onclick = openPalette;
$("palette-close").onclick = () => paletteDialog.close();
paletteInput.oninput = () => renderPaletteList(paletteInput.value);
paletteInput.addEventListener("keydown", (e) => {
  if (!filteredPalette.length) return;
  if (e.key === "ArrowDown") {
    e.preventDefault();
    paletteActiveIdx = (paletteActiveIdx + 1) % filteredPalette.length;
  } else if (e.key === "ArrowUp") {
    e.preventDefault();
    paletteActiveIdx =
      (paletteActiveIdx - 1 + filteredPalette.length) % filteredPalette.length;
  } else if (e.key === "Enter") {
    e.preventDefault();
    const chosen = filteredPalette[paletteActiveIdx];
    paletteDialog.close();
    chosen?.run();
    return;
  } else {
    return;
  }
  paletteResults
    .querySelectorAll<HTMLElement>(".palette-item")
    .forEach((el, idx) => {
      el.classList.toggle("is-active", idx === paletteActiveIdx);
      el.setAttribute("aria-selected", String(idx === paletteActiveIdx));
      if (idx === paletteActiveIdx) el.scrollIntoView({ block: "nearest" });
    });
});

// =========================================================================
// KEYBOARD NAVIGATION + LIVE WASD AIRSHIP PILOTING
// =========================================================================
const heldKeys = new Set<string>();
function syncPilotFromKeys() {
  const fwd = (heldKeys.has("w") ? 1 : 0) - (heldKeys.has("s") ? 1 : 0);
  const right = (heldKeys.has("d") ? 1 : 0) - (heldKeys.has("a") ? 1 : 0);
  world?.pilot(fwd, right);
}

window.addEventListener("keydown", (e) => {
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
    e.preventDefault();
    if (paletteDialog.open) paletteDialog.close();
    else openPalette();
    return;
  }
  if (
    dialog.open ||
    paletteDialog.open ||
    $<HTMLDialogElement>("welcome").open ||
    e.altKey ||
    e.ctrlKey ||
    e.metaKey ||
    e.target instanceof HTMLInputElement ||
    e.target instanceof HTMLTextAreaElement
  )
    return;

  const lower = e.key.toLowerCase();
  if (e.key === "/") {
    e.preventDefault();
    openPalette();
    return;
  }
  if (["w", "a", "s", "d"].includes(lower)) {
    if (!heldKeys.has(lower)) {
      heldKeys.add(lower);
      leaveRoom();
      syncPilotFromKeys();
      syncRide();
    }
    return;
  }
  if (e.key === " " && world?.isRiding()) {
    e.preventDefault();
    world.boost();
    return;
  }
  if (lower === "f" && world?.isRiding()) {
    e.preventDefault();
    world.dropSeed();
    message("Parachute seed pod dropped!");
    return;
  }
  if (e.key === "ArrowRight") {
    e.preventDefault();
    select(selected + 1);
  } else if (e.key === "ArrowLeft") {
    e.preventDefault();
    select(selected - 1);
  } else if (lower === "m") {
    const nextMood =
      MOOD_ORDER[(MOOD_ORDER.indexOf(skyMood) + 1) % MOOD_ORDER.length];
    applySkyMood(nextMood, true);
  } else if (lower === "h" || e.key === "Escape") {
    leaveIsland();
  }
});

window.addEventListener("keyup", (e) => {
  const lower = e.key.toLowerCase();
  if (heldKeys.delete(lower)) {
    syncPilotFromKeys();
  }
});
window.addEventListener("blur", () => {
  if (heldKeys.size) {
    heldKeys.clear();
    syncPilotFromKeys();
  }
});

// =========================================================================
// ISLAND DIORAMA SHELF + CONTRAPTION & INTERACTIVE LAB DRAWER
// =========================================================================
function leaveRoom() {
  $("island-room").hidden = true;
  $("room-lab-drawer").hidden = true;
  $("room-lab-toggle").setAttribute("aria-expanded", "false");
  document.querySelector(".elsewhere")!.classList.remove("inside-island");
}
function leaveIsland() {
  leaveRoom();
  world?.home();
  document
    .querySelector<HTMLButtonElement>(
      `[data-stamp="${Math.max(0, activePlace)}"]`,
    )
    ?.focus();
}
$("leave-island").onclick = leaveIsland;
$("room-prev").onclick = () =>
  visit((activePlace - 1 + places.length) % places.length);
$("room-next").onclick = () => visit((activePlace + 1) % places.length);
$("room-contraption").onclick = () => {
  if (activePlace >= 0) world?.triggerContraption(activePlace);
};

$("room-lab-toggle").onclick = () => {
  const drawer = $("room-lab-drawer");
  const open = drawer.hidden;
  drawer.hidden = !open;
  $("room-lab-toggle").setAttribute("aria-expanded", String(open));
  if (open && activePlace >= 0 && places[activePlace].labId) {
    mountInteractiveLab(drawer, places[activePlace].labId as LabId);
    audio.playPage();
  }
};

function enterIsland(index: number) {
  const place = places[index];
  const room = $("island-room");
  room.hidden = false;
  $("room-lab-drawer").hidden = true;
  $("room-lab-toggle").setAttribute("aria-expanded", "false");
  $("room-lab-toggle").hidden = !place.labId;
  $("contraption-text").textContent = place.contraptionLabel;

  document.querySelector(".elsewhere")!.classList.add("inside-island");
  room.style.setProperty("--room-color", place.color);
  $("room-emblem").textContent = place.glyph;
  $("room-title").textContent = place.name;
  $("room-note").textContent = `${place.note} · ${place.subtitle}.`;
  $("room-kind").textContent =
    index < 5
      ? `ISLAND 0${index + 1} · OPEN A FIELD NOTE OR PULSE CONTRAPTION`
      : index === 5
        ? `ISLAND 06 · SIX CHAPTERS OF ENGINEERING`
        : `ISLAND 07 · COLLECTION OF MILESTONES`;

  const objects = $("room-objects");
  if (index < 5) {
    objects.innerHTML = place.projects
      .map((n, i) => {
        const proj = projects[n];
        const callout = projectCallouts[proj.id];
        const chips = split(proj.tags)
          .slice(0, 2)
          .map((t) => `<span class="mini-chip">${esc(t)}</span>`)
          .join("");
        return `<button class="room-object" data-note="${n}">
          <div class="object-top">
            <span class="object-number">FIELD NOTE 0${i + 1}</span>
            <span class="object-symbol" aria-hidden="true">${place.glyph}</span>
          </div>
          <strong>${esc(proj.title)}</strong>
          ${callout ? `<span class="object-metric">${esc(callout.metric)}</span>` : ""}
          <small>${esc(proj.oneLine)}</small>
          <div class="object-chips">${chips}</div>
          <span class="object-open">Open note &amp; lab <em>↗</em></span>
        </button>`;
      })
      .join("");
    objects.querySelectorAll<HTMLButtonElement>("[data-note]").forEach(
      (b) =>
        (b.onclick = () => {
          selected = +b.dataset.note!;
          updateTicket();
          openCatalog("projects", selected);
        }),
    );
  } else if (index === 5) {
    objects.innerHTML = archive.Experience.map(
      (e, i) =>
        `<button class="room-object journey-ticket" data-stop="${i}"><div class="object-top"><span class="object-number">STOP 0${i + 1} / ${esc(e.dates)}</span><span class="object-symbol" aria-hidden="true">↝</span></div><strong>${esc(e.company)}</strong><small>${esc(e.role)}</small><span class="object-open">Open this chapter <em>↗</em></span></button>`,
    ).join("");
    objects.querySelectorAll<HTMLButtonElement>("[data-stop]").forEach(
      (b) =>
        (b.onclick = () => {
          openCatalog("experience");
          $("catalog-content")
            .querySelectorAll(".history-entry")
            [+b.dataset.stop!]?.scrollIntoView({ block: "start" });
        }),
    );
  } else {
    objects.innerHTML = archive.Certificates.map(
      (c, i) =>
        `<button class="room-object medal-note" data-medal="${i}"><div class="object-top"><span class="object-number">${esc(c.issuer)}</span><span class="object-symbol" aria-hidden="true">✧</span></div><strong>${esc(c.title)}</strong><small>${esc(c.date)}</small><span class="object-open">Inspect the milestone <em>↗</em></span></button>`,
    ).join("");
    objects.querySelectorAll<HTMLButtonElement>("[data-medal]").forEach(
      (b) =>
        (b.onclick = () => {
          openCatalog("credentials");
          $("catalog-content")
            .querySelectorAll(".credential")
            [+b.dataset.medal!]?.scrollIntoView({ block: "start" });
        }),
    );
  }
  objects.scrollLeft = 0;

  if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
    gsap.fromTo(
      room,
      { y: 22, opacity: 0 },
      { y: 0, opacity: 1, duration: 0.32, ease: "power3.out", overwrite: true },
    );
    gsap.fromTo(
      objects.querySelectorAll(".room-object"),
      { y: 12, opacity: 0 },
      {
        y: 0,
        opacity: 1,
        duration: 0.28,
        stagger: 0.045,
        ease: "power2.out",
        overwrite: true,
      },
    );
  }
  if (!dialog.open) $("room-title").focus({ preventScroll: true });
}

// =========================================================================
// WELCOME GUIDE (Non-blocking on arrival! Opens anytime via "How to wander")
// =========================================================================
const welcome = $<HTMLDialogElement>("welcome");
function showInstructions() {
  welcome.showModal();
  world?.pause(true);
}
welcome.addEventListener("close", () => {
  world?.pause(dialog.open);
  $("instructions").focus();
});
welcome.addEventListener("click", (e) => {
  if (e.target === welcome) welcome.close();
});
$("instructions").onclick = showInstructions;
$("begin-wandering").onclick = () => welcome.close();
$("welcome-guide").onclick = () => {
  welcome.close();
  openCatalog();
};
$("calling-card").onclick = () => openCatalog("contact");

// =========================================================================
// FIELD GUIDE RENDERER (Projects + Interactive Labs, Evidence, Bio, Career)
// =========================================================================
function renderTab(tab: string, project?: number) {
  const content = $("catalog-content");
  content.scrollTop = 0;
  document
    .querySelectorAll<HTMLButtonElement>("[data-tab]")
    .forEach((b) =>
      b.setAttribute("aria-pressed", String(b.dataset.tab === tab)),
    );
  history.replaceState(
    null,
    "",
    `#${project !== undefined ? projects[project].id : tab}`,
  );

  if (tab === "projects" && project !== undefined) {
    const p = projects[project];
    const pIdx = placeForProject(project);
    const place = places[pIdx >= 0 ? pIdx : 0];
    const callout = projectCallouts[p.id];
    const labId = labForProjectId(p.id);

    content.innerHTML = `<div class="dossier-topbar">
      <button class="back" id="back">${icon("prev")} All 15 projects</button>
      <button class="fly-to-island" id="fly-to-island" style="--dossier-accent:${place.color}">${place.glyph} Visit ${esc(place.short)} in 3D ↗</button>
    </div>
    <article class="dossier" style="--dossier-accent:${place.color}">
      <div class="dossier-meta">
        <span class="folio">FIELD NOTE ${String(project + 1).padStart(2, "0")} / ${esc(p.date)}</span>
        <span class="island-pill">${place.glyph} ${esc(place.name)}</span>
        ${callout ? `<span class="dossier-metric-pill">${esc(callout.metric)}</span>` : ""}
      </div>
      <h2>${esc(p.title)}</h2>
      <p class="standfirst">${esc(p.oneLine)}</p>
      <div class="external-links">${link(p.github, "Source code")}${link(p.demo, project === 0 ? "Benchmark data" : "Live project")}</div>
      <h3>What I built</h3>
      <p>${esc(p.description)}</p>
      <h3>Evidence &amp; limitations</h3>
      <ul class="evidence">${split(p.highlights)
        .map((v) => `<li>${esc(v)}</li>`)
        .join("")}</ul>
      ${labId ? `<div id="dossier-lab-slot" class="dossier-lab-slot"></div>` : ""}
      <h3>Materials</h3>
      <div class="material-pills">${split(p.stack)
        .map((s) => `<span>${esc(s)}</span>`)
        .join("")}</div>
      <div class="dossier-end">
        <button id="prev-dossier">${icon("prev")} Previous</button>
        <span>Keep the miss in the write-up.</span>
        <button id="next-dossier">Next project ${icon("next")}</button>
      </div>
    </article>`;

    if (labId) {
      mountInteractiveLab($("dossier-lab-slot"), labId);
    }
    $("back").onclick = () => {
      renderTab("projects");
      content.focus();
    };
    $("fly-to-island").onclick = () => {
      closeCatalog();
      visit(pIdx >= 0 ? pIdx : 0, project);
    };
    $("prev-dossier").onclick = () => {
      select(project - 1);
      renderTab("projects", selected);
      content.focus();
    };
    $("next-dossier").onclick = () => {
      select(project + 1);
      renderTab("projects", selected);
      content.focus();
    };
    return;
  }

  if (tab === "projects") {
    const islandFilters = [
      { id: -1, label: "All 15" },
      ...places.slice(0, 5).map((p, idx) => ({ id: idx, label: p.short })),
    ];
    content.innerHTML = `<h2>Fifteen measured experiments.</h2>
    <p class="intro">Agent guardrails, grounded RAG, deterministic routers, constraint planners and fine-tuned models, with both evidence and misses recorded.</p>
    <div class="filter-bar" role="group" aria-label="Filter projects by island">${islandFilters
      .map(
        (f) =>
          `<button class="filter-chip" data-filter="${f.id}" aria-pressed="${f.id === -1}">${esc(f.label)}</button>`,
      )
      .join("")}</div>
    <label class="search">Find a project<input id="search" type="search" placeholder="Try guardrails, MCP, RAG, ONNX, TypeScript..." autocomplete="off"></label>
    <div id="project-list"></div>
    <p class="sculpture-note">The islands are imaginary. Every metric, confidence interval and limitation comes from the project's test suite.</p>`;

    const list = $("project-list");
    let activeFilter = -1;
    let queryText = "";

    const draw = () => {
      const found = projects
        .map((p, i) => ({ p, i, placeIdx: placeForProject(i) }))
        .filter(({ p, placeIdx }) => {
          if (activeFilter >= 0 && placeIdx !== activeFilter) return false;
          if (!queryText) return true;
          return `${p.title} ${p.tags} ${p.stack} ${p.description}`
            .toLowerCase()
            .includes(queryText.toLowerCase());
        });
      list.innerHTML = found.length
        ? found
            .map(({ p, i, placeIdx }) => {
              const pl = places[placeIdx >= 0 ? placeIdx : 0];
              const callout = projectCallouts[p.id];
              return `<button class="project-row" data-project="${i}" style="--row-accent:${pl.color}">
                <span class="row-num">${String(i + 1).padStart(2, "0")}</span>
                <span class="row-body">
                  <strong>${esc(p.title)}</strong>
                  <small><i class="row-dot"></i>${esc(pl.short)} · ${esc(p.tags.split(";").slice(0, 2).join(" / "))}</small>
                </span>
                ${callout ? `<span class="row-metric">${esc(callout.metric)}</span>` : ""}
                ${icon("out")}
              </button>`;
            })
            .join("")
        : '<p class="empty">No matching projects. Try a project name or a technology.</p>';
      list.querySelectorAll<HTMLButtonElement>("[data-project]").forEach(
        (b) =>
          (b.onclick = () => {
            select(+b.dataset.project!);
            renderTab("projects", selected);
            content.focus();
          }),
      );
    };
    draw();
    content
      .querySelectorAll<HTMLButtonElement>("[data-filter]")
      .forEach((btn) => {
        btn.onclick = () => {
          activeFilter = +btn.dataset.filter!;
          content
            .querySelectorAll<HTMLButtonElement>("[data-filter]")
            .forEach((b) =>
              b.setAttribute(
                "aria-pressed",
                String(+b.dataset.filter! === activeFilter),
              ),
            );
          draw();
        };
      });
    $<HTMLInputElement>("search").oninput = (e) => {
      queryText = (e.target as HTMLInputElement).value;
      draw();
    };
    return;
  }

  if (tab === "evidence") {
    renderEvidenceTab(content, archive.ExperienceStats, esc, (projId) => {
      const idx = projects.findIndex((p) => p.id === projId);
      if (idx >= 0) {
        select(idx);
        renderTab("projects", idx);
      }
    });
    return;
  }

  if (tab === "about") {
    content.innerHTML = `<article class="dossier">
      <span class="folio">THE ENGINEER BEHIND THE ARCHIPELAGO</span>
      <h2>I build AI agents.<br>Then I try to break them.</h2>
      <p class="standfirst">I'm Brejesh Balakrishnan, an AI Engineer based in Bengaluru.</p>
      <div class="status-pill"><span class="status-dot" aria-hidden="true"></span>${esc(profile.statusText)}</div>
      ${split(profile.summaryBullets)
        .map((s) => `<p>${esc(s)}</p>`)
        .join("")}
      <blockquote>Write the pass marks first.<br>Publish the results that missed.</blockquote>
      <h3>Beyond the benchmark</h3>
      <p>Tamil and Malayalam are my first languages, which is why Mozhi carries a five-step respect meter. I love chess, anime, and mechanical instruments with visible craft. At College of Engineering Guindy I ran hands-on robotics and ML workshops, built a fine-tuned BERT complaint router for Kurukshetra '23, and organized Life Pot through NSS, placing 200+ earthen water pots across campus for stray animals and birds.</p>
      <h3>Education</h3>
      <div class="edu-card"><strong>B.E. Electronics and Communication Engineering</strong><span>College of Engineering Guindy, Anna University, Chennai</span><small>2020 to 2024 · CGPA 8.54/10</small></div>
      <h3>Tools I work with</h3>
      ${[...new Set(archive.Skills.map((s) => s.category))]
        .map(
          (c, i) =>
            `<details${i === 0 ? " open" : ""}><summary>${esc(c)}</summary><div class="material-pills">${archive.Skills.filter(
              (s) => s.category === c,
            )
              .map((s) => `<span>${esc(s.name)}</span>`)
              .join("")}</div></details>`,
        )
        .join("")}
      <div class="external-links"><a href="${import.meta.env.BASE_URL}resume.pdf" target="_blank" rel="noopener">Read my resume ${icon("out")}</a></div>
    </article>`;
    return;
  }

  if (tab === "experience") {
    content.innerHTML = `<h2>Field history.</h2>
    <p class="intro">Six chapters of production engineering, agent governance and applied ML.</p>
    <div class="timeline">${archive.Experience.map(
      (e) =>
        `<article class="history-entry"><span class="folio">${esc(e.dates)}</span><h3>${esc(e.company)}</h3><p class="role">${esc(e.role)} · ${esc(e.location)}</p><ul>${split(
          e.bullets,
        )
          .map((b) => `<li>${esc(b)}</li>`)
          .join("")}</ul><div class="material-pills">${split(e.techStack)
          .map((s) => `<span>${esc(s)}</span>`)
          .join("")}</div></article>`,
    ).join("")}</div>`;
    return;
  }

  if (tab === "credentials") {
    content.innerHTML = `<h2>Continuing to learn.</h2>
    <p class="intro">Training, partner accreditations and certifications. Credential links are included where supplied.</p>
    <div class="credentials-grid">${archive.Certificates.map(
      (c) =>
        `<article class="credential"><span class="cred-crest" aria-hidden="true">✧</span><span class="folio">${esc(c.date)} / ${esc(c.issuer)}</span><h3>${esc(c.title)}</h3>${link(c.credentialUrl, "View credential")}</article>`,
    ).join("")}</div>`;
    return;
  }

  if (tab === "contact") {
    content.innerHTML = `<article class="dossier contact">
      <div class="calling-card-frame">
        <div class="cc-head">
          <span class="cc-seal" aria-hidden="true">b.</span>
          <div>
            <span class="folio">A CALLING CARD FROM ELSEWHERE</span>
            <h2>Brejesh<br>Balakrishnan.</h2>
            <p class="cc-sub">AI Engineer · Agentic AI &amp; Evaluation · Bengaluru, India (IST)</p>
          </div>
        </div>
        <p class="standfirst">${esc(archive.Contact[0].availability)}</p>
        <a class="email" href="mailto:${esc(archive.Contact[0].email)}">${esc(archive.Contact[0].email)} ${icon("out")}</a>
        <div class="cc-actions">
          <a class="download-contact" href="${import.meta.env.BASE_URL}brejesh-balakrishnan.vcf" download="Brejesh-Balakrishnan.vcf">↓ Save my calling card</a>
          <button id="copy-email" class="secondary-action">Copy email address</button>
          <a class="resume-link secondary-action" href="${import.meta.env.BASE_URL}resume.pdf" target="_blank" rel="noopener">Read my resume ${icon("out")}</a>
        </div>
        <p id="copy-status" role="status"></p>
        <div class="external-links">${archive.SocialLinks.filter(
          (s) => s.name !== "Email",
        )
          .map((s) => link(s.url, s.name))
          .join("")}</div>
      </div>
    </article>`;
    $("copy-email").onclick = async () => {
      try {
        await navigator.clipboard.writeText(archive.Contact[0].email);
        $("copy-status").textContent = "Email address copied.";
      } catch {
        $("copy-status").textContent =
          "Select the email address above to copy it.";
      }
    };
  }
}

function worldUnavailable() {
  document.querySelector(".elsewhere")!.classList.add("unavailable");
  sound = false;
  audio.setEnabled(false);
  $("world").classList.add("lost");
  $("world").dataset.error =
    "The 3D observatory needs WebGL. Every project, measured signal and note remains open in the Field Guide and Passport.";
}
$("world").addEventListener("webglcontextlost", worldUnavailable, true);
updateTicket();

try {
  world = createWorld(
    $("world"),
    [...document.querySelectorAll<HTMLElement>(".place-label")],
    {
      visit,
      flybyStamp(placeIdx) {
        stampPassport(placeIdx, true);
      },
      message,
      rideEnd: syncRide,
      hover: syncHoverUI,
      flightTick(progress, nearestIdx, mode) {
        nearestFlightPlace = nearestIdx;
        $("flight-mode-tag").textContent =
          mode === "piloting" ? "PILOTING (WASD)" : "SCENIC TOUR";
        $("flight-over").textContent = places[nearestIdx].name;
        $("flight-fill").style.width = `${Math.round(progress * 100)}%`;
      },
      sfx(kind) {
        if (kind === "bloom") audio.playBloom();
        else if (kind === "train") audio.playTrainWhistle();
        else if (kind === "pip") audio.playPip();
        else if (kind === "mail") audio.playMail();
        else if (kind === "balloon-up") audio.playBalloon(true);
        else if (kind === "balloon-down") audio.playBalloon(false);
        else if (kind === "boost") audio.playBoost();
        else if (kind === "contraption") audio.playContraption();
        else if (kind === "meteor") audio.playMeteor();
        else if (kind === "hover") audio.playHover();
      },
    },
  );
  syncMotion();
} catch {
  worldUnavailable();
}

// Non-blocking crisp entrance animation on first arrival!
if (!location.hash && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
  gsap.fromTo(
    [".maker-mark", ".top-right-dock", ".world-extras", ".passport", ".postcard", ".world-tools"],
    { y: 14, opacity: 0 },
    {
      y: 0,
      opacity: 1,
      duration: 0.55,
      stagger: 0.055,
      ease: "power3.out",
      clearProps: "transform,opacity",
    },
  );
}

function followHash() {
  const hash = location.hash.slice(1);
  const project = projects.findIndex((p) => p.id === hash);
  if (project >= 0) {
    select(project);
    openCatalog("projects", project);
  } else if (
    ["projects", "evidence", "about", "experience", "credentials", "contact"].includes(
      hash,
    )
  )
    openCatalog(hash);
  else if (dialog.open) closeCatalog();
}
followHash();
window.addEventListener("hashchange", followHash);
window.addEventListener(
  "pagehide",
  (e) => {
    if (!e.persisted) {
      world?.dispose();
      audio.dispose();
      clearTimeout(toastTimer);
    }
  },
  { once: true },
);
