# True 1:1 Catalogue — Design

## What is wrong today

The catalogue squeezes every installed block into a ~287px card at a real phone width
(343px), then hides the consequences:

- `PreviewFit` lays a wide block out and applies `transform: scale(...)` to shrink it.
  That is not 1:1: it is a picture of the block at a size the block never has. The Table
  block is at `0.50`.
- When a block is not scaled, the card's `overflow-hidden` crops it. The Stats screenshot
  shows the right side of the card gone with no way to reach it.
- A squeezed block reflows below its own design width, so its own controls truncate their
  values (`Open Source Stri`, `Ephraim D…`). The block is not broken; the host made it
  narrower than its source ever is.
- The gate only checked 390px, so it never saw the 343px phone. It also allowed uniform
  fit-scaling, so it called Table and Stats "fine".

## Goal

Every installed block is rendered at a fixed, declared design width with **no transform
scale and no cropping**, in both themes, on both surfaces. When the phone is narrower than
that width, the block is shown inside a horizontal scroll viewport that can reach every
pixel. Nothing is scaled, nothing is unreachable, and no form value is truncated at the
block's own width.

The editor exposes the same 1:1 stage plus the controls needed to work it: any installed
block, all design tokens, stage width, order. The catalogue is imported from the four
registries in full, not a hand-picked 17.

## Non-goals

- Making a 512px block visible in full inside a 287px card. That is physically impossible
  at 1:1; horizontal scrolling is the answer, not scaling.
- Editing block source to make it responsive at phone width. Source truth means the
  installed file is what renders; reflowing it is a different, larger project.
- Upstream byte-diffing. "True to source" means the local installed file is the rendered
  component, not that the local file equals today's registry bytes.

## The 1:1 stage

`StudioBlockView` wraps every block in:

```
<div data-preview-stage style="overflow-x:auto">      // the phone-sized viewport
  <div data-preview-frame data-preview-width="600">   // the block's own width
    <InstalledBlock />
  </div>
</div>
```

- `width` comes from the item: an explicit `frame` width, else a brand default
  (beUI 640, React Bits 720, blocks.so 600, Bencho 520).
- No CSS transform is applied by the host; the gate fails any non-identity matrix in the
  chain from the block to the card.
- When `frame > viewport`, the stage scrolls. A right-edge fade and a "swipe" hint appear
  only while there is more to see; they disappear at the end.
- The stage's height is the frame's natural height, so no empty band.
- The card always starts at `scrollLeft = 0`; the gate screenshots both ends.

## Gate

Widths: 320, 343 (the reported phone), 390, 430; both themes; Catalogue and Editor.
Every card must satisfy:

1. **No scale**: the computed transform of every host frame from `[data-brand]` to the
   card is `none` or a pure translation. Any scale, including uniform fit-scaling, fails.
2. **1:1 frame**: `[data-preview-frame]` has the declared width and its rendered width
   matches it; no descendant paints outside it.
3. **Reachable**: if the stage's `scrollWidth > clientWidth`, `overflow-x` is `auto` or
   `scroll`; every pixel is reachable by scrolling.
4. **Untruncated at design width**: no `input`/`textarea` value and no select value is
   wider than its control.
5. **No unreachable clipping**: content is never cut by an `overflow-hidden` ancestor
   without a scroll container between it and the block edge.
6. **Overlays** (existing): opaque, on-screen, and text at 4.5:1 (3:1 large) in both
   themes.
7. **Fidelity** (existing): every `ITEMS` source exists, is imported by the bench and has
   its case.

Screenshots: `<slug>-left.png` and `<slug>-right.png` at 343 in each theme, plus the
overlay shots. A block passes only if both ends are reachable and measured.

## Workstreams, in order

1. **Stage + gate** (fixes the reported screenshots). Replace `PreviewFit` with the stage;
   rewrite the gate for the width matrix and the rules above; add the left/right shots.
2. **Editor control**: stage width presets (Block/375/768/1280), reorder, and a picker that
   can add any installed item. The same stage, so 1:1 holds.
3. **Full catalogue**: fetch every item from beUI (238), React Bits TS/TW (323), blocks.so
   (82) and Bencho (44); install the source files and dependencies; generate a catalogue
   manifest and lazy component map; render every item through the stage. Blocks with
   no default rendering get a required-props record until a demo is authored; the gate
   reports them explicitly instead of pretending they are fine.
4. **Full-catalogue gate**: the width matrix over every installed item, with a per-item
   status artifact; `npm run check` uses the fast path (343/390, both themes) and a
   `--all` run does the full matrix.

Skills: planning (done) → writing-plans → reference-fidelity (pin the registries and their
exact files) → executing-plans → systematic-debugging when a block still clips →
visual-fidelity/webapp-testing for rendered evidence → verification-ledger for red→green.

## Acceptance

- A 343px phone screenshot of File Upload shows the full `Open Source Stripe` value at the
  block's own width, and the stage scrolls to the Project lead field; no ellipsis on a
  value.
- The Stats card is fully reachable by scrolling and nothing is cropped by the card.
- `npm run visual` fails if any host frame is scaled, if a frame is wider than its declared
  width, if content is clipped without a scroll path, or if a form value is truncated.
- The gate's red proof: revert the stage to `PreviewFit` and the 343px run fails with
  `scaled`, `unreachable` and `truncated` findings.
