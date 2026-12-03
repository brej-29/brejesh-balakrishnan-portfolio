# Elsewhere: Kinetic Sky-Observatory Archipelago

An interactive 3D floating observatory for Brejesh Balakrishnan (AI Engineer, Agentic AI and Evaluation). Real benchmarks, interactive mini-labs, and published misses sit inside a fast, playful sky world.

## Aesthetic & World Architecture

A handcrafted floating archipelago anchored above a counter-rotating brass astrolabe and drifting cloud-sea. Parabolic arched suspension bridges with golden signal pulses connect the central Post Office and steam railway to seven themed islands:

1. **The Watchtower**: Striped coastal lighthouse with Fresnel gallery, sweeping beam, and a pulse-triggered wireframe Guardrail Shield Dome.
2. **The Paper Library**: Monumental volumes, rolling wooden ladder, reading desk, and orbiting parchment scrolls.
3. **The Dream Studio**: Proscenium miniature theatre, chasing marquee bulbs, checkered chess plaza, and leaping brass Knight.
4. **The Forecast Garden**: Crystal conservatory, brass sun-path arc, spinning anemometer, and fluttering butterflies.
5. **The Number Mill**: Windmill sails, interlocking brass facade gears, waterfall wheel, and silos.
6. **The Journey Station**: Sky-railway canopy, brass station clock, animated semaphore signal, and vintage trunks.
7. **The Medal Observatory**: Copper-lilac dome, brass refractor telescope, and twin-ring armillary sphere.

## Four Celestial Sky Moods

Visitors switch seamlessly between **Sunlit**, **Golden Sunset**, **Starlit Evening**, and **Midnight Aurora Borealis** (powered by a custom GLSL procedural northern-lights curtain shader and shooting-star pool).

## Performance & Rendering Discipline

- High-performance WebGL context with a three-light directional rig and additive radial glow sprites (zero per-pixel dynamic PointLights).
- Static island, bridge, and cloud meshes batched by material.
- Cached viewport and label geometry in `ResizeObserver` with `translate3d` updates and once-per-frame bounding-sphere proxy raycasts (zero layout thrashing in `requestAnimationFrame`).
- Non-blocking arrival: the world moves immediately on load with no modal popup freezing the scene.

## Interactivity

- **Pilotable Sky-Cruiser Airship**: Take the 24-second banking scenic tour or steer freely anytime with `WASD`, `Space` burner boost, and `F` parachute seed drops. Flying past islands stamps the Wanderer's Passport in mid-air.
- **Island Contraptions & Interactive Mini-Labs**: Every project island pairs a 3D kinetic contraption with an interactive client-side benchmark simulator (Toolcall Guard & GovBench, Compliance abstention gate & Mozhi 2.2 ms router, Kindred & Gambit Realms, Feasible Day & Outside verifiers, Analytics Copilot AST & Churn faithfulness).
- **Evidence & Published Misses Ledger**: Showcases 12 measured signals and 5 pre-registered targets that missed.
- **Quick-Jump Command Palette (`Ctrl+K` / `/`)**: Instant teleportation to any island, project, sky mood, or action.
