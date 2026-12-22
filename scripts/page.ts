/*
 * Writes the whole site into index.html at build time. Each cell stacks the CV sheet, its poster, its
 * plate and the wall behind it. Without JavaScript (or with ?view=page) the same words read in order.
 */
import content from "../src/content/content.json" with { type: "json" };
import fit from "../src/fit.json" with { type: "json" };
import { picture } from "./pictures.ts";
import { bills, paper, type Bill } from "../src/bills.ts";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const list = (s: string) => s.split(";").map((v) => v.trim()).filter(Boolean);
const ul = (items: string[]) => `<ul>${items.map((i) => `<li>${esc(i)}</li>`).join("")}</ul>`;
const link = (href: string, text: string, cls = "") =>
  `<a${cls && ` class="${cls}"`} href="${esc(href)}"${href.startsWith("http") ? ' target="_blank" rel="noopener"' : ""}>${esc(text)}</a>`;
const month = (d: string) =>
  new Date(`${d}-01T00:00:00Z`).toLocaleDateString("en-US", { month: "short", year: "numeric", timeZone: "UTC" });
const row = (a: string, b: string) => `<p class="row"><b>${esc(a)}</b><span>${esc(b)}</span></p>`;

const me = content.Profile[0], contact = content.Contact[0];
const social = (n: string) => content.SocialLinks.find((s) => s.name === n)!.url;
const find = (id: string) => content.Projects.find((p) => p.id === `proj-${id}`);
const job = (company: string, bullets = 4) => {
  const e = content.Experience.find((x) => x.company.startsWith(company))!;
  return `${row(e.role, e.dates)}<p><i>${esc(e.company)}, ${esc(e.location)}</i></p>${ul(list(e.bullets).slice(0, bullets))}`;
};
/** Workbook bullets are written for a project page. The CV takes the first ones that fit. */
const brief = (highlights: string, room: number) => {
  const out: string[] = [];
  for (const h of list(highlights)) {
    if (h.length > room) continue;
    room -= h.length;
    out.push(h);
  }
  return out;
};

const cv: Record<string, () => string> = {
  about: () => `
    <p class="title">CURRICULUM VITAE</p>
    <h1>${esc(me.name)}</h1>
    <p class="mid">AI Engineer</p>
    <p class="mid">${esc(me.location)} | ${link(`mailto:${contact.email}`, contact.email)}</p>
    <p class="mid">${link(social("GitHub"), "GitHub")} | ${link(social("LinkedIn"), "LinkedIn")} | ${link(social("Hugging Face"), "Hugging Face")} | ${link("/resume.pdf", "Resume (PDF)")}</p>
    <h2>PROFILE</h2>${list(me.summaryBullets).map((p) => `<p>${esc(p)}</p>`).join("")}`,
  // Everything here is true. It is also how nobody talks, which is what the poster under it is for.
  profile: () => `<h2>AREAS OF EXPERTISE</h2>${ul([
    "Governance and safety controls for autonomous agentic AI systems on Amazon Bedrock and Amazon Bedrock AgentCore.",
    "Comparative evaluation of guardrail models at the tool invocation boundary, including false positive analysis on benign traffic.",
    "Pre-registered benchmarking methodology with bootstrap confidence intervals.",
    "Retrieval augmented generation with source attribution and programmatic decline of unsupported queries.",
    "Model Context Protocol (MCP) server development with read-only access boundaries.",
    "Fine-tuning and quantization of small language models for classification and routing workloads.",
  ])}`,
  cloud202: () => `<h2>EXPERIENCE</h2>${job("Cloud202")}`,
  accenture: () => `<h2 class="cont">EXPERIENCE (continued)</h2>${job("Accenture")}`,
  internships: () => `<h2>INTERNSHIPS</h2>${content.Experience.slice(2)
    .map((e) => `${row(`${e.role}, ${e.company}`, e.dates)}<p>${esc(list(e.bullets)[0])}</p>`).join("")}`,
  skills: () => `<h2>SKILLS</h2>${[...new Set(content.Skills.map((s) => s.category))]
    .map((c) => `<p><b>${esc(c)}:</b> ${esc(content.Skills.filter((s) => s.category === c).map((s) => s.name).join(", "))}.</p>`).join("")}`,
  education: () => `<h2>EDUCATION</h2>${row("B.E. Electronics and Communication", "2020 to 2024")}
    <p><i>College of Engineering Guindy, Anna University, Chennai</i></p>
    <ul><li>CGPA 8.54/10.</li><li>Coursework: AI and ML, probability, linear algebra, signals and systems, embedded systems, control systems, VLSI design.</li>
    <li>Letter of Appreciation, CEG Tech Forum, for two classifiers behind AU Hitch Handler, a complaints app for Kurukshetra '23.</li>
    <li>Junior Executive, Projects and Events, Robotics Club (2022 to 2024).</li><li>Executive Head, Events and Planning, AUSEC (2022 to 2023).</li></ul>`,
  certificates: () => `<h2>CERTIFICATES</h2><ul class="tight">${content.Certificates
    .map((c) => `<li>${c.credentialUrl ? link(c.credentialUrl, c.title) : esc(c.title)}, ${esc(c.issuer)}, ${month(c.date)}.</li>`).join("")}</ul>`,
  interests: () => `<h2>VOLUNTEERING</h2>${row("Coordinator and Senior Volunteer, National Service Scheme", "2022 to 2023")}
    ${ul(["Organized a campus water provision initiative.", "Participated in donation drives, first aid camps, a beach cleaning and a residential camp."])}
    <h2>INTERESTS</h2><p>Anime, manga, chess, volunteering.</p><h2>LANGUAGES</h2><p>Tamil (native), Malayalam (native), English (fluent), Hindi (intermediate).</p>`,
  references: () => `<h2>REFERENCES</h2><p>Available on request.</p>
    <h2>DECLARATION</h2><p>I hereby declare that the information furnished above is true to the best of my knowledge and belief.</p>
    <p class="row sign"><span>Place: Bengaluru</span><span>(${esc(me.name)})</span></p>`,
};
const projectCv = (b: Bill) => {
  const p = find(b.id)!;
  return `${b.id === "agent-govbench" ? "<h2>PROJECTS</h2>" : ""}${row(p.title, month(p.date))}<p><i>${esc(p.oneLine)}</i></p>${ul(brief(p.highlights, b.wide ? 620 : 540))}
    <p class="stack">${esc(list(p.stack).join(", "))}.</p>`;
};

const line = (raw: string) => {
  const text = raw.replace(/^[!+]/, ""), k = (fit as Record<string, number>)[raw];
  if (!k) throw new Error(`No measured width for "${raw}". Run: npm run measure`);
  return `<span class="fit${raw[0] === "!" ? " block" : raw[0] === "+" ? " wider" : ""}" style="--k:${k}">${esc(text)}</span>`;
};
const links = (b: Bill) => {
  if (b.id === "references") return [link(social("GitHub"), "GitHub", "btn"), link(social("Hugging Face"), "Hugging Face", "btn")];
  const p = find(b.id);
  if (!p) return [];
  return [p.demo && link(p.demo, b.id === "agent-govbench" ? "Get the data" : "Open it", "btn"), p.github && link(p.github, "Code", "btn")].filter(Boolean) as string[];
};

const cell = (b: Bill, i: number) => {
  const c = paper[b.paper], act = links(b);
  return `
  <section class="cell${b.wide ? " wide" : ""}${i % 2 ? " odd" : ""}" id="${b.id}" aria-label="${esc(b.name)}">
    <div class="cv" data-cv>${(cv[b.id] ?? (() => projectCv(b)))()}<button class="pull" type="button" data-pull="cv">Tear off ${esc(b.name)}</button></div>
    <div class="bill" data-bill style="--bg:${c.bg};--ink:${c.ink};--pop:${c.pop}">
      <h3 class="shout" tabindex="-1">${b.lines.map(line).join(" ")}</h3>
      <div class="talk"><p>${esc(b.says)}</p>
      ${act.length || b.toy ? `<p class="acts">${b.toy ? `<button class="btn play" type="button" data-toy="${b.toy.is}">${esc(b.toy.ask)}</button>` : ""}${act.join("")}</p>` : ""}</div>
      ${picture(b.id)}
      <button class="pull" type="button" data-pull="bill">Tear off this poster too</button>
    </div>
    ${b.plate ? `<div class="plate${b.plate.loose ? " loose" : ""}" style="--tone:${i % 5}"><span>${esc(b.plate.of)}</span><b>${esc(b.plate.got)}</b>${b.plate.set ? `<span>${esc(b.plate.set)}</span>` : ""}<i></i><i></i><i></i><i></i></div>` : ""}
    <p class="paint">${esc(b.wall)}</p>
  </section>`;
};

export const renderCells = () => bills.map(cell).join("");
export const renderContact = () => `
  <p class="lead">${esc(contact.availability)}</p>
  <p class="mail">${link(`mailto:${contact.email}`, contact.email)}</p>
  <p class="acts">${content.SocialLinks.filter((s) => s.name !== "Email").map((s) => link(s.url, s.name, "btn")).join("")}${link("/brejesh-balakrishnan.vcf", "Contact card", "btn")}</p>`;
