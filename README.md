# The Unfinished Machines

An experimental portfolio for Brejesh Balakrishnan, AI Engineer. A sunlit mechanical exhibition replaces the previous BREJ OS experience. This is separate from his current portfolio.

## Run

```sh
npm ci
npm run dev
```

Vite serves at http://localhost:5178. Build with `npm run build`; preview the production build with `npm run preview`.

## Explore

- Drag the sculpture to rotate it with inertia. Click it or the project title to open its dossier.
- Select one of 15 exhibits with the numbered selector, previous/next buttons, or left/right arrow keys.
- Take the machine apart into floating assembly layers, or wind it to release a cascade of visual signals.
- Five interchangeable cartridges interpret the collection: press, gate, library, lens and route assembly. These sculptures are artwork, not representations of measured benchmark results.
- Sound is opt-in. Motion can be paused, follows reduced-motion preferences, and pauses when the catalog is open or the tab is hidden.
- The exhibition catalog has searchable projects, career history, credentials, education, skills, resume and contact. Escape closes it and restores focus.
- Direct links such as `/#proj-toolcall-guard` open a project. The catalog works even when WebGL is unavailable.

## Content

`content.updated.xlsx` is the structured source. `Brejesh_Portfolio_Brief.md` supplies the editorial rules and resolves known differences in `resume.pdf`. All 15 projects, six career entries, ten credentials and 63 skills are imported. The new supplied resume is served from `public/resume.pdf` unchanged. The brief notes that its SafetyOps training-corpus sentence still needs an owner revision; the site uses the corrected workbook wording.

On Windows, run `npm run generate:content` after editing the workbook. The dependency-free PowerShell importer writes `src/content/exhibition.json`. Commit that generated JSON so builds on other operating systems do not need PowerShell or Excel. Do not edit the generated JSON independently. The other portfolio's Next.js generator is not part of this Vite repository.

## Architecture

- `src/main.ts`: semantic exhibition shell, catalog rendering, input handling, deep links and optional synthesized audio.
- `src/exhibition/machine.ts`: Three.js geometry, lighting, cartridges, inertia and animation lifecycle.
- `src/styles/exhibition.css`: paper/enamel visual system and responsive layouts.
- `src/content/exhibition.json`: imported workbook records.
- `scripts/import-content.ps1`: XLSX extraction using .NET ZIP and XML, without Excel automation.

No model calls, credentials, telemetry, external fonts or runtime APIs. The page links to external project sites; their uptime is outside this build.

## Verification

```sh
npm run build
npm test
```

Playwright uses installed Microsoft Edge by default on this Windows workstation. Set `PW_CHANNEL=chrome` for Chrome, or adjust the channel in `playwright.config.ts` for bundled Chromium in CI. Five integration tests cover all project dossiers, search and empty states, catalog sections, deep links, keyboard/focus, resume access, reduced motion, WebGL fallback and responsive overflow. Captures are generated under `.impeccable/review/` at 1440, 768, 390 and 360 pixels.

The branch is `experiment/kinetic-observatory`. Nothing has been published or merged to main. Set deployment-specific social URLs when choosing a host; this experiment does not claim the current portfolio's domain.
