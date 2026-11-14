# Elsewhere

A tiny floating world by Brejesh Balakrishnan. Five islands, a toy railway, a postmaster, a striped balloon and fifteen real experiments. This is an experimental site, separate from the current portfolio.

## Run

```sh
npm ci
npm run dev
```

Vite serves at http://localhost:5178. Build with `npm run build`; preview the production build with `npm run preview`.

## Take the long way round

- Drag to orbit the world. Scroll over the scene to zoom. Reset the view with the compass button or H.
- Pick an island label, a building, or a passport stamp. Each place holds three projects. The ticket opens the selected field note; its arrows and the keyboard's left/right arrows reach all fifteen.
- Visit all five places to complete the passport. A visitor arrives from the sky. Stamps last for the current page session, with no tracking or storage.
- Take a 45-second balloon tour, land early, or drag to take over. Plant flowers, meet Pip, click the train, and find the postbox.
- Switch between afternoon and evening. Lanterns light up and stars appear. Chimes are opt-in.
- The field guide contains all projects, evidence, source links, career history, credentials, education, skills, resume and contact. No game progression is required. Escape closes it and restores focus.
- Deep links such as `/#proj-toolcall-guard` open the requested note directly.

The landscape is an imaginary setting, not a visualization of benchmark results. Movement is animated and eased rather than a rigid-body simulation. Reduced-motion preferences stop ambient movement and disable the camera tour. Motion also pauses while the field guide is open or the tab is hidden. Without WebGL, the guide and passport still expose every project. Very short viewports can scroll to the controls.

## Content

`content.updated.xlsx` is the structured source. `Brejesh_Portfolio_Brief.md` supplies editorial rules and resolves known differences in `resume.pdf`. All 15 projects, six career entries, ten credentials and 63 skills remain intact. The supplied resume is served from `public/resume.pdf` unchanged. Its SafetyOps corpus sentence needs an owner revision; the website uses the corrected workbook wording.

On Windows, run `npm run generate:content` after editing the workbook. The dependency-free PowerShell importer writes `src/content/exhibition.json`. Commit the generated JSON so builds elsewhere do not need PowerShell or Excel.

## Architecture

- `src/main.ts`: the travel interface, passport progression, field guide, deep links and optional synthesized chimes.
- `src/exhibition/world.ts`: procedural Three.js geometry, lighting, scenery batching, raycast interactions, camera motion, flowers, train and the completion surprise.
- `src/exhibition/places.ts`: the five destinations and their project assignments.
- `src/styles/world.css`: sky, labels, passport, ticket, day/evening states and responsive world layout.
- `src/styles/exhibition.css`: shared primitives and the readable paper field guide.
- `src/content/exhibition.json`: imported workbook records.

No external models, runtime API calls, paid services, telemetry or externally hosted fonts. Static meshes are batched by material; pixel ratio is capped. Dynamically created flowers are capped at 32. Resources are disposed on page exit.

## Verification

```sh
npm run build
npm test
```

Six Playwright tests exercise passport progression, world controls, drag and flight, all project notes, search, career, credentials, keyboard focus, links, reduced motion, WebGL loss, unavailable WebGL, and responsive layouts. Captures are written to `test-results/elsewhere/` at desktop, laptop, tablet and two phone sizes. Tests use installed Microsoft Edge; set `PW_CHANNEL=chrome` for Chrome.

Work stays on `experiment/kinetic-observatory`. Nothing has been deployed or merged to main. The prior mechanical exhibition remains in commit `190d24a`.
