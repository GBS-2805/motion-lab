# Motion Lab

## Preview

Preview means the Vite dev server, at all times. `npm run preview` reuses the running dev server on
port 3000 instead of failing on the port, and starts one only when none is running, so a preview can
never come from `dist` or a Sites deployment. The saved Sites preview deployment is unpublished; keep
it unpublished so no stale build can be opened.

- Start it with `npm run dev` (Vite, bound to `0.0.0.0:3000`), keep it running, and show it with the
  dev server preview. It hot reloads the current source.
- Do not run `vite preview`, deploy to Sites, or build a deployment to show work. A release build and a
  deployment happen only when the user asks for one.
- If the dev server is not running, start it before showing anything, and check the real page on the
  dev host before saying it works. If a page looks stale, restart the dev server rather than
  deploying a build.
- Show the real dev-server preview, not full-browser mode, a copied browser context, or a screenshot.
  Use full-browser mode only when the user explicitly asks for browser use or a specific browser-only
  failure cannot be diagnosed any other way.

## Checks

- A change is checked with `npx tsc --noEmit` and, for a release build, `npx vite build` followed by
  `node scripts/postbuild.mjs`.
- Putting a block in the app — a new entry in `ITEMS`, or any change to a block's layout or overlays —
  is checked with `npm run check` while the dev server is running. It typechecks, then `npm run visual`
  opens every catalogue block on the Catalogue and the Editor at 320, 343, 390 and 430px in light and in
  dark, opens each overlay the block serves at 343px, and fails on a control past the card edge, an empty
  band, a cut value, or an overlay that is see-through, leaves the screen, or has text below 4.5:1
  against its own background. It also gates fidelity: every `ITEMS source file must exist, be imported
  by the bench and have its bench case. True 1:1 is enforced: each block sits in a declared-width
  `[data-preview-frame]` sits inside an `overflow-x: auto` [data-preview-stage]`, no host transform may
  scale it (uniform fit-scaling is a failure now), every pixel must be reachable by scrolling, and no
  input, textarea or select value may be truncated at the block's own width. Use `npm run visual --
  --only <block-slug>` for one block, `-- --theme dark` for one theme, or `-- --widths 343` for one
  viewport. The dark run is a fresh dark `prefers-color-scheme` context and fails if the app does not
  actually apply its dark theme.

## Design skills

For any screen, UI, layout or visual style work, read the matching account skills before editing:
frontend-design and ui-craft for web UI, android-mobile-frontend-design for Android screens,
image-generation for pictures and icons, motion for animation, accessibility for a11y. When matching a
mockup, screenshot, design file or live page, also read visual-fidelity and reference-fidelity and
verify with a real visual comparison.
