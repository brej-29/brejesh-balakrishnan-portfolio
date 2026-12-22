# brejesh.is-a.dev

The portfolio of Brejesh Balakrishnan, AI Engineer. It's a dull CV pasted on a street wall, next to a sign that says PLEASE DO NOT TOUCH. You can tear it. Under every sheet is a poster with the real story, under every poster is a confession painted on the wall, and the measured results are on metal plates that never come off. At the end a broom turns the mess into a second CV, with the misses kept in.

The joke is also the job: polish tears, measurements don't.

## Run

```sh
npm ci
npm run dev        # http://localhost:5178
npm run build      # static files in dist/ for Cloudflare Pages
npm test           # logic checks, then Playwright in Edge
npm run measure    # after changing a poster line in src/bills.ts
```

Restart `npm run dev` after editing `src/bills.ts` or anything in `scripts/`. They run when the server starts.

## Where things are

| File | What it does |
|---|---|
| `src/content/content.json` | The CV text, exported from `content.updated.xlsx` with `npm run generate:content` |
| `src/bills.ts` | Every poster, plate and confession, and their order on the wall |
| `scripts/page.ts` | Writes the CV, posters, plates and wall into `index.html` at build time |
| `scripts/pictures.ts`, `scripts/art.ts` | The drawings: one per poster, plus the dog and the pot |
| `src/tear.ts` | The paper: tearing, folding, falling |
| `src/print.ts` | Copies a sheet's HTML onto a canvas so it can be cut |
| `src/main.ts` | The sign, plates, glass, broom and honest CV |
| `src/toys.ts`, `src/puzzles.ts` | The four games, and their data and rules |
| `src/sound.ts` | Synthesised sounds, no audio files |
| `functions/` | Forwards `/agent-bakeoff` to its own Worker |

## Good to know

- No runtime dependencies.
- The text is real HTML. Without JavaScript, or at `/?view=page`, the same words are an ordinary page.
- Every sheet has a link that tears it open, for example `/#agent-govbench`.
- To add a project: add it to the workbook, add a bill in `src/bills.ts` and a drawing in `scripts/pictures.ts`, then run `npm run measure`. The logic test fails if a project or a measurement is missing.
- `print.ts` only copies what the sheets use: flat colours, borders, text, bullets, underlines and SVG paths. New styling on a sheet needs a matching line there, or it will vanish when touched.
- The typeface is Anek by Ek Type (OFL), subset. The two `wall-` files only hold the stencilled Tamil and Malayalam words.
