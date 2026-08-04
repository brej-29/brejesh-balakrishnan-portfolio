// Makes the PARSE terminal actually work: the commands shown in the intro
// can be re-run, plus a few extras. Purely additive — the typed intro
// sequence in main.ts still owns the opening performance.
import { content } from "../content"
import { audio } from "../audio"

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;")

/** A second, separate portfolio — the reward for poking around. */
const ANIME_URL = "https://brej-29.github.io/"

type Emit = (html: string, cls?: string) => void

interface Command {
  name: string
  aliases?: string[]
  blurb: string
  /** kept out of `help` */
  hidden?: boolean
  run: (emit: Emit) => void
}

const COMMANDS: Command[] = [
  {
    name: "help",
    aliases: ["?", "commands"],
    blurb: "list everything this shell answers to",
    run: (emit) => {
      emit("AVAILABLE COMMANDS", "t-key-line")
      for (const c of COMMANDS) {
        if (c.hidden) continue
        emit(`<span class="t-cmd-name">${esc(c.name)}</span><span class="t-cmd-blurb">${esc(c.blurb)}</span>`, "t-help-row")
      }
      emit("&nbsp;")
      emit("// off the clock, i'm not thinking about model weights at all.", "t-invite")
      emit("// go on — ask this shell what i watch.", "t-invite")
    },
  },
  {
    name: "whoami",
    blurb: "identity readout",
    run: (emit) => {
      const p = content.profile
      emit(`${esc(p.name)} — ${esc(p.handle ?? "")}`, "t-strong")
      emit(esc(p.headline))
    },
  },
  {
    name: "summary",
    aliases: ["cat summary.log"],
    blurb: "what I actually ship",
    run: (emit) => {
      for (const b of content.profile.summaryBullets) emit(`▸ ${esc(b)}`, "t-bullet")
    },
  },
  {
    name: "status",
    aliases: ["status --live"],
    blurb: "current availability",
    run: (emit) => {
      emit(`<span class="t-key">STATUS</span> ${esc(content.profile.statusText ?? "—")}`)
      emit(`<span class="t-key">LOCATION</span> ${esc(content.profile.location)}`)
    },
  },
  {
    name: "links",
    blurb: "where else to find me",
    run: (emit) => {
      for (const s of content.socialLinks) {
        const external = s.url.startsWith("mailto:") ? "" : ' target="_blank" rel="noopener noreferrer"'
        emit(
          `<span class="t-key">${esc(s.name.toUpperCase())}</span><a class="t-link" href="${esc(s.url)}"${external}>${esc(s.url)}</a>`,
        )
      }
    },
  },
  {
    name: "projects",
    aliases: ["ls projects"],
    blurb: `list all ${content.projects.length} indexed projects`,
    run: (emit) => {
      content.projects.forEach((p, i) => {
        emit(
          `<span class="t-idx">${String(i + 1).padStart(2, "0")}</span><button class="t-proj" data-project="${esc(p.id)}">${esc(p.title)}</button>`,
          "t-proj-row",
        )
      })
      emit("// select a title to open its case study", "t-hint")
    },
  },
  {
    name: "resume",
    blurb: "download the CV",
    run: (emit) => {
      const p = content.profile
      emit(`<a class="t-link" href="${esc(p.resumeUrl)}" download>${esc(p.resumeLabel)} ⇩</a>`)
    },
  },
  {
    name: "clear",
    aliases: ["cls"],
    blurb: "clear the output",
    run: () => {
      /* handled by the runner — it needs the container */
    },
  },
  // ── easter egg ──
  {
    name: "anime",
    // generous aliases: the hint points at "what i watch", so every
    // reasonable guess should land rather than dead-end on "not found"
    aliases: [
      "otaku",
      "weeb",
      "sudo anime",
      "manga",
      "watch",
      "what i watch",
      "what do you watch",
      "anime --list",
      "hobbies",
      "off the clock",
    ],
    blurb: "",
    hidden: true,
    run: (emit) => {
      emit("decrypting side channel …", "t-hint")
      emit("found: OTAKU//SUBSYSTEM", "t-key-line")
      emit("you found it — nice. 🌸", "t-invite")
      emit("i built a whole second portfolio for the anime side of me.", "t-strong")
      emit("opening it now. hope you like it.", "t-hint")
      emit(
        `<a class="t-link" href="${ANIME_URL}" target="_blank" rel="noopener noreferrer">${ANIME_URL} ↗</a>`,
      )
      // the caller runs this inside the Enter keypress, so the popup is
      // still inside a user gesture and will not be blocked
      window.open(ANIME_URL, "_blank", "noopener,noreferrer")
    },
  },
]

const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, " ")

function find(input: string): Command | undefined {
  const n = norm(input)
  return COMMANDS.find((c) => norm(c.name) === n || c.aliases?.some((a) => norm(a) === n))
}

export function initTerminal() {
  const body = document.getElementById("terminal-body")
  const out = document.getElementById("terminal-out")
  const form = document.getElementById("terminal-form") as HTMLFormElement | null
  const input = document.getElementById("terminal-input") as HTMLInputElement | null
  if (!body || !out || !form || !input) return

  const history: string[] = []
  let histIndex = -1

  const scrollDown = () => {
    body.scrollTop = body.scrollHeight
  }

  const emit: Emit = (html, cls) => {
    const div = document.createElement("div")
    div.className = `t-out ${cls ?? ""}`.trim()
    div.innerHTML = html
    out.appendChild(div)
  }

  const echo = (raw: string) => {
    const div = document.createElement("div")
    div.className = "t-line t-echo"
    div.innerHTML = `<span class="t-prompt">$</span> <span class="t-cmd">${esc(raw)}</span>`
    out.appendChild(div)
  }

  const submit = (raw: string) => {
    const value = raw.trim()
    echo(value)
    if (value) {
      history.unshift(value)
      histIndex = -1
      const cmd = find(value)
      if (!cmd) {
        emit(`command not found: ${esc(value)}`, "t-err")
        emit("type <span class=\"t-cmd-name\">help</span> for the list of commands.", "t-hint")
      } else if (cmd.name === "clear") {
        out.replaceChildren()
      } else {
        cmd.run(emit)
        if (cmd.hidden) audio.cue("confirm")
      }
    }
    audio.cue("click")
    scrollDown()
  }

  form.addEventListener("submit", (e) => {
    e.preventDefault()
    submit(input.value)
    input.value = ""
  })

  // shell-style history on the arrow keys
  input.addEventListener("keydown", (e) => {
    if (e.key === "ArrowUp" && history.length) {
      e.preventDefault()
      histIndex = Math.min(histIndex + 1, history.length - 1)
      input.value = history[histIndex]
    } else if (e.key === "ArrowDown") {
      e.preventDefault()
      histIndex = Math.max(histIndex - 1, -1)
      input.value = histIndex === -1 ? "" : history[histIndex]
    }
  })

  // clicking the terminal focuses the prompt, unless text is being selected
  body.addEventListener("click", (e) => {
    const el = e.target as HTMLElement
    if (el.closest("a, button")) return
    if ((getSelection()?.toString().length ?? 0) > 0) return
    input.focus()
  })
}
