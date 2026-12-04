# Elsewhere

An interactive 3D multi-biome sky world by Brejesh Balakrishnan (AI Engineer at Cloud202). Eight spread-out biomes with bespoke geology, flora, and animated wildlife, a winding three-style inter-island steam railway, a pilotable airship, four celestial sky moods including GLSL Aurora Borealis, five interactive benchmark labs, twelve measured signals, and fifteen real AI and engineering projects (published misses included).

## Run

```sh
npm ci
npm run dev
```

Vite serves at http://localhost:5178. Build static assets for Cloudflare Pages with `npm run build`; preview the production build with `npm run preview`.

## Explore & Play

- **Orbit, pan & zoom**: Drag to orbit with inertia, `Shift`+drag or right-drag (or arrow keys) to pan across the spread-out world, scroll or pinch to zoom, and press `H` or `Escape` to reset the view.
- **Step onto any biome**: Click an island or its jewel pin to frame its geology, flora, fauna, and landmark cleanly with a compact bottom-left action capsule (`Projects`, `Try lab`, contraption trigger, `← Map`).
- **Pilot the airship**: Click **Fly** (or tap the balloon, or press `WASD`) to tour or freely pilot across all biomes, `Space` for burner boost, and `F` to parachute flower seed pods onto islands below.
- **Four celestial skies**: Switch between **Sunlit**, **Sunset**, **Evening**, and **Aurora** from the bottom-right dock (or press `M`).
- **Field Guide, Labs & Evidence Ledger**: Open the **Field guide** (or press `Ctrl+K` / `/`) for all 15 projects, 5 progressive-disclosure interactive labs, 12 measured signals, 5 published misses, 6 career stops, 10 credentials, passport stamps, resume PDF, and downloadable vCard.

## Verification

```sh
npm run build
npm test
```

Playwright exercises all seven destination islands, diegetic contraptions and flower planting, four sky moods, WASD airship piloting, scenic flight, command palette, decoupled Field Guide reading, progressive-disclosure labs, focus retention, zero em-dash compliance, reduced motion, WebGL fallback, and responsive layouts across desktop, laptop, tablet, and mobile viewports.
