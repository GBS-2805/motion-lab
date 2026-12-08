# Motion Lab

A curated channel of 58 workshops, built from a read of
[jake-chvatal/ui-research-intake](https://www.are.na/jake-chvatal/ui-research-intake).
`/` and `/lab` open the channel: the collection (one block per kept post), the
workshops (one per pick), and the plan that produced it, in light or dark.

- **Collection**: the kept blocks on a dotted canvas, in seven lanes, with the
  mix, the findings, the cadence, the house rules and the still-open questions.
  Each block links back to Are.na.
- **Workshops**: every kept post opens as a workshop. The post's own mechanism
  runs as a live demo — play, slow, frame-step, scrub — with the numbers
  measured on the spot, then the rebuild steps and a brief you copy. Two are
  still workshops: their block stopped moving, so the frame is the reference
  and the demo inspects it.
- **Dark mode**: the header toggle writes `data-theme` on `<html>` and stores
  the choice (`lab:theme`); the boot applies it on every page, so a reload
  keeps the mode.

## Run it

```sh
bun install
bun run dev        # http://localhost:3000 (Vite + the Worker in workerd)
bun run build      # dist/client (assets) + dist/motion_lab/index.js (Worker)
bun run typecheck
```

## Edit it

- `src/lab.ts` is generated: it holds the measured counts, the lane rules, the
  curated picks, a workshop for every pick and the demo that teaches it. Edit
  `scripts/lab-curation.json` for the lanes, rules, cadence, open questions
  and picked block ids, and `scripts/lab-workshops.json` for each workshop's
  copy and demo — never edit `src/lab.ts` by hand.
- **Rebuild it** with `node scripts/lab.mjs` (or `bun scripts/lab.mjs`): it
  reads the channel through the public Are.na API, recomputes every count,
  re-encodes new or changed clips and regenerates `src/lab.ts`. `--data` only
  refreshes the data and keeps existing clips; `--force` re-encodes every
  clip. It needs `ffmpeg` on `PATH` (or `FFMPEG=/path/to/ffmpeg`) and network
  access.
- `public/images/lab/` holds the 720px posters plus four-second clips cut from
  the original GIFs and videos.
- `src/app/LabPage.tsx` is the channel; `src/app/workshop/` holds the sheet
  (`WorkshopPanel.tsx`) and the fourteen demo kinds (`Demos.tsx`).
- `src/lib/` is the logic: `router.ts` (a tiny history router), `theme.ts`
  (the saved light/dark choice), `cx.ts` (classnames and motion checks).
- `src/styles.css` holds the tokens (colour, type, radii, shadows, motion);
  everything collapses under `prefers-reduced-motion`.
- `src/worker/index.ts` is the Cloudflare Worker: `/api/health` and a JSON 404
  for other `/api/*` paths; static files come from `dist/client`.

## Deploy with Freebuff Sites

`deploy.json` already points at the build output. After `bun run build`, deploy
it with the `sites_deploy` tool (or the Sites API) from this directory.
