# BREJ·OS — portfolio

An immersive single-page portfolio for Brejesh Balakrishnan, framed as one
inference run through an 8-node pipeline (mirroring the 8-node LangGraph
pipeline in the RAG Agent Workbench project). Scroll position *is* the state
of the system: a continuous WebGL environment morphs through eight formations
as you move.

`01 INGEST` hero → `02 PARSE` identity terminal → `03 RETRIEVE` projects →
`04 TRACE` experience → `05 WEIGHTS` skills → `06 METRICS` stats →
`07 EVAL` certificates → `08 OUTPUT` contact → footer (`exit 0`).

## Run

```bash
npm install
npm run dev        # http://localhost:5178
npm run build      # typecheck + production build to dist/
npm run preview    # serve the production build
```

## Scene architecture (`src/gl/`)

Three layers compose the world, graded by a custom post chain:

| file | role |
|---|---|
| `shaders.ts` | Shared GLSL: hash/value noise, a divergence-free flow field, and the eight **formation functions** |
| `scene.ts` | Layer composition, per-stage looks, camera rig, theme, quality governor |
| `post.ts` | Bright-pass → separable blur → anamorphic streak → composite (CA, grain, vignette, warp, grade) |

The key decision: **particle positions are evaluated analytically in the
vertex shader**, not simulated on the CPU or in a GPGPU ping-pong. Each point
carries a stable random seed; the shader evaluates its position for stage A
and stage B, mixes them, and adds flow-field drift. Consequences:

- zero per-frame CPU work and no vertex uploads (the previous version lerped
  ~27k floats every frame)
- 60k points on desktop instead of 9k
- **works on WebGL1** — no float render targets required, so devices without
  `EXT_color_buffer_float` still get the full scene rather than a fallback

Turbulence peaks at the midpoint of every stage change, so the field
dissolves and re-crystallises as a phase transition rather than sliding
between two poses.

Written in GLSL ES 1.00 so one source compiles on both WebGL1 and WebGL2.

## Content

`src/content/content.json` is generated from `content.xlsx` (in the
brej-portfolio repo at `content/content.xlsx`) — the spreadsheet is the single
source of truth. To update the site, regenerate the JSON and replace
`src/content/content.json`; no code changes needed. `src/content/index.ts`
holds the types and sort order.

## Assets still needed

- `public/resume.pdf` — the "Download Resume" CTA links to `/resume.pdf`.
- `public/audio/login.mp3` *(optional)* — a licensed read of "Logging in to
  system." If present it is used; if absent the boot sequence falls back to
  `SpeechSynthesis`, and if that is unavailable too the intro stays
  instrumental. No audio files ship with the repo.
- `public/og.png` *(optional)* — social share image.

## Behavior notes

- **Sound** is entirely synthesised (WebAudio): sub drone, filtered noise bed,
  irregular telemetry blips through a procedural convolution reverb, plus
  per-interaction cues. Muted until the visitor opts in at the boot gate.
  Volume slider and mute live in the HUD; both preferences persist.
- **Themes**: `NIGHT` (default) and `DIAG` — a diagnostic-daylight art
  direction, not an inversion. Daylight swaps glow for shadow, additive for
  normal blending, bright particles for ink, and drops bloom and aberration
  to near zero.
- **Case studies** are deep-linkable: `#/project/<id>`. Opening morphs a veil
  from the trigger to the panel; the View Transitions API is used for the DOM
  swap where supported.
- **Reduced motion** renders one composed still per state change, skips
  typewriters and per-character animation, and disables the custom cursor.
- **No WebGL** falls back to an art-directed CSS gradient, silently.
- **Quality governor** samples wall-clock frame time and steps down DPR →
  particle count → post processing if frames run long.

## Debug hooks (dev only)

```js
__scene.stats()   // { label, downgrades, drawCount, particles, post, dpr }
__scene.pause()   // freeze the render loop (useful for screenshots)
```
