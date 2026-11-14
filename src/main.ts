import "@fontsource-variable/archivo/wdth.css";
import "@fontsource/ibm-plex-mono/400.css";
import "./styles/exhibition.css";
import archive from "./content/exhibition.json";
import { createMachine } from "./exhibition/machine";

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
<a class="skip" href="#open-catalog">Skip to project catalog</a>
<main class="exhibition" aria-label="The Unfinished Machines, an interactive portfolio">
  <div class="signature"><span class="seal" aria-hidden="true">b.</span><div>Brejesh Balakrishnan<span>AI Engineer · Bengaluru</span></div></div>
  <button class="catalog-button" id="open-catalog">${icon("book")}<span>Exhibition catalog</span><span class="count">15</span></button>
  <div class="title-block"><h1>Machines with <br>something<br>to <em>prove.</em></h1><p>I build AI agents. Then I try<br>to prove myself wrong.</p></div>
  <div class="edition" aria-hidden="true"><span>THE UNFINISHED MACHINES</span><span>A COLLECTION OF WORK & CURIOSITY</span></div>
  <div id="machine" role="img" aria-label="Interactive mechanical sculpture. Drag to rotate, or use the controls below."></div>
  <div class="object-note"><span class="note-line"></span><span>Built to be questioned.<br><b>Drag to turn. Click to inspect.</b><button id="wind">Wind the machine ${icon("play")}</button></span></div>
  <div class="machine-tools" aria-label="Machine controls"><button id="explode" aria-pressed="false">${icon("expand")}<span>Take it apart</span></button><button id="motion" aria-label="Pause motion" aria-pressed="false">${icon("pause")}</button><button id="sound" aria-label="Enable sound" aria-pressed="false">${icon("sound")}</button></div>
  <section class="exhibit-caption" aria-live="polite" aria-atomic="true"><div class="caption-meta"><span id="exhibit-number">EXHIBIT 01 / 15</span><span id="category">AGENT SAFETY</span></div><button id="inspect"><h2 id="project-title"></h2>${icon("out")}</button><p id="project-line"></p></section>
  <div class="selector"><button id="prev" aria-label="Previous exhibit">${icon("prev")}</button><div class="selector-track" role="group" aria-label="Select an exhibit">${projects.map((p, i) => `<button class="tick" data-select="${i}" aria-label="Exhibit ${i + 1}: ${esc(p.title)}" aria-pressed="${i === 0}"><span></span><small>${String(i + 1).padStart(2, "0")}</small></button>`).join("")}</div><button id="next" aria-label="Next exhibit">${icon("next")}</button></div>
  <div class="floor-note"><span>TURN THE SELECTOR. FOLLOW YOUR CURIOSITY.</span><button id="about">Meet the maker ${icon("out")}</button></div>
</main>
<dialog id="catalog" aria-labelledby="catalog-title"><div class="catalog-shell"><div class="catalog-head"><span class="catalog-mark">b. / field notes</span><button id="close" aria-label="Close catalog">${icon("close")}</button></div><div class="catalog-body"><aside class="catalog-index"><h2 id="catalog-title">The<br>exhibition<br>catalog.</h2><p>Real work.<br>Evidence included.</p><div class="tabs" role="group" aria-label="Catalog sections"><button data-tab="projects">The collection <span>15</span></button><button data-tab="about">The maker</button><button data-tab="experience">Field history</button><button data-tab="credentials">Credentials</button><button data-tab="contact">Correspondence</button></div><span class="index-footer">Brejesh Balakrishnan<br>AI Engineer · Cloud202</span></aside><div id="catalog-content" tabindex="-1"></div></div></div></dialog>
<div id="toast" role="status"></div>`;
const $ = <T extends HTMLElement = HTMLElement>(id: string) =>
  document.getElementById(id) as T;
let selected = 0,
  exploded = false,
  sound = false,
  paused = matchMedia("(prefers-reduced-motion: reduce)").matches;
let machine: ReturnType<typeof createMachine> | undefined;
let ctx: AudioContext | undefined;
function clickSound() {
  if (!sound) return;
  try {
    ctx ??= new AudioContext();
    void ctx.resume();
    const oscillator = ctx.createOscillator(),
      gain = ctx.createGain();
    oscillator.type = "sine";
    oscillator.frequency.setValueAtTime(310 + selected * 18, ctx.currentTime);
    oscillator.frequency.exponentialRampToValueAtTime(
      100,
      ctx.currentTime + 0.07,
    );
    gain.gain.setValueAtTime(0.035, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.12);
    oscillator.connect(gain).connect(ctx.destination);
    oscillator.start();
    oscillator.stop(ctx.currentTime + 0.12);
  } catch {
    sound = false;
  }
}
function select(index: number) {
  selected = (index + projects.length) % projects.length;
  const p = projects[selected];
  $("project-title").textContent = p.title;
  $("project-line").textContent = p.oneLine;
  $("exhibit-number").textContent =
    `EXHIBIT ${String(selected + 1).padStart(2, "0")} / ${projects.length}`;
  $("category").textContent = p.tags.split(";")[0].toUpperCase();
  document
    .querySelectorAll<HTMLButtonElement>("[data-select]")
    .forEach((b) =>
      b.setAttribute(
        "aria-pressed",
        String(Number(b.dataset.select) === selected),
      ),
    );
  machine?.select(selected);
  const tick = document.querySelector<HTMLElement>(
    `[data-select="${selected}"]`,
  )!;
  const track = tick.parentElement!;
  const tickBox = tick.getBoundingClientRect(),
    trackBox = track.getBoundingClientRect();
  track.scrollLeft +=
    tickBox.left - trackBox.left - (track.clientWidth - tickBox.width) / 2;
  clickSound();
}
const dialog = $<HTMLDialogElement>("catalog");
let returnFocus: HTMLElement | null = null;
function openCatalog(tab = "projects", project?: number) {
  if (!dialog.open) returnFocus = document.activeElement as HTMLElement;
  renderTab(tab, project);
  if (!dialog.open) dialog.showModal();
  machine?.pause(true);
  document.body.classList.add("reading");
  $("catalog-content").scrollTop = 0;
}
function closeCatalog() {
  dialog.close();
}
dialog.addEventListener("close", () => {
  machine?.pause(false);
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
  .querySelectorAll<HTMLButtonElement>("[data-select]")
  .forEach((b) => (b.onclick = () => select(+b.dataset.select!)));
document
  .querySelectorAll<HTMLButtonElement>("[data-tab]")
  .forEach((b) => (b.onclick = () => renderTab(b.dataset.tab!)));
$("explode").onclick = () => {
  exploded = !exploded;
  machine?.explode(exploded);
  $("explode").setAttribute("aria-pressed", String(exploded));
  $("explode").querySelector("span")!.textContent = exploded
    ? "Put it together"
    : "Take it apart";
  clickSound();
};
function syncMotion() {
  $("motion").innerHTML = icon(paused ? "play" : "pause");
  $("motion").setAttribute(
    "aria-label",
    paused ? "Resume motion" : "Pause motion",
  );
  $("motion").setAttribute("aria-pressed", String(paused));
  machine?.run(!paused);
}
$("motion").onclick = () => {
  paused = !paused;
  syncMotion();
};
syncMotion();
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
$("wind").onclick = () => {
  if (paused) {
    paused = false;
    syncMotion();
  }
  machine?.pulse();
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
    content.innerHTML = `<button class="back" id="back">${icon("prev")} All 15 projects</button><article class="dossier"><span class="folio">EXHIBIT ${String(project + 1).padStart(2, "0")} / ${esc(p.date)}</span><h2>${esc(p.title)}</h2><p class="standfirst">${esc(p.oneLine)}</p><div class="external-links">${link(p.github, "Source code")}${link(p.demo, project === 0 ? "Benchmark data" : "Visit project")}</div><h3>What I built</h3><p>${esc(p.description)}</p><h3>Evidence & limitations</h3><ul class="evidence">${split(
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
    content.innerHTML = `<h2>Choose a machine.</h2><p class="intro">Fifteen projects. Their methods, results, and the parts that didn't hold up.</p><label class="search">Find a project<input id="search" type="search" placeholder="Try guardrails, RAG, TypeScript…" autocomplete="off"></label><div id="project-list"></div><p class="sculpture-note">The mechanical sculpture is an artistic interpretation, not a model of the underlying software.</p>`;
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
        : '<p class="empty">No matching exhibits. Try a project name or a technology.</p>';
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
function hideSculptureControls() {
  sound = false;
  document.querySelector<HTMLElement>(".machine-tools")!.hidden = true;
  document.querySelector<HTMLElement>(".object-note")!.hidden = true;
}
$("machine").addEventListener("webglcontextlost", hideSculptureControls, true);
select(0);
try {
  machine = createMachine($("machine"), () =>
    openCatalog("projects", selected),
  );
  syncMotion();
} catch {
  $("machine").classList.add("lost");
  $("machine").setAttribute(
    "data-error",
    "The sculpture needs WebGL. Every project is still available in the exhibition catalog.",
  );
  hideSculptureControls();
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
      machine?.dispose();
      void ctx?.close();
    }
  },
  { once: true },
);
