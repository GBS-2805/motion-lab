# True 1:1 Catalogue Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use `executing-plans` to work this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Render every installed block at a declared 1:1 width in a scrollable stage, gate that at phone widths in both themes, give the editor control of the stage, and import the four registries in full.

**Architecture:** `StudioBlockView` owns a stage (`overflow-x:auto`) and a fixed-width frame; no host transforms. The visual check measures the frame, scroll reachability, truncation and overlays at 320/343/390/430. The catalogue and editor both render through the stage. A generated manifest and lazy map serve the full installed set.

**Tech Stack:** React 19, Vite 8, Tailwind 4, Playwright (headless Chromium), shadcn registries.

**Spec:** `docs/superpowers/specs/2026-12-06-true-1-1-catalogue-design.md`

## Global Constraints

- Preview is the Vite dev server only; no `vite preview`, no Sites deployment.
- No block source may be modified to fit the host. The installed file is the source of truth.
- No CSS scale transforms in the preview chain, including uniform fit-scaling.
- At the block's declared width, form values and select values must not be truncated.
- Every finding exits 1; `npm run check` = typecheck + visual.

---

### Task 1: Replace PreviewFit with the 1:1 stage

**Files:**
- Modify: `src/app/studio/Block.tsx`
- Modify: `src/lib/studio.ts` (brand frame widths, optional item `frame`)

**Interfaces:**
- Produces: `PREVIEW_WIDTH: Record<BrandId, number>`; `StudioBlockView` renders
  `[data-preview-stage]` and `[data-preview-frame][data-preview-width]`.

- [ ] **Step 1:** Add `PREVIEW_WIDTH` with beUI 640, React Bits 720, blocks.so 600, Bencho 520.
- [ ] **Step 2:** Wrap `Bench` in the stage/frame in `StudioBlockView`; delete `PreviewFit` and its four
      usages; keep `TimelineBench`, `LoginBench` and the content props.
- [ ] **Step 3:** Add the overflow fade/hint to the stage (only while scrollable).
- [ ] **Step 4:** Run `npx tsc --noEmit`. Expected: exit 0.
- [ ] **Step 5:** Open `/lab` at 343 in the dev server; File Upload shows the full value and the
      stage scrolls to Project lead; Stats scrolls to its right edge.

### Task 2: Gate true 1:1 at the reported widths

**Files:**
- Modify: `scripts/visual-check.mjs`

**Interfaces:**
- Consumes: the stage/frame attributes from Task 1.
- Produces: findings `scaled`, `unreachable`, `truncated`, `spill`; left/right shots.

- [ ] **Step 1:** Add the width matrix 320/343/390/430 per theme; catalogue at all, editor at 343/390.
- [ ] **Step 2:** In `measureCard`, assert the host chain has no non-identity matrix; measure the frame
      against `data-preview-width`; flag descendants outside the frame.
- [ ] **Step 3:** Flag truncation in inputs, textareas and select values; flag clipped content with no
      scroll container.
- [ ] **Step 4:** Screenshot the card at `scrollLeft=0` and at `scrollLeft=scrollWidth` at 343.
- [ ] **Step 5:** Run the gate with the stage. Expected: 0 broken.
- [ ] **Step 6:** Red proof: restore `PreviewFit`/`scale` temporarily. Expected: exit 1 with `scaled`
      and `unreachable` findings. Revert.

### Task 3: Editor control

**Files:**
- Modify: `src/app/studio/Editor.tsx`
- Modify: `src/app/studio/Block.tsx` (accept `frameWidth`)

- [ ] **Step 1:** Add a stage-width control (Block default / 375 / 768 / 1280) that passes `frameWidth`.
- [ ] **Step 2:** Add Up/Down reorder controls per block and a searchable item picker that calls `onAdd`.
- [ ] **Step 3:** `npx tsc --noEmit`; gate at 343. Expected: exit 0.

### Task 4: Install the four catalogues

**Files:**
- Create: `scripts/install-catalogue.mjs`, `src/studio/installed.ts` (generated), `src/studio/frames.ts`
- Modify: `src/studio.ts` (merge generated items), `src/app/studio/Block.tsx` (generic renderer)

- [ ] **Step 1:** Fetch the per-item JSON for beUI, React Bits TS/TW, blocks.so and Bencho; write files into
      `src/components/vendor/<brand>/<name>/`; record deps and sources in the manifest.
- [ ] **Step 2:** Install the union of dependencies once; `npx tsc --noEmit` must stay green.
- [ ] **Step 3:** Generate a lazy component map; render a generic item through the stage with no host props.
- [ ] **Step 4:** Blocks with required props get an `needsDemo` status; the gate reports them by name.
- [ ] **Step 5:** Add all items to the catalogue with install command, deps and source.
- [ ] **Step 6:** Run the fast gate (343/390) over the catalogue; record the per-item status.

### Task 5: Full-catalogue gate and handoff

- [ ] **Step 1:** `npm run visual -- --all` runs every width for every item, writes
      `artifacts/visual/status.json`.
- [ ] **Step 2:** `npm run check` stays the fast gate.
- [ ] **Step 3:** Final screenshots at 343, light and dark, File Upload and Stats included.
- [ ] **Step 4:** Report every installed item that cannot render without authored props, with its file and
      install command — no claiming it works.
