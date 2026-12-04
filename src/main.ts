import "@fontsource-variable/archivo/wdth.css";
import "@fontsource/ibm-plex-mono/400.css";
import "./styles/exhibition.css";
import "./styles/world.css";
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
  renderEvidenceTab,
  renderLabsTab,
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

const app = document.querySelector<HTMLDivElement>("#app")!;
app.innerHTML = `
<a class="skip" href="#open-catalog">Skip to the projects</a>
<main class="elsewhere mood-day" aria-label="Elsewhere, an interactive sky world by Brejesh Balakrishnan">
  <div class="sky-atmosphere" aria-hidden="true"></div>
  <div class="sky-sunset-layer" aria-hidden="true"></div>
  <div class="sky-evening-layer" aria-hidden="true"></div>
  <div class="sky-aurora-layer" aria-hidden="true"></div>
  <div class="sky-sun" aria-hidden="true"><span class="sun-crescent"></span></div>
  <div class="sky-stars" aria-hidden="true">${Array.from({ length: 56 }, (_, i) => `<i style="left:${(i * 37 + 11) % 100}%;top:${(i * 23 + 5) % 72}%;width:${i % 4 === 0 ? 3 : 2}px;height:${i % 4 === 0 ? 3 : 2}px;--twinkle-delay:${((i * 0.37) % 3.6).toFixed(2)}s"></i>`).join("")}</div>
  <div class="sky-grain" aria-hidden="true"></div>

  <div class="world-heading" aria-hidden="true">
    <h1>elsewhere<span>.</span></h1>
  </div>

  <button class="maker-mark" id="about" aria-label="About Brejesh Balakrishnan">
    <span class="maker-seal">b.</span>
    <span class="maker-copy">
      <strong>Brejesh Balakrishnan <i class="live-dot" aria-hidden="true"></i></strong>
      <small>AI Engineer · Agent Safety &amp; Evaluation</small>
    </span>
  </button>

  <div class="top-right-dock">
    <button id="open-palette" class="icon-pill" aria-label="Quick search (Ctrl+K)" title="Quick search (Ctrl+K)">
      ${icon("search")}
    </button>
    <button id="open-catalog" class="guide-button">
      ${icon("book")}
      <span>Field guide</span>
    </button>
  </div>

  <div id="world" data-destination="map" data-flight="docked" aria-label="Interactive 3D multi-biome sky world. Drag to orbit, Shift-drag or right-drag to pan, scroll to zoom, click ground to plant blooms, or click the airship to fly."></div>

  <div class="place-labels" aria-label="Islands in Elsewhere">
    ${places
      .map(
        (p, i) =>
          `<button class="place-label" data-place="${i}" aria-label="Visit ${p.name}: ${p.subtitle}" style="--place-color:${p.color}"><span class="pin-dot"><span class="pin-glyph" aria-hidden="true">${p.glyph}</span></span><span class="label-text">${esc(p.name)}</span></button>`,
      )
      .join("")}
  </div>

  <section id="island-bar" class="island-bar" aria-labelledby="room-title" hidden>
    <div class="island-bar-title">
      <span id="room-emblem" class="island-bar-glyph" aria-hidden="true">✦</span>
      <div>
        <h2 id="room-title" tabindex="-1"></h2>
        <span id="room-sub"></span>
      </div>
    </div>
    <div class="island-bar-actions">
      <button type="button" id="island-primary" class="bar-primary">Projects (3)</button>
      <button type="button" id="island-lab" class="bar-secondary" hidden>Try lab</button>
      <button type="button" id="room-contraption" class="bar-icon" aria-label="Trigger island contraption" title="Trigger island contraption">${icon("spark")}</button>
      <button type="button" id="leave-island" class="bar-secondary" aria-label="Back to full map">← Map</button>
    </div>
  </section>

  <div class="world-dock" role="toolbar" aria-label="World controls">
    <div class="dock-skies" role="group" aria-label="Sky mood">
      <button type="button" data-mood="day" aria-pressed="true" aria-label="Sunlit sky" title="Sunlit sky">☀</button>
      <button type="button" data-mood="sunset" aria-pressed="false" aria-label="Golden sunset" title="Golden sunset">◐</button>
      <button type="button" data-mood="evening" aria-pressed="false" aria-label="Starlit evening" title="Starlit evening">☾</button>
      <button type="button" data-mood="aurora" aria-pressed="false" aria-label="Aurora Borealis" title="Aurora Borealis">✦</button>
    </div>
    <button type="button" id="mobile-sky" class="dock-icon mobile-sky-btn" aria-label="Cycle sky mood (currently Sunlit)" title="Cycle sky mood">☀</button>
    <span class="dock-sep" aria-hidden="true"></span>
    <button id="ride" class="dock-pill" aria-pressed="false" title="Fly the airship (or press WASD)">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M6 8a6 6 0 0 1 12 0c0 4-4 8-4 8h-4S6 12 6 8Z M9 3c-2 5 1 13 1 13m5-13c2 5-1 13-1 13m-4 2h4v4h-4z"/></svg>
      <span>Fly</span>
    </button>
    <div id="flight-inline" class="flight-inline" hidden>
      <button type="button" id="hud-boost" class="dock-chip" title="Burner boost (Space)">Boost</button>
      <button type="button" id="hud-seed" class="dock-chip" title="Drop flower seed (F)">Drop seed</button>
    </div>
    <button id="plant" class="dock-icon" aria-label="Plant a flower" title="Plant a flower">✿</button>
    <button id="open-passport" class="dock-pill passport-trigger" aria-label="Open Wanderer's Passport (0 of 7 stamps)" title="Wanderer's Passport">
      <span aria-hidden="true">✦</span>
      <span id="stamp-count">0 / 7</span>
    </button>
    <span class="dock-sep" aria-hidden="true"></span>
    <button id="home" class="dock-icon" aria-label="Reset world view" title="Reset world view (H)">⌖</button>
    <button id="motion" class="dock-icon" aria-label="Pause motion" aria-pressed="false" title="Pause or resume motion">${icon("pause")}</button>
    <button id="sound" class="dock-icon" aria-label="Enable sound" aria-pressed="false" title="Toggle sound">${icon("soundOff")}</button>
    <button id="instructions" class="dock-icon" aria-label="Controls help" title="Controls">?</button>
  </div>

  <nav class="fallback-destinations" aria-label="Island destinations">
    ${places
      .map(
        (p, i) =>
          `<button type="button" data-fallback-place="${i}" style="--place-color:${p.color}"><span>${p.glyph}</span> ${esc(p.name)}</button>`,
      )
      .join("")}
  </nav>
</main>

<dialog id="catalog" aria-labelledby="catalog-title">
  <div class="catalog-shell">
    <div class="catalog-head">
      <span class="catalog-mark">ELSEWHERE / FIELD GUIDE</span>
      <button id="close" aria-label="Close field guide">${icon("close")}</button>
    </div>
    <div class="catalog-body">
      <aside class="catalog-index">
        <h2 id="catalog-title">Notes from<br>elsewhere.</h2>
        <p>AI agents, guardrails &amp; pre-registered evaluations.</p>
        <div class="tabs" role="group" aria-label="Field guide sections">
          <button data-tab="projects">Projects <span>15</span></button>
          <button data-tab="labs">Interactive labs <span>05</span></button>
          <button data-tab="evidence">Evidence &amp; misses <span>12</span></button>
          <button data-tab="experience">Career <span>06</span></button>
          <button data-tab="credentials">Credentials <span>10</span></button>
          <button data-tab="about">The person</button>
          <button data-tab="passport">Passport <span id="tab-stamp-count">0/7</span></button>
          <button data-tab="contact">Contact</button>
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
      <input id="palette-input" type="search" placeholder="Jump to an island, project, lab, sky, or contact..." autocomplete="off" aria-labelledby="palette-title" />
      <span id="palette-title" class="sr-only">Quick jump command palette</span>
      <button type="button" id="palette-close" aria-label="Close quick jump">ESC</button>
    </div>
    <div id="palette-results" class="palette-results" role="listbox"></div>
  </div>
</dialog>

<dialog id="welcome" aria-labelledby="welcome-title">
  <div class="welcome-paper">
    <div class="welcome-head-row">
      <h2 id="welcome-title">Controls</h2>
      <button type="button" id="close-welcome" class="icon-close" aria-label="Close controls">${icon("close")}</button>
    </div>
    <ul class="controls-list">
      <li><strong>Orbit, pan &amp; zoom</strong><span>Drag to orbit, <kbd>Shift</kbd>+drag or right-drag (or arrow keys) to pan, scroll to zoom. Press <kbd>H</kbd> to reset.</span></li>
      <li><strong>Step onto an island</strong><span>Click any island or pin to frame it, then click the landmark itself to run its contraption.</span></li>
      <li><strong>Fly the airship</strong><span>Click the balloon (or press <kbd>WASD</kbd>), <kbd>Space</kbd> to boost, <kbd>F</kbd> to drop flower seeds.</span></li>
      <li><strong>Plant &amp; skies</strong><span>Tap any grass to grow blooms. Press <kbd>M</kbd> to cycle skies, <kbd>Ctrl+K</kbd> to search.</span></li>
    </ul>
    <div class="welcome-actions">
      <button id="begin-wandering">Resume exploring</button>
      <button id="welcome-guide">Open Field Guide</button>
    </div>
  </div>
</dialog>
<div id="toast" role="status" aria-live="polite"></div>`;

const $ = <T extends HTMLElement = HTMLElement>(id: string) =>
  document.getElementById(id) as T;

let selectedProject = 0;
let activePlace = -1;
let projectFilterPlace = -1;
let activeLabId: LabId = "guardrail";
let sound = false;
let paused = matchMedia("(prefers-reduced-motion: reduce)").matches;
let skyMood: SkyMood = "day";
let world: ReturnType<typeof createWorld> | undefined;
let toastTimer = 0;
const visited = new Set<number>();

/** Used strictly for accessibility notices (e.g. reduced-motion flight explanation), never routine actions. */
function notice(text: string) {
  clearTimeout(toastTimer);
  const toast = $("toast");
  toast.textContent = text;
  toast.classList.add("show");
  toastTimer = window.setTimeout(() => toast.classList.remove("show"), 3600);
}

function syncHoverUI(index: number) {
  document
    .querySelectorAll<HTMLElement>("[data-place]")
    .forEach((el) =>
      el.classList.toggle("is-hovered", +el.dataset.place! === index),
    );
}

function stampPassport(index: number): boolean {
  const fresh = !visited.has(index);
  visited.add(index);

  document.querySelectorAll<HTMLElement>("[data-place]").forEach((b) => {
    const idx = +b.dataset.place!;
    b.classList.toggle("visited", visited.has(idx));
  });

  $("stamp-count").textContent = `${visited.size} / ${places.length}`;
  $("tab-stamp-count").textContent = `${visited.size}/${places.length}`;
  $("open-passport").setAttribute(
    "aria-label",
    `Open Wanderer's Passport (${visited.size} of ${places.length} stamps)`,
  );
  $("open-passport").classList.toggle(
    "complete",
    visited.size === places.length,
  );

  if (fresh) {
    $("open-passport").classList.remove("pulse");
    void $("open-passport").offsetWidth;
    $("open-passport").classList.add("pulse");

    if (visited.size === places.length) {
      world?.celebrate();
      audio.playCelebration();
    } else {
      audio.playIsland(index, true);
    }
  }
  return fresh;
}

function visit(index: number) {
  activePlace = index;
  const fresh = stampPassport(index);
  if (!fresh) audio.playIsland(index, false);

  document.querySelectorAll<HTMLElement>("[data-place]").forEach((b) => {
    b.setAttribute("aria-pressed", String(+b.dataset.place! === index));
  });

  world?.visit(index);
  showIslandBar(index);
}

function showIslandBar(index: number) {
  const place = places[index];
  const bar = $("island-bar");
  bar.hidden = false;
  bar.style.setProperty("--room-color", place.color);
  document.querySelector(".elsewhere")!.classList.add("inside-island");

  $("room-emblem").textContent = place.glyph;
  $("room-title").textContent = place.name;
  $("room-sub").textContent = place.subtitle;
  $("room-contraption").setAttribute("aria-label", place.contraptionLabel);
  $("room-contraption").setAttribute("title", place.contraptionLabel);

  const primary = $<HTMLButtonElement>("island-primary");
  const labBtn = $<HTMLButtonElement>("island-lab");

  if (index < 5) {
    primary.textContent = `Projects (${place.projects.length})`;
    primary.onclick = () => {
      projectFilterPlace = index;
      openCatalog("projects");
    };
    labBtn.hidden = !place.labId;
    if (place.labId) {
      labBtn.onclick = () => {
        activeLabId = place.labId as LabId;
        openCatalog("labs");
      };
    }
  } else if (index === 5) {
    primary.textContent = `Career (${archive.Experience.length})`;
    primary.onclick = () => openCatalog("experience");
    labBtn.hidden = true;
  } else {
    primary.textContent = `Credentials (${archive.Certificates.length})`;
    primary.onclick = () => openCatalog("credentials");
    labBtn.hidden = true;
  }

  if (!dialog.open) $("room-title").focus({ preventScroll: true });
}

function leaveRoom() {
  $("island-bar").hidden = true;
  document.querySelector(".elsewhere")!.classList.remove("inside-island");
  document
    .querySelectorAll<HTMLElement>("[data-place]")
    .forEach((b) => b.setAttribute("aria-pressed", "false"));
}

function leaveIsland() {
  const prev = activePlace;
  activePlace = -1;
  leaveRoom();
  world?.home();
  if (prev >= 0) {
    document
      .querySelector<HTMLButtonElement>(`[data-place="${prev}"]`)
      ?.focus();
  }
}

$("leave-island").onclick = leaveIsland;
$("room-contraption").onclick = () => {
  if (activePlace >= 0) world?.triggerContraption(activePlace);
};

// =========================================================================
// SKY MOODS
// =========================================================================
const MOOD_GLYPH: Record<SkyMood, { glyph: string; name: string }> = {
  day: { glyph: "☀", name: "Sunlit" },
  sunset: { glyph: "◐", name: "Sunset" },
  evening: { glyph: "☾", name: "Evening" },
  aurora: { glyph: "✦", name: "Aurora" },
};

function applySkyMood(mood: SkyMood, playTone = true) {
  skyMood = mood;
  world?.setMood(mood);
  const root = document.querySelector(".elsewhere")!;
  root.classList.remove(
    "mood-day",
    "mood-sunset",
    "mood-evening",
    "mood-aurora",
  );
  root.classList.add(`mood-${mood}`);
  root.classList.toggle("evening", mood === "evening" || mood === "aurora");

  document
    .querySelectorAll<HTMLButtonElement>("[data-mood]")
    .forEach((btn) =>
      btn.setAttribute("aria-pressed", String(btn.dataset.mood === mood)),
    );
  $("mobile-sky").textContent = MOOD_GLYPH[mood].glyph;
  $("mobile-sky").setAttribute(
    "aria-label",
    `Cycle sky mood (currently ${MOOD_GLYPH[mood].name})`,
  );

  if (playTone) audio.playMood(mood);
}

document.querySelectorAll<HTMLButtonElement>("[data-mood]").forEach((btn) => {
  btn.onclick = () => applySkyMood(btn.dataset.mood as SkyMood, true);
});
$("mobile-sky").onclick = () => {
  const nextMood =
    MOOD_ORDER[(MOOD_ORDER.indexOf(skyMood) + 1) % MOOD_ORDER.length];
  applySkyMood(nextMood, true);
};

// =========================================================================
// FIELD GUIDE DIALOG (Decoupled from 3D camera & passport state!)
// =========================================================================
const dialog = $<HTMLDialogElement>("catalog");
let returnFocus: HTMLElement | null = null;

function openCatalog(tab = "projects", projectIdx?: number) {
  if (!dialog.open) returnFocus = document.activeElement as HTMLElement;
  renderTab(tab, projectIdx);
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
$("open-catalog").onclick = () => {
  projectFilterPlace = -1;
  openCatalog("projects");
};
$("open-passport").onclick = () => openCatalog("passport");
$("about").onclick = () => openCatalog("about");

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
  b.onfocus = () => {
    world?.highlight(idx);
    syncHoverUI(idx);
  };
  b.onblur = () => {
    world?.highlight(-1);
    syncHoverUI(-1);
  };
});

document
  .querySelectorAll<HTMLButtonElement>("[data-fallback-place]")
  .forEach((b) => {
    const idx = +b.dataset.fallbackPlace!;
    b.onclick = () => visit(idx);
  });

document.querySelectorAll<HTMLButtonElement>("[data-tab]").forEach((b) => {
  b.onclick = () => {
    if (b.dataset.tab === "projects") projectFilterPlace = -1;
    audio.playPage();
    renderTab(b.dataset.tab!);
  };
});

// =========================================================================
// AIRSHIP FLIGHT, LIVE WASD PILOTING & DOCK CONTROLS
// =========================================================================
function syncRide() {
  const riding = world?.isRiding() ?? false;
  $("ride").setAttribute("aria-pressed", String(riding));
  $("ride").querySelector("span")!.textContent = riding ? "Land" : "Fly";
  document.querySelector(".elsewhere")!.classList.toggle("flying", riding);
  $("flight-inline").hidden = !riding;
}

$("ride").onclick = () => {
  const wasRiding = world?.isRiding() ?? false;
  if (paused && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
    paused = false;
    syncMotion();
  }
  const nowRiding = world?.ride() ?? false;
  if (nowRiding || wasRiding) {
    activePlace = -1;
    leaveRoom();
  }
  syncRide();
};

$("hud-boost").onclick = () => world?.boost();
$("hud-seed").onclick = () => world?.dropSeed();
$("plant").onclick = () => world?.plant();
$("home").onclick = () => leaveIsland();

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
  return [
    {
      group: "Field Guide",
      title: "All 15 Projects",
      sub: "Filterable index with evidence & limits",
      keywords: "projects index catalog all",
      run: () => {
        projectFilterPlace = -1;
        openCatalog("projects");
      },
    },
    {
      group: "Field Guide",
      title: "Interactive Benchmark Labs",
      sub: "Guardrails, 2.2 ms router, planners & SQL AST",
      keywords: "labs interactive sandbox demo test",
      run: () => openCatalog("labs"),
    },
    {
      group: "Field Guide",
      title: "Evidence & Published Misses",
      sub: "12 measured signals & 5 missed targets",
      keywords: "evidence misses stats benchmarks",
      run: () => openCatalog("evidence"),
    },
    {
      group: "Field Guide",
      title: "Contact, Resume PDF & vCard",
      sub: "Email, social profiles & downloadable calling card",
      keywords: "contact email vcard resume pdf Brejesh",
      run: () => openCatalog("contact"),
    },
    {
      group: "Atmosphere",
      title: "Aurora Borealis Sky",
      sub: "Midnight northern lights & shooting stars",
      keywords: "aurora night stars sky",
      run: () => {
        applySkyMood("aurora", true);
        world?.summonMeteors();
      },
    },
    {
      group: "Atmosphere",
      title: "Golden Sunset Sky",
      sub: "Warm amber dusk across the archipelago",
      keywords: "sunset dusk golden sky",
      run: () => applySkyMood("sunset", true),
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
        selectedProject = idx;
        openCatalog("projects", idx);
      },
    })),
  ];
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
// KEYBOARD CONTROLS & WASD AIRSHIP PILOTING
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
      activePlace = -1;
      leaveRoom();
      syncPilotFromKeys();
      syncRide();
    }
    return;
  }
  if (e.key === " ") {
    if (world?.isRiding()) {
      e.preventDefault();
      world.boost();
      return;
    }
    if (activePlace >= 0 && !(e.target instanceof HTMLButtonElement)) {
      e.preventDefault();
      world?.triggerContraption(activePlace);
      return;
    }
  }
  if (lower === "f" && world?.isRiding()) {
    e.preventDefault();
    world.dropSeed();
    return;
  }
  if (e.key.startsWith("Arrow") && !(e.target instanceof HTMLButtonElement)) {
    e.preventDefault();
    const step = 42;
    if (e.key === "ArrowLeft") world?.pan(step, 0);
    else if (e.key === "ArrowRight") world?.pan(-step, 0);
    else if (e.key === "ArrowUp") world?.pan(0, step);
    else if (e.key === "ArrowDown") world?.pan(0, -step);
    return;
  }
  if (lower === "m") {
    const nextMood =
      MOOD_ORDER[(MOOD_ORDER.indexOf(skyMood) + 1) % MOOD_ORDER.length];
    applySkyMood(nextMood, true);
  } else if (lower === "h" || e.key === "Escape") {
    leaveIsland();
  }
});

window.addEventListener("keyup", (e) => {
  const lower = e.key.toLowerCase();
  if (heldKeys.delete(lower)) syncPilotFromKeys();
});
window.addEventListener("blur", () => {
  if (heldKeys.size) {
    heldKeys.clear();
    syncPilotFromKeys();
  }
});

// =========================================================================
// COMPACT CONTROLS HELP DIALOG
// =========================================================================
const welcome = $<HTMLDialogElement>("welcome");
$("instructions").onclick = () => {
  welcome.showModal();
  world?.pause(true);
};
welcome.addEventListener("close", () => {
  world?.pause(dialog.open);
  $("instructions").focus();
});
welcome.addEventListener("click", (e) => {
  if (e.target === welcome) welcome.close();
});
$("close-welcome").onclick = () => welcome.close();
$("begin-wandering").onclick = () => welcome.close();
$("welcome-guide").onclick = () => {
  welcome.close();
  projectFilterPlace = -1;
  openCatalog("projects");
};

// =========================================================================
// FIELD GUIDE RENDERER (Projects, Dedicated Labs, Evidence, Passport, etc.)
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
    selectedProject = project;
    const p = projects[project];
    const pIdx = placeForProject(project);
    const place = places[pIdx >= 0 ? pIdx : 0];
    const callout = projectCallouts[p.id];
    const labId = labForProjectId(p.id);

    content.innerHTML = `<div class="dossier-topbar">
      <button class="back" id="back">${icon("prev")} Projects</button>
      <div class="dossier-top-actions">
        ${labId ? `<button type="button" class="try-lab-link" id="dossier-open-lab">⚡ Interactive lab</button>` : ""}
        <button type="button" class="fly-to-island" id="fly-to-island" style="--dossier-accent:${place.color}">${place.glyph} Visit ${esc(place.short)} in 3D ↗</button>
      </div>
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

    $("back").onclick = () => {
      renderTab("projects");
      content.focus();
    };
    if (labId) {
      $("dossier-open-lab").onclick = () => {
        activeLabId = labId;
        renderTab("labs");
        content.focus();
      };
    }
    $("fly-to-island").onclick = () => {
      returnFocus = null;
      closeCatalog();
      visit(pIdx >= 0 ? pIdx : 0);
    };
    $("prev-dossier").onclick = () => {
      const prevIdx = (project - 1 + projects.length) % projects.length;
      renderTab("projects", prevIdx);
      content.focus();
    };
    $("next-dossier").onclick = () => {
      const nextIdx = (project + 1) % projects.length;
      renderTab("projects", nextIdx);
      content.focus();
    };
    return;
  }

  if (tab === "projects") {
    const islandFilters = [
      { id: -1, label: "All 15" },
      ...places.slice(0, 5).map((p, idx) => ({ id: idx, label: p.short })),
    ];
    let activeFilter = projectFilterPlace;
    let queryText = "";

    content.innerHTML = `<h2>Fifteen measured experiments.</h2>
    <p class="intro">Agent guardrails, grounded RAG, deterministic routers, constraint planners and fine-tuned models, with both evidence and misses recorded.</p>
    <div class="filter-bar" role="group" aria-label="Filter projects by island">${islandFilters
      .map(
        (f) =>
          `<button class="filter-chip" data-filter="${f.id}" aria-pressed="${f.id === activeFilter}">${esc(f.label)}</button>`,
      )
      .join("")}</div>
    <label class="search">Find a project<input id="search" type="search" placeholder="Try guardrails, MCP, RAG, ONNX, TypeScript..." autocomplete="off"></label>
    <div id="project-list"></div>`;

    const list = $("project-list");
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
            selectedProject = +b.dataset.project!;
            renderTab("projects", selectedProject);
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
          projectFilterPlace = activeFilter;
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

  if (tab === "labs") {
    renderLabsTab(content, activeLabId, (islandIdx) => {
      returnFocus = null;
      closeCatalog();
      visit(islandIdx);
    });
    return;
  }

  if (tab === "evidence") {
    renderEvidenceTab(content, archive.ExperienceStats, esc, (projId) => {
      const idx = projects.findIndex((p) => p.id === projId);
      if (idx >= 0) {
        selectedProject = idx;
        renderTab("projects", idx);
      }
    });
    return;
  }

  if (tab === "passport") {
    const done = visited.size === places.length;
    content.innerHTML = `<h2>The Wanderer's Passport.</h2>
      <p class="intro">${done ? "All seven islands stamped! You can summon the Celestial Sky Whale anytime below." : `Visit islands in 3D or select any stamp below (${visited.size} of ${places.length} collected).`}</p>
      <div class="passport-grid">
        ${places
          .map(
            (p, i) => `
          <button type="button" class="passport-card ${visited.has(i) ? "is-stamped" : ""}" data-stamp="${i}" style="--place-color:${p.color}">
            <span class="pcard-glyph" aria-hidden="true">${p.glyph}</span>
            <div>
              <span class="folio">ISLAND 0${i + 1} ${visited.has(i) ? "· STAMPED" : ""}</span>
              <strong>${esc(p.name)}</strong>
              <small>${esc(p.subtitle)}</small>
            </div>
            <span class="pcard-go">Visit ↗</span>
          </button>`,
          )
          .join("")}
      </div>
      ${done ? `<div class="external-links"><button type="button" id="guide-whale" class="secondary-action">🐋 Summon the Sky Whale</button></div>` : ""}`;

    content.querySelectorAll<HTMLButtonElement>("[data-stamp]").forEach((b) => {
      b.onclick = () => {
        const idx = +b.dataset.stamp!;
        returnFocus = null;
        closeCatalog();
        visit(idx);
      };
    });
    const whaleBtn = content.querySelector<HTMLButtonElement>("#guide-whale");
    if (whaleBtn) {
      whaleBtn.onclick = () => {
        closeCatalog();
        world?.celebrate();
        audio.playCelebration();
      };
    }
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
            <span class="folio">CALLING CARD</span>
            <h2>Brejesh<br>Balakrishnan.</h2>
            <p class="cc-sub">AI Engineer · Agentic AI &amp; Evaluation · Bengaluru, India (IST)</p>
          </div>
        </div>
        <p class="standfirst">${esc(archive.Contact[0].availability)}</p>
        <a class="email" href="mailto:${esc(archive.Contact[0].email)}">${esc(archive.Contact[0].email)} ${icon("out")}</a>
        <div class="cc-actions">
          <a class="download-contact" href="${import.meta.env.BASE_URL}brejesh-balakrishnan.vcf" download="Brejesh-Balakrishnan.vcf">↓ Save calling card</a>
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
    "WebGL is unavailable on this device. Use the island buttons below or open the Field Guide to explore all 15 projects.";
}
$("world").addEventListener("webglcontextlost", worldUnavailable, true);

try {
  world = createWorld(
    $("world"),
    [...document.querySelectorAll<HTMLElement>(".place-label")],
    {
      visit,
      flybyStamp(placeIdx) {
        stampPassport(placeIdx);
      },
      message: notice,
      rideEnd: syncRide,
      hover: syncHoverUI,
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

function followHash() {
  const hash = location.hash.slice(1);
  const project = projects.findIndex((p) => p.id === hash);
  if (project >= 0) {
    selectedProject = project;
    openCatalog("projects", project);
  } else if (
    [
      "projects",
      "labs",
      "evidence",
      "passport",
      "about",
      "experience",
      "credentials",
      "contact",
    ].includes(hash)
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
