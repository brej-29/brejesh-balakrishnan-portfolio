# Elsewhere

An interactive 3D sky observatory by Brejesh Balakrishnan (AI Engineer at Cloud202). Seven floating islands, a brass astrolabe, a pilotable airship, four celestial sky moods including GLSL Aurora Borealis, five interactive mini-labs, twelve measured signals, and fifteen real AI and engineering projects (published misses included).

## Run

```sh
npm ci
npm run dev
```

Vite serves at http://localhost:5178. Build static assets for Cloudflare Pages with `npm run build`; preview the production build with `npm run preview`.

## Explore & Play

- **Immediate living arrival**: Drag with snappy inertia to orbit, scroll or pinch to zoom, and press `H` or `Escape` to reset the view.
- **Pilot the airship**: Click **Fly airship** for a banking 24-second scenic tour, or press `WASD` anytime to steer the Sky-Cruiser freely, `Space` for burner boost, and `F` to parachute flower seed pods onto islands below. Skimming past an island stamps your passport in mid-air.
- **Four celestial skies**: Switch between **Sunlit**, **Sunset**, **Evening**, and **Aurora** (or press `M`), and launch golden **Meteors** across the observatory sky.
- **Step inside any island**: Zoom onto an island while keeping the surrounding archipelago alive, trigger its 3D kinetic contraption, and test interactive client-side benchmark labs alongside project notes.
- **Quick Jump (`Ctrl+K` or `/`)**: Teleport straight to any island, project dossier, sky mood, or the Calling Card.
- **Field Guide & Evidence Ledger**: Browse all 15 projects, filter by island, inspect the **Evidence & misses** tab (12 measured signals + 5 published misses), career history, 10 credentials, 63 skills, resume PDF, and downloadable vCard.

## Content Integrity

`content.updated.xlsx` is the structured source, imported into `src/content/exhibition.json` via `npm run generate:content`. Editorial rules follow `Brejesh_Portfolio_Brief.md`: AI Engineer positioning, first-person plain language, zero em dashes, pre-registered thresholds and misses preserved, and zero runtime API calls or external telemetry.

## Verification

```sh
npm run build
npm test
```

Playwright exercises all seven islands, 3D contraptions, interactive mini-labs, four sky moods, WASD airship piloting, scenic flight, flower planting, command palette, all 15 dossiers, the Evidence & Misses ledger, zero em-dash compliance, reduced motion, WebGL fallback, and responsive layouts across desktop, laptop, tablet, and mobile viewports.
