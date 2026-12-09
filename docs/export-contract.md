# Block export contract — v1

Status: v1 built for one block. HTML, CSS and a folder `.zip` (index.html,
block.css, motionlab.block.json, assets/) ship with CSS variables, rem/em type,
piece motion keyframes and a reduced-motion stop. Layout markup still comes from
the live card; the record owns the frame, piece CSS and motion. Folder assets
are written for remote images only when the fetch succeeds.

## 1. Goal

Every block on a board becomes a small, self-contained folder. It looks and moves
like the canvas, runs with no editor and no network, and carries no Tailwind at
runtime.

## 2. Output

```
my-block/
  index.html
  block.css
  frame.html               the block in a fixed frame (GrapesJS-style preview)
  block.js                 only when the block needs the pointer or physics
  assets/                  images, fonts, icon files actually used
  motionlab.block.json     manifest: shadcn registry fields, source, tokens, pieces
```

Export is a `.zip` of that folder. The editor also writes one PNG still at the
block's recorded size, drawn from the same HTML and CSS. A single-file mode
inlines CSS, JS and images for small blocks.

## 3. One source of truth

The canvas, the piece editor and the exporter read the **same record**: the node
plus its piece edits. The exporter renders that record. It never reads the live
DOM and never re-parses the page.

## 4. Piece identity

Each block instance gets `pieceId` values at drop time (`p1`, `p2`, …). They are
stored on the node, not on the DOM. An edit record:

```ts
interface PieceEditV2 {
  v: 2;
  pieceId: string;              // "p7"
  path: string;                 // "div.card>h3:nth-child(2)" — fallback only
  css: Record<string, string>;   // {"color": "#E3B4F5", "font-size": "18px"}
  text?: string;
  icon?: string;
  src?: string;
}
```

Matching order: `pieceId` in the block's DOM map, then `path`, then text hash.
An edit is never applied by position alone.

## 5. Wrapper and isolation

```html
<div class="ml-block" data-block="bs-hero-1" data-export="1">
  <div class="ml-scene"> …block markup… </div>
</div>
```

- `contain: layout paint style;` on `.ml-block`.
- Every exported class starts with `ml-`. No global selectors.
- The block owns its layout box. It never assumes a parent width beyond the one it
  was dropped at.

## 6. Tokens

Every value a person can change becomes a CSS custom property on `.ml-block`:

```
--ml-bg, --ml-fg, --ml-muted, --ml-accent,
--ml-radius, --ml-font, --ml-leading, --ml-tracking
```

A piece override is a variable plus one rule:

```css
.ml-block { --ml-p7-color: #E3B4F5; }
.ml-p7 { color: var(--ml-p7-color); }
```

Rule: no hard-coded colour, size or font in the exported CSS. If it can change in
the sheet, it has a variable.

## 7. Type

- Family: a shipped `.woff2` in `assets/`, or a system stack. Never a live Google
  Fonts URL.
- Size in `rem`, line height unitless, letter spacing in `em`.
- Text keeps the editor's line height and tracking exactly.

## 8. Motion

- Value motion (opacity, transform, colour) becomes `@keyframes` plus `animation`.
- Springs become a CSS `linear()` curve, sampled at 20 points from the same
  damped spring the editor ran (stiffness, damping, mass). Eases stay a
  `cubic-bezier`. CSS runs both with no JavaScript.
- Scroll or pointer driven motion lives in `block.js`. Without that file the block
  shows its rest state.
- Every animation has a `prefers-reduced-motion: reduce` block that stops it.
- No motion library ships with the block.

## 9. Images and icons

- Raster: a file in `assets/`, with `width` and `height` set, `loading="lazy"`,
  WebP when re-encoded.
- SVG icons: inline `<svg>`, so `currentColor` recolours them.
- A black PNG with transparency recolours through `mask-image` plus
  `background-color`. Pure CSS, no JavaScript.

## 10. Two modes, one record

- `css`: no JavaScript. Static look plus CSS motion. Default.
- `full`: the same output plus `block.js`.

## 11. Determinism

The same board gives the same bytes: stable ids, sorted keys, no timestamps in the
markup. The manifest holds the date and the source id.

## 12. Checks before a block counts as exportable

1. Open `index.html` from disk with the network off: no console errors, no missing
   files.
2. Static state matches the canvas at the block's own width, pixel diff under 1%.
3. Reduced motion: nothing moves.
4. Keyboard reaches every control, with a visible focus ring.
5. Text at 200% does not clip.
6. Under 200 KB per block before images.

## 13. Not exported

Editor chrome, hit boxes, selection, grid, artboard frame (unless the mockup export
is chosen), dev logs.

## 14. Versioning

`data-export="1"` on the wrapper and `exportVersion: 1` in the manifest. A breaking
change goes to 2, and the editor reads both.

## 14a. Manifest fields

The manifest carries the shadcn `registry-item` fields (`$schema`, `name`,
`type`, `title`, `dependencies`, `registryDependencies`, `files`, `categories`,
`meta`), so a registry reader can list or install the folder. The Motion Lab
fields (`format`, `exportVersion`, `exportedAt`, `source`, `tokens`, `frame`,
`pieces`) stay as they were. New fields are additive, so `exportVersion` stays 1.

## 15. What this forces on the piece editor (step 1)

- Piece ids exist before any edit UI ships.
- Edits are stored as clean CSS declarations. `!important` is not used, and never
  exported.
- One edit maps to one CSS declaration or one text, icon or image replacement.
  If it maps to neither, it cannot ship.
- Font family, size, weight, line height and letter spacing are first-class
  properties, not inline strings.
