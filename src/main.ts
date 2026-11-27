import "@fontsource-variable/archivo/wdth.css";
import "@fontsource/ibm-plex-mono/400.css";
import "./styles/exhibition.css";
import "./styles/world.css";
import gsap from "gsap";
import archive from "./content/exhibition.json";
import { createWorld } from "./exhibition/world";
import { places, placeForProject } from "./exhibition/places";
import { ElsewhereAudio } from "./exhibition/audio";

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
    expand: "m8 3 4 4 4-4M12 7v10m-4 4 4-4 4 4",
    play: "m9 5 10 7-10 7z",
    pause: "M8 5v14M16 5v14",
    sound: "M4 10h4l5-5v14l-5-5H4zM17 8q6 4 0 8",
    soundOff: "M4 10h4l5-5v14l-5-5H4zM17 9l5 6m0-6-5 6",
  };
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[name] || paths.out}"/></svg>`;
};
const link = (url: string | null, label: string) =>
  url && /^(https:\/\/|mailto:)/.test(url)
    ? `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(label)}${icon("out")}</a>`
    : "";

const app = document.querySelector<HTMLDivElement>("#app")!;
app.innerHTML = `
<a class="skip" href="#open-catalog">Skip to the projects</a>
<main class="elsewhere" aria-label="Elsewhere, a little world by Brejesh Balakrishnan">
  <div class="sky-atmosphere" aria-hidden="true"></div>
  <div class="sky-sun" aria-hidden="true"><span class="sun-crescent"></span></div>
  <div class="sky-stars" aria-hidden="true">${Array.from({ length: 48 }, (_, i) => `<i style="left:${(i * 37 + 11) % 100}%;top:${(i * 23 + 5) % 74}%;width:${i % 4 === 0 ? 3 : 2}px;height:${i % 4 === 0 ? 3 : 2}px;--twinkle-delay:${((i * 0.37) % 3.6).toFixed(2)}s"></i>`).join("")}</div>
  <div class="sky-grain" aria-hidden="true"></div>

  <div class="world-heading">
    <p>A SMALL WORLD OF WHAT IF</p>
    <h1>elsewhere<span>.</span></h1>
    <span class="welcome-line">No deadlines here. Just a few delightful detours.</span>
  </div>

  <button class="maker-mark" id="about" aria-label="About Brejesh Balakrishnan">
    <span class="maker-seal">b.</span>
    <span>A world by<br><strong>Brejesh Balakrishnan</strong></span>
  </button>

  <button id="open-catalog" class="guide-button">
    ${icon("book")}
    <span>Field guide<small>15 projects, person &amp; more</small></span>
    ${icon("out")}
  </button>

  <div class="world-extras">
    <button id="instructions">How to wander</button>
    <button id="calling-card">Calling card ↗</button>
  </div>

  <div id="flight-hud" class="flight-hud" aria-live="polite" hidden>
    <span class="flight-dot" aria-hidden="true"></span>
    <span class="flight-label">AIRBORNE · PASSING OVER <strong id="flight-over">The Watchtower</strong></span>
    <span class="flight-track" aria-hidden="true"><i id="flight-fill"></i></span>
  </div>

  <div id="world" aria-label="Interactive floating islands. Drag to look around. Use the destination buttons to explore."></div>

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
    <p>Drag to orbit. Click grass to plant.<br>Pick any island to step inside.</p>
  </div>

  <div class="world-tools" aria-label="Play with the world">
    <button id="ride" aria-pressed="false" title="Take a balloon ride">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" aria-hidden="true"><path d="M6 8a6 6 0 0 1 12 0c0 4-4 8-4 8h-4S6 12 6 8Z M9 3c-2 5 1 13 1 13m5-13c2 5-1 13-1 13m-4 2h4v4h-4z"/></svg>
      <span>Take a ride</span>
    </button>
    <button id="plant" title="Plant a flower">✿<span>Plant a little joy</span></button>
    <button id="daylight" aria-pressed="false" aria-label="Make it evening">☾<span>Evening</span></button>
    <button id="home" aria-label="Reset world view" title="Reset world view">⌖</button>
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
            `<button data-stamp="${i}" aria-label="Visit ${p.name}" title="${p.name} — ${p.subtitle}" style="--place-color:${p.color}"><span>${p.glyph}</span><small>0${i + 1}</small></button>`,
        )
        .join("")}
    </div>
    <p id="passport-note">Seven places. No wrong turns.</p>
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
        <button id="room-prev" class="room-nav" aria-label="Previous island" title="Previous island">${icon("prev")}</button>
        <button id="room-next" class="room-nav" aria-label="Next island" title="Next island">${icon("next")}</button>
        <button id="leave-island">← Back to the map</button>
      </div>
    </div>
    <p id="room-note"></p>
    <div id="room-objects"></div>
  </section>

  <section class="postcard" aria-label="Discoveries at this destination">
    <div class="postcard-top">
      <span id="place-name">A TICKET TO ANYWHERE</span>
      <span id="exhibit-number">01 / 15</span>
    </div>
    <div id="arrival" aria-live="polite">
      <p id="place-note">A few curious things are waiting to be found.</p>
      <button id="inspect">
        <span id="project-title"></span>
        <span class="open-note">Open field note ${icon("out")}</span>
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
    <span>IMAGINARY PLACES. REAL CURIOSITY.</span>
    <div>
      <button id="motion" aria-label="Pause motion" aria-pressed="false">${icon("pause")}</button>
      <button id="sound" aria-label="Enable sound" aria-pressed="false">${icon("sound")}</button>
      <span>Made for the long way round.</span>
    </div>
  </div>
</main>

<dialog id="catalog" aria-labelledby="catalog-title">
  <div class="catalog-shell">
    <div class="catalog-head">
      <span class="catalog-mark">ELSEWHERE POST OFFICE / FIELD GUIDE</span>
      <button id="close" aria-label="Close catalog">${icon("close")}</button>
    </div>
    <div class="catalog-body">
      <aside class="catalog-index">
        <h2 id="catalog-title">Notes from<br>elsewhere.</h2>
        <p>Real engineering.<br>Evidence &amp; misses included.</p>
        <div class="tabs" role="group" aria-label="Catalog sections">
          <button data-tab="projects">The projects <span>15</span></button>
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

<dialog id="welcome" aria-labelledby="welcome-title">
  <div class="welcome-paper">
    <div class="airmail-band" aria-hidden="true"></div>
    <div class="welcome-top">
      <span class="welcome-stamp">✳ ELSEWHERE / BOARDING PASS</span>
      <span class="welcome-meta">07 ISLANDS · 15 FIELD NOTES</span>
    </div>
    <h2 id="welcome-title">A little world.<br><em>A few lovely detours.</em></h2>
    <p class="welcome-lead">Welcome. I'm Brejesh, an AI engineer. These seven floating islands hold the experiments I've built, the places I've worked, and the things I'm still learning.</p>
    <ol class="welcome-grid">
      <li><span class="wg-icon" aria-hidden="true">✦</span><div><strong>Pick an island</strong><span>Step inside to open project notes, journey stops or credentials.</span></div></li>
      <li><span class="wg-icon" aria-hidden="true">◎</span><div><strong>Take a balloon ride</strong><span>Lift off for a slow scenic lap. Land whenever you like.</span></div></li>
      <li><span class="wg-icon" aria-hidden="true">✿</span><div><strong>Plant a little joy</strong><span>Click any grass or the flower button to grow colorful blooms.</span></div></li>
      <li><span class="wg-icon" aria-hidden="true">☾</span><div><strong>Try evening &amp; 7 stamps</strong><span>Watch fireflies &amp; lamps wake up. Collect all 7 stamps for a surprise.</span></div></li>
    </ol>
    <div class="welcome-tear" aria-hidden="true"></div>
    <div class="welcome-actions">
      <button id="begin-wandering">Let's wander ↗</button>
      <button id="welcome-guide">Go straight to the field guide</button>
    </div>
    <p class="welcome-footnote">Everything is also in the Field Guide. My calling card has contact links and a downloadable vCard.</p>
  </div>
</dialog>
<div id="toast" role="status"></div>`;

const $ = <T extends HTMLElement = HTMLElement>(id: string) =>
  document.getElementById(id) as T;

let selected = 0;
let activePlace = -1;
let sound = false;
let paused = matchMedia("(prefers-reduced-motion: reduce)").matches;
let evening = false;
let world: ReturnType<typeof createWorld> | undefined;
let toastTimer = 0;
const visited = new Set<number>();

function message(text: string) {
  clearTimeout(toastTimer);
  const toast = $("toast");
  toast.textContent = text;
  toast.classList.add("show");
  toastTimer = window.setTimeout(() => toast.classList.remove("show"), 5000);
}

function syncHoverUI(index: number) {
  document
    .querySelectorAll<HTMLElement>("[data-place]")
    .forEach((el) => el.classList.toggle("is-hovered", +el.dataset.place! === index));
  document
    .querySelectorAll<HTMLElement>("[data-stamp]")
    .forEach((el) => el.classList.toggle("is-hovered", +el.dataset.stamp! === index));
}

function visit(index: number, project?: number) {
  activePlace = index;
  const place = places[index];
  const fresh = !visited.has(index);
  visited.add(index);

  document.querySelectorAll<HTMLElement>("[data-place]").forEach((b) => {
    const idx = +b.dataset.place!;
    b.setAttribute("aria-pressed", String(idx === index));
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
  document
    .querySelector(".passport")!
    .classList.toggle("complete", visited.size === places.length);

  $("place-name").textContent = place.name;
  $("place-note").textContent = place.note;
  document
    .querySelector<HTMLElement>(".postcard")!
    .style.setProperty("--ticket-accent", place.color);
  document.querySelector(".elsewhere")!.classList.add("exploring");
  world?.visit(index);

  if (fresh) {
    if (visited.size === places.length) {
      $("passport-note").textContent = "Officially, wonderfully lost.";
      message(
        "Seven stamps. One very curious soul. Look up: someone is coming to say hello.",
      );
      world?.celebrate();
      audio.playCelebration();
    } else {
      $("passport-note").textContent =
        `${places.length - visited.size} more ${visited.size === places.length - 1 ? "place" : "places"} to get a little lost.`;
      message(`Passport stamped: ${place.name}.`);
      audio.playIsland(index, true);
    }
  } else {
    audio.playIsland(index, false);
  }

  selected = project ?? place.projects[0] ?? selected;
  updateTicket();
  enterIsland(index);
}

function updateTicket() {
  const p = projects[selected];
  $("project-title").textContent = p.title;
  $("project-line").textContent = p.oneLine;
  $("exhibit-number").textContent =
    `${String(selected + 1).padStart(2, "0")} / 15`;
  $("category").textContent = p.tags.split(";")[0];
  const local = places[activePlace < 0 ? 0 : activePlace].projects;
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

const dialog = $<HTMLDialogElement>("catalog");
let returnFocus: HTMLElement | null = null;
function openCatalog(tab = "projects", project?: number) {
  if (!dialog.open) returnFocus = document.activeElement as HTMLElement;
  renderTab(tab, project);
  if (!dialog.open) dialog.showModal();
  world?.pause(true);
  document.body.classList.add("reading");
  $("catalog-content").scrollTop = 0;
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
document
  .querySelectorAll<HTMLButtonElement>("[data-tab]")
  .forEach((b) => (b.onclick = () => renderTab(b.dataset.tab!)));

function syncRide() {
  const riding = world?.isRiding() ?? false;
  $("ride").setAttribute("aria-pressed", String(riding));
  $("ride").querySelector("span")!.textContent = riding
    ? "Land the balloon"
    : "Take a ride";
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

$("plant").onclick = () => {
  world?.plant();
};

$("home").onclick = () => {
  leaveIsland();
  message("Back where the wandering began.");
};

$("daylight").onclick = () => {
  evening = !evening;
  world?.night(evening);
  document.querySelector(".elsewhere")!.classList.toggle("evening", evening);
  $("daylight").setAttribute("aria-pressed", String(evening));
  $("daylight").setAttribute(
    "aria-label",
    evening ? "Make it afternoon" : "Make it evening",
  );
  $("daylight").innerHTML =
    `${evening ? "☀" : "☾"}<span>${evening ? "Afternoon" : "Evening"}</span>`;
  audio.playEvening(evening);
  message(
    evening
      ? "The lamps & fireflies are awake. Stay as long as you like."
      : "Another lovely afternoon in nowhere in particular.",
  );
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

window.addEventListener("keydown", (e) => {
  if (
    dialog.open ||
    $<HTMLDialogElement>("welcome").open ||
    e.altKey ||
    e.ctrlKey ||
    e.metaKey ||
    e.target instanceof HTMLInputElement
  )
    return;
  if (e.key === "ArrowRight") {
    e.preventDefault();
    select(selected + 1);
  }
  if (e.key === "ArrowLeft") {
    e.preventDefault();
    select(selected - 1);
  }
  if (e.key.toLowerCase() === "h" || e.key === "Escape") leaveIsland();
});

function leaveRoom() {
  $("island-room").hidden = true;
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

function enterIsland(index: number) {
  const place = places[index];
  const room = $("island-room");
  room.hidden = false;
  document.querySelector(".elsewhere")!.classList.add("inside-island");
  room.style.setProperty("--room-color", place.color);
  $("room-emblem").textContent = place.glyph;
  $("room-title").textContent = place.name;
  $("room-note").textContent = `${place.note} — ${place.subtitle}.`;
  $("room-kind").textContent =
    index < 5
      ? `ISLAND 0${index + 1} · OPEN A FIELD NOTE`
      : index === 5
        ? `ISLAND 06 · TICKETS FROM THE JOURNEY`
        : `ISLAND 07 · COLLECTION OF MILESTONES`;

  const objects = $("room-objects");
  if (index < 5) {
    objects.innerHTML = place.projects
      .map((n, i) => {
        const proj = projects[n];
        const chips = split(proj.tags)
          .slice(0, 2)
          .map((t) => `<span class="mini-chip">${esc(t)}</span>`)
          .join("");
        return `<button class="room-object" data-note="${n}"><div class="object-top"><span class="object-number">FIELD NOTE 0${i + 1}</span><span class="object-symbol" aria-hidden="true">${place.glyph}</span></div><strong>${esc(proj.title)}</strong><small>${esc(proj.oneLine)}</small><div class="object-chips">${chips}</div><span class="object-open">Open the note <em>↗</em></span></button>`;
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
      { y: 24, opacity: 0 },
      { y: 0, opacity: 1, duration: 0.36, ease: "power3.out", overwrite: true },
    );
    gsap.fromTo(
      objects.querySelectorAll(".room-object"),
      { y: 14, opacity: 0 },
      {
        y: 0,
        opacity: 1,
        duration: 0.32,
        stagger: 0.05,
        ease: "power2.out",
        overwrite: true,
      },
    );
  }
  if (!dialog.open) $("room-title").focus({ preventScroll: true });
}

const welcome = $<HTMLDialogElement>("welcome");
function showInstructions() {
  welcome.showModal();
  world?.pause(true);
}
welcome.addEventListener("close", () => {
  world?.pause(dialog.open);
  $("instructions").focus();
  if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
    gsap.fromTo(
      [".passport", ".postcard", ".world-tools"],
      { y: 16, opacity: 0 },
      {
        y: 0,
        opacity: 1,
        duration: 0.5,
        stagger: 0.08,
        ease: "power3.out",
        clearProps: "transform,opacity",
      },
    );
  }
});
$("instructions").onclick = showInstructions;
$("begin-wandering").onclick = () => welcome.close();
$("welcome-guide").onclick = () => {
  welcome.close();
  openCatalog();
};
$("calling-card").onclick = () => openCatalog("contact");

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
    content.innerHTML = `<button class="back" id="back">${icon("prev")} All 15 projects</button>
    <article class="dossier" style="--dossier-accent:${place.color}">
      <div class="dossier-meta">
        <span class="folio">FIELD NOTE ${String(project + 1).padStart(2, "0")} / ${esc(p.date)}</span>
        <span class="island-pill">${place.glyph} ${esc(place.name)}</span>
      </div>
      <h2>${esc(p.title)}</h2>
      <p class="standfirst">${esc(p.oneLine)}</p>
      <div class="external-links">${link(p.github, "Source code")}${link(p.demo, project === 0 ? "Benchmark data" : "Visit project")}</div>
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
    content.innerHTML = `<h2>Fifteen little what-ifs.</h2>
    <p class="intro">Fifteen projects. Their methods, measured results, and the parts that didn't hold up.</p>
    <div class="filter-bar" role="group" aria-label="Filter projects by island">${islandFilters
      .map(
        (f) =>
          `<button class="filter-chip" data-filter="${f.id}" aria-pressed="${f.id === -1}">${esc(f.label)}</button>`,
      )
      .join("")}</div>
    <label class="search">Find a project<input id="search" type="search" placeholder="Try guardrails, RAG, TypeScript…" autocomplete="off"></label>
    <div id="project-list"></div>
    <p class="sculpture-note">The places are imaginary. The projects, evidence and limitations are real.</p>`;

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
              return `<button class="project-row" data-project="${i}" style="--row-accent:${pl.color}"><span class="row-num">${String(i + 1).padStart(2, "0")}</span><span class="row-body"><strong>${esc(p.title)}</strong><small><i class="row-dot"></i>${esc(pl.short)} · ${esc(p.tags.split(";").slice(0, 2).join(" / "))}</small></span>${icon("out")}</button>`;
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
    content.querySelectorAll<HTMLButtonElement>("[data-filter]").forEach((btn) => {
      btn.onclick = () => {
        activeFilter = +btn.dataset.filter!;
        content
          .querySelectorAll<HTMLButtonElement>("[data-filter]")
          .forEach((b) =>
            b.setAttribute("aria-pressed", String(+b.dataset.filter! === activeFilter)),
          );
        draw();
      };
    });
    $<HTMLInputElement>("search").oninput = (e) => {
      queryText = (e.target as HTMLInputElement).value;
      draw();
    };
  }

  if (tab === "about")
    content.innerHTML = `<article class="dossier">
      <span class="folio">THE PERSON BEHIND THE ARCHIPELAGO</span>
      <h2>I make things.<br>Then I measure.</h2>
      <p class="standfirst">I'm Brejesh, an AI engineer in Bengaluru.</p>
      <div class="status-pill"><span class="status-dot" aria-hidden="true"></span>${esc(profile.statusText)}</div>
      ${split(profile.summaryBullets)
        .map((s) => `<p>${esc(s)}</p>`)
        .join("")}
      <blockquote>Write the pass marks first.<br>Publish the results that missed.</blockquote>
      <h3>Outside the benchmark</h3>
      <p>Tamil and Malayalam are my first languages. I like chess, anime, and instruments with a satisfying amount of mechanical detail. Some of those interests became Mozhi, Kindred and Gambit Realms.</p>
      <h3>Education</h3>
      <div class="edu-card"><strong>B.E. Electronics and Communication Engineering</strong><span>College of Engineering Guindy, Anna University</span><small>2020 to 2024 · CGPA 8.54/10</small></div>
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

  if (tab === "experience")
    content.innerHTML = `<h2>Field history.</h2>
    <p class="intro">The work behind the experiments.</p>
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

  if (tab === "credentials")
    content.innerHTML = `<h2>Continuing to learn.</h2>
    <p class="intro">Training, accreditations and certifications. Credential links are included where supplied.</p>
    <div class="credentials-grid">${archive.Certificates.map(
      (c) =>
        `<article class="credential"><span class="cred-crest" aria-hidden="true">✧</span><span class="folio">${esc(c.date)} / ${esc(c.issuer)}</span><h3>${esc(c.title)}</h3>${link(c.credentialUrl, "View credential")}</article>`,
    ).join("")}</div>`;

  if (tab === "contact") {
    content.innerHTML = `<article class="dossier contact">
      <div class="calling-card-frame">
        <div class="cc-head">
          <span class="cc-seal" aria-hidden="true">b.</span>
          <div>
            <span class="folio">A CALLING CARD FROM ELSEWHERE</span>
            <h2>Brejesh<br>Balakrishnan.</h2>
            <p class="cc-sub">AI Engineer · Bengaluru, India · IST</p>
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
    "The little world needs WebGL. Every discovery is still in the field guide. Pick a passport stamp to explore.";
}
$("world").addEventListener("webglcontextlost", worldUnavailable, true);
updateTicket();

try {
  world = createWorld(
    $("world"),
    [...document.querySelectorAll<HTMLElement>(".place-label")],
    {
      visit,
      message,
      rideEnd: syncRide,
      hover: syncHoverUI,
      flightTick(progress, nearestIdx) {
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
        else if (kind === "hover") audio.playHover();
      },
    },
  );
  syncMotion();
} catch {
  worldUnavailable();
}

function followHash() {
  const hash = location.hash.slice(1),
    project = projects.findIndex((p) => p.id === hash);
  if (project >= 0) {
    select(project);
    openCatalog("projects", project);
  } else if (
    ["projects", "about", "experience", "credentials", "contact"].includes(hash)
  )
    openCatalog(hash);
  else if (dialog.open) closeCatalog();
}
followHash();
if (!location.hash) showInstructions();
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
