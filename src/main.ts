import "@fontsource-variable/archivo/wdth.css";
import "@fontsource/ibm-plex-mono/400.css";
import "./styles/exhibition.css";
import "./styles/world.css";
import archive from "./content/exhibition.json";
import { createWorld } from "./exhibition/world";
import { places, placeForProject } from "./exhibition/places";

const projects = [...archive.Projects].sort((a, b) => +a.order - +b.order);
const profile = archive.Profile[0];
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
  };
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true">${name === "play" ? `<path d="${paths[name]}"/>` : `<path d="${paths[name] || paths.out}"/>`}</svg>`;
};
const link = (url: string | null, label: string) =>
  url && /^(https:\/\/|mailto:)/.test(url)
    ? `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(label)}${icon("out")}</a>`
    : "";
const app = document.querySelector<HTMLDivElement>("#app")!;
app.innerHTML = `
<a class="skip" href="#open-catalog">Skip to the projects</a>
<main class="elsewhere" aria-label="Elsewhere, a little world by Brejesh Balakrishnan">
  <div class="sky-sun" aria-hidden="true"></div><div class="sky-stars" aria-hidden="true">${Array.from({ length: 42 }, (_, i) => `<i style="left:${(i * 37 + 11) % 100}%;top:${(i * 23 + 7) % 78}%;width:${i % 3 === 0 ? 3 : 2}px;height:${i % 3 === 0 ? 3 : 2}px"></i>`).join("")}</div><div class="sky-grain" aria-hidden="true"></div>
  <div class="world-heading"><p>A SMALL WORLD OF WHAT IF</p><h1>elsewhere<span>.</span></h1><span class="welcome-line">No deadlines here. Just a few delightful detours.</span></div>
  <button class="maker-mark" id="about"><span class="maker-seal">b.</span><span>A world by<br><strong>Brejesh Balakrishnan</strong></span></button>
  <button id="open-catalog" class="guide-button">${icon("book")}<span>Field guide<small>Projects, person & more</small></span>${icon("out")}</button>
  <div id="world" aria-label="Interactive floating islands. Drag to look around. Use the destination buttons to explore."></div>
  <div class="place-labels" aria-label="Places in Elsewhere">${places.map((p, i) => `<button class="place-label" data-place="${i}" aria-label="Visit ${p.name}" style="--place-color:${p.color}"><span class="label-number">0${i + 1}</span><span>${esc(p.name)}</span><span class="label-arrow">↗</span></button>`).join("")}</div>
  <div class="travel-note"><span class="tiny-star">✳</span><p>Drag to wander.<br>Pick a place to begin.</p></div>
  <div class="world-tools" aria-label="Play with the world">
    <button id="ride" aria-pressed="false" title="Take a balloon ride"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" aria-hidden="true"><path d="M6 8a6 6 0 0 1 12 0c0 4-4 8-4 8h-4S6 12 6 8Z M9 3c-2 5 1 13 1 13m5-13c2 5-1 13-1 13m-4 2h4v4h-4z"/></svg><span>Take a ride</span></button>
    <button id="plant" title="Plant a flower">✿<span>Plant a little joy</span></button>
    <button id="daylight" aria-pressed="false" aria-label="Make it evening">☾<span>Evening</span></button>
    <button id="home" aria-label="Reset world view" title="Reset world view">⌖</button>
  </div>
  <aside class="passport" aria-label="Your travel passport"><div><span>THE WANDERER'S PASSPORT</span><span id="stamp-count">0 / 5</span></div><div class="stamps">${places.map((p, i) => `<button data-stamp="${i}" aria-label="Visit ${p.name}" title="${p.name}" style="--place-color:${p.color}"><span>${p.glyph}</span><small>0${i + 1}</small></button>`).join("")}</div><p id="passport-note">Five places. No wrong turns.</p></aside>
  <section class="postcard" aria-label="Discoveries at this destination">
    <div class="postcard-top"><span id="place-name">A TICKET TO ANYWHERE</span><span id="exhibit-number">01 / 15</span></div>
    <div id="arrival" aria-live="polite"><p id="place-note">A few curious things are waiting to be found.</p><button id="inspect"><span id="project-title"></span><span class="open-note">Open field note ${icon("out")}</span></button></div>
    <p id="project-line" class="sr-only"></p><span id="category" class="sr-only"></span>
    <div class="ticket-bottom"><button id="prev" aria-label="Previous project">${icon("prev")}</button><div id="local-projects" aria-label="Projects at this place"></div><button id="next" aria-label="Next project">${icon("next")}</button></div>
  </section>
  <div class="world-footer"><span>IMAGINARY PLACES. REAL CURIOSITY.</span><div><button id="motion" aria-label="Pause motion" aria-pressed="false">${icon("pause")}</button><button id="sound" aria-label="Enable sound" aria-pressed="false">${icon("sound")}</button><span>Made for the long way round.</span></div></div>
</main>
<dialog id="catalog" aria-labelledby="catalog-title"><div class="catalog-shell"><div class="catalog-head"><span class="catalog-mark">ELSEWHERE POST OFFICE / FIELD GUIDE</span><button id="close" aria-label="Close catalog">${icon("close")}</button></div><div class="catalog-body"><aside class="catalog-index"><h2 id="catalog-title">Notes from<br>elsewhere.</h2><p>Real work.<br>Evidence included.</p><div class="tabs" role="group" aria-label="Catalog sections"><button data-tab="projects">The projects <span>15</span></button><button data-tab="about">The person</button><button data-tab="experience">The journey</button><button data-tab="credentials">Credentials</button><button data-tab="contact">Send a note</button></div><span class="index-footer">Brejesh Balakrishnan<br>AI Engineer · Cloud202</span></aside><div id="catalog-content" tabindex="-1"></div></div></div></dialog>
<div id="toast" role="status"></div>`;

const $ = <T extends HTMLElement = HTMLElement>(id: string) =>
  document.getElementById(id) as T;
let selected = 0;
let activePlace = -1;
let sound = false;
let paused = matchMedia("(prefers-reduced-motion: reduce)").matches;
let evening = false;
let world: ReturnType<typeof createWorld> | undefined;
let ctx: AudioContext | undefined;
let toastTimer = 0;
const visited = new Set<number>();
function message(text: string) {
  clearTimeout(toastTimer);
  $("toast").textContent = text;
  $("toast").classList.add("show");
  toastTimer = window.setTimeout(
    () => $("toast").classList.remove("show"),
    5200,
  );
}
function clickSound() {
  if (!sound) return;
  try {
    ctx ??= new AudioContext();
    void ctx.resume();
    [0, 0.08, 0.17].forEach((delay, i) => {
      const oscillator = ctx!.createOscillator(),
        gain = ctx!.createGain();
      oscillator.type = "sine";
      oscillator.frequency.value = [523.25, 659.25, 783.99][
        (i + Math.max(activePlace, 0)) % 3
      ];
      gain.gain.setValueAtTime(0, ctx!.currentTime + delay);
      gain.gain.linearRampToValueAtTime(0.035, ctx!.currentTime + delay + 0.01);
      gain.gain.exponentialRampToValueAtTime(
        0.001,
        ctx!.currentTime + delay + 0.55,
      );
      oscillator.connect(gain).connect(ctx!.destination);
      oscillator.start(ctx!.currentTime + delay);
      oscillator.stop(ctx!.currentTime + delay + 0.6);
    });
  } catch {
    sound = false;
    $("sound").setAttribute("aria-pressed", "false");
    $("sound").setAttribute("aria-label", "Enable sound");
  }
}
function visit(index: number, project?: number) {
  activePlace = index;
  const place = places[index];
  const fresh = !visited.has(index);
  visited.add(index);
  document
    .querySelectorAll<HTMLElement>("[data-place]")
    .forEach((b) =>
      b.setAttribute("aria-pressed", String(+b.dataset.place! === index)),
    );
  document.querySelectorAll<HTMLElement>("[data-stamp]").forEach((b) => {
    b.classList.toggle("stamped", visited.has(+b.dataset.stamp!));
    b.setAttribute(
      "aria-label",
      `${visited.has(+b.dataset.stamp!) ? "Revisit" : "Visit"} ${places[+b.dataset.stamp!].name}`,
    );
  });
  $("stamp-count").textContent = `${visited.size} / 5`;
  $("place-name").textContent = place.name;
  $("place-note").textContent = place.note;
  document
    .querySelector<HTMLElement>(".postcard")!
    .style.setProperty("--ticket-accent", place.color);
  document.querySelector(".elsewhere")!.classList.add("exploring");
  world?.visit(index);
  if (fresh) {
    if (visited.size === 5) {
      $("passport-note").textContent = "Officially, wonderfully lost.";
      message(
        "Five stamps. One very curious soul. Look up: someone is coming to say hello.",
      );
      world?.celebrate();
    } else {
      $("passport-note").textContent =
        `${5 - visited.size} more ${visited.size === 4 ? "place" : "places"} to get a little lost.`;
      message(`Passport stamped: ${place.name}.`);
    }
  }
  selected = project ?? place.projects[0];
  updateTicket();
  clickSound();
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
document
  .querySelectorAll<HTMLButtonElement>("[data-place]")
  .forEach((b) => (b.onclick = () => visit(+b.dataset.place!)));
document
  .querySelectorAll<HTMLButtonElement>("[data-stamp]")
  .forEach((b) => (b.onclick = () => visit(+b.dataset.stamp!)));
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
}
$("ride").onclick = () => {
  if (paused && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
    paused = false;
    syncMotion();
  }
  world?.ride();
  syncRide();
  clickSound();
};
$("plant").onclick = () => {
  world?.plant();
  clickSound();
};
$("home").onclick = () => {
  world?.home();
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
  message(
    evening
      ? "The lamps are on. Stay as long as you like."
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
  $("sound").setAttribute("aria-pressed", String(sound));
  $("sound").setAttribute(
    "aria-label",
    sound ? "Disable sound" : "Enable sound",
  );
  clickSound();
};
window.addEventListener("keydown", (e) => {
  if (
    dialog.open ||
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
  if (e.key.toLowerCase() === "h") world?.home();
});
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
    content.innerHTML = `<button class="back" id="back">${icon("prev")} All 15 projects</button><article class="dossier"><span class="folio">FIELD NOTE ${String(project + 1).padStart(2, "0")} / ${esc(p.date)}</span><h2>${esc(p.title)}</h2><p class="standfirst">${esc(p.oneLine)}</p><div class="external-links">${link(p.github, "Source code")}${link(p.demo, project === 0 ? "Benchmark data" : "Visit project")}</div><h3>What I built</h3><p>${esc(p.description)}</p><h3>Evidence & limitations</h3><ul class="evidence">${split(
      p.highlights,
    )
      .map((v) => `<li>${esc(v)}</li>`)
      .join(
        "",
      )}</ul><h3>Materials</h3><p class="materials">${split(p.stack).map(esc).join(" / ")}</p><div class="dossier-end"><span>Keep the miss in the write-up.</span><button id="next-dossier">Next project ${icon("next")}</button></div></article>`;
    $("back").onclick = () => {
      renderTab("projects");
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
    content.innerHTML = `<h2>Fifteen little what-ifs.</h2><p class="intro">Fifteen projects. Their methods, results, and the parts that didn't hold up.</p><label class="search">Find a project<input id="search" type="search" placeholder="Try guardrails, RAG, TypeScript…" autocomplete="off"></label><div id="project-list"></div><p class="sculpture-note">The places are imaginary. The projects, evidence and limitations are real.</p>`;
    const list = $("project-list");
    const draw = (query = "") => {
      const found = projects
        .map((p, i) => ({ p, i }))
        .filter(({ p }) =>
          `${p.title} ${p.tags} ${p.stack} ${p.description}`
            .toLowerCase()
            .includes(query.toLowerCase()),
        );
      list.innerHTML = found.length
        ? found
            .map(
              ({ p, i }) =>
                `<button class="project-row" data-project="${i}"><span class="row-num">${String(i + 1).padStart(2, "0")}</span><span><strong>${esc(p.title)}</strong><small>${esc(p.tags.split(";").slice(0, 2).join(" / "))}</small></span>${icon("out")}</button>`,
            )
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
    $<HTMLInputElement>("search").oninput = (e) =>
      draw((e.target as HTMLInputElement).value);
  }
  if (tab === "about")
    content.innerHTML = `<article class="dossier"><h2>I make things.<br>Then I measure.</h2><p class="standfirst">I'm Brejesh, an AI engineer in Bengaluru.</p>${split(
      profile.summaryBullets,
    )
      .map((s) => `<p>${esc(s)}</p>`)
      .join(
        "",
      )}<blockquote>Write the pass marks first.<br>Publish the results that missed.</blockquote><h3>Outside the benchmark</h3><p>Tamil and Malayalam are my first languages. I like chess, anime, and instruments with a satisfying amount of mechanical detail. Some of those interests became Mozhi, Kindred and Gambit Realms.</p><h3>Education</h3><p>B.E. Electronics and Communication Engineering<br>College of Engineering Guindy, Anna University<br>2020 to 2024 · CGPA 8.54/10</p><h3>Tools I work with</h3>${[
      ...new Set(archive.Skills.map((s) => s.category)),
    ]
      .map(
        (c) =>
          `<details><summary>${esc(c)}</summary><p>${archive.Skills.filter(
            (s) => s.category === c,
          )
            .map((s) => esc(s.name))
            .join(" / ")}</p></details>`,
      )
      .join(
        "",
      )}<div class="external-links"><a href="${import.meta.env.BASE_URL}resume.pdf" target="_blank" rel="noopener">Read my resume ${icon("out")}</a></div></article>`;
  if (tab === "experience")
    content.innerHTML = `<h2>Field history.</h2><p class="intro">The work behind the experiments.</p>${archive.Experience.map(
      (e) =>
        `<article class="history-entry"><span class="folio">${esc(e.dates)}</span><h3>${esc(e.company)}</h3><p class="role">${esc(e.role)} · ${esc(e.location)}</p><ul>${split(
          e.bullets,
        )
          .map((b) => `<li>${esc(b)}</li>`)
          .join(
            "",
          )}</ul><p class="materials">${esc(e.techStack.replaceAll(";", " / "))}</p></article>`,
    ).join("")}`;
  if (tab === "credentials")
    content.innerHTML = `<h2>Continuing to learn.</h2><p class="intro">Training, accreditations and certifications. Credential links are included where supplied.</p>${archive.Certificates.map((c) => `<article class="credential"><span class="folio">${esc(c.date)} / ${esc(c.issuer)}</span><h3>${esc(c.title)}</h3>${link(c.credentialUrl, "View credential")}</article>`).join("")}`;
  if (tab === "contact")
    content.innerHTML = `<article class="dossier contact"><h2>Something<br>on your mind?</h2><p class="standfirst">${esc(archive.Contact[0].availability)}</p><a class="email" href="mailto:${esc(archive.Contact[0].email)}">${esc(archive.Contact[0].email)} ${icon("out")}</a><div class="external-links">${archive.SocialLinks.filter(
      (s) => s.name !== "Email",
    )
      .map((s) => link(s.url, s.name))
      .join(
        "",
      )}</div><p>Bengaluru, India · IST</p><button id="copy-email">Copy email address</button><p id="copy-status" role="status"></p><a class="resume-link" href="${import.meta.env.BASE_URL}resume.pdf" target="_blank" rel="noopener">Read my resume ${icon("out")}</a></article>`;
  if (tab === "contact")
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

function worldUnavailable() {
  document.querySelector(".elsewhere")!.classList.add("unavailable");
  sound = false;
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
    { visit, message, rideEnd: syncRide },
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
window.addEventListener("hashchange", followHash);
window.addEventListener(
  "pagehide",
  (e) => {
    if (!e.persisted) {
      world?.dispose();
      void ctx?.close();
      clearTimeout(toastTimer);
    }
  },
  { once: true },
);
