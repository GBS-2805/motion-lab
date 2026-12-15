# Ink Studio — landing page (Motion Lab)

A first complete landing page for a small creative studio, designed on the Motion Lab canvas with real catalogue blocks and native type. Black mode, one orange accent, short copy, big type, and uncropped work previews.

## Board

- **Board file:** `ink-studio-landing.motionlab.json` (open with Motion Lab → Open board). It holds two artboards side by side: phone at x=0, desktop at x=533.
- **Presets:** both artboards start from the built-in presets and are extended to full-page height:
  - Phone: `ab-iphone` 393×852 → 393×3475.
  - Desktop: `ab-desktop` 1440×900 → 1440×2421.
- **Layers:** 17 layers per artboard — 9 real blocks plus 8 native Google Sans text layers (wordmark, nav links, section labels, footer).
- **Palette:** #050505 background, #F4F0E6 ink, #A7A296 / #B8B3A6 muted, #FF5A1F accent. Type: Google Sans.

## Blocks used (both artboards)

| Section | Block | Catalogue id | What it does |
| --- | --- | --- | --- |
| Hero eyebrow | Shiny Text (React Bits) | `reactbits-shiny-text` | One-line studio tagline |
| Hero headline | Split Text (React Bits) | `reactbits-split-text` | "WE MAKE THINGS MOVE." |
| Hero subcopy | Blur Text (React Bits) | `reactbits-blur-text` | Short one-line description |
| Hero CTA | Button (beUI) | `beui-button-base` | Orange "See the work" pill |
| Motion piece | MorphSlider (React Bits) | `reactbits-morphslider` | 5-slide showreel, drag / arrows / dots |
| Work grid | ChromaGrid (React Bits) | `reactbits-chromagrid` | 3×2 desktop, 1 column phone; 3:2 uncropped cards |
| Contact headline | Split Text (React Bits) | `reactbits-split-text` | "LET'S MAKE IT MOVE." |
| Contact subcopy | Blur Text (React Bits) | `reactbits-blur-text` | "Have a project in mind? Tell us about it." |
| Contact CTA | Button (beUI) | `beui-button-base` | Orange "hello@ink.studio" pill |

Native text layers: wordmark, WORK / STUDIO / CONTACT, SHOWREEL — 2026, SELECTED WORK, footer copyright and socials.

## Screenshots

- `ink-studio-landing-phone-393x852.png` — phone viewport (393×852).
- `ink-studio-landing-phone-full.png` — full phone page (393×3475).
- `ink-studio-landing-desktop-1440x900.png` — desktop viewport (1440×900).
- `ink-studio-landing-desktop-full.png` — full desktop page (1440×2421).

## Page content

- **ChromaGrid** (`Evening Light` / Brand film · 2026, `Steel Arches` / Title sequence, `Low Tide` / Product loop, `Cloud Front` / Campaign · 2026, `Pink Drift` / Music visual, `Cumulus` / Identity in motion): the six items are stored on each node's `blockProps.items` and replace the shipped demo photos with six dark 1200×800 placeholder stills in `public/images/ink-studio/` (`work-01-evening-light.webp` … `work-06-cumulus.webp`). Accent is `#FF5A1F`.
- **MorphSlider** slides (real showreel names): `Evening Light — Brand film`, `Low Tide — Product loop`, `Cloud Front — App film`, `Steel Arches — Titles`, `Cumulus — Data story`. The five stills stay on the block's local `/images/lab/*.webp` frames; the captions are stored on each node's `blockProps.items`.
- `blockProps` is passed through by `LabLayer` → `StudioBlockView` → `Bench` to both `ReactBitsPreview` overrides and registry demos (`MorphSliderDemo`), so the board keeps its layout, colours and block choices unchanged.

## Rendering notes

- Screenshots come from the Motion Lab canvas with editor chrome hidden. MorphSlider is paused on slide 2 for the stills: "Low Tide — Product loop" (the watch frame). The other slides use the slide names above.
- ChromaGrid's shipped demo titles and Unsplash photos are fully replaced by the page's own names, subtitles and dark artwork.
- On phone, ChromaGrid falls back to one column (its inline `--chroma-min` is 180px and the node is 369px wide), so the work list is long but no preview is cropped.
- Only the active artboard paints its background in the editor; click the DESKTOP / PHONE artboard tag to switch.

## Case study — Evening Light

A portfolio case-study page for one studio project, in the same black / cream / orange system and the same catalogue blocks as the landing page.

- **Board file:** `ink-studio-case-evening-light.motionlab.json` (two artboards: phone `ab-phone-case` 393×2335 at x=0, desktop `ab-desktop-case` 1440×2195 at x=533).
- **Cover:** `CASE STUDY — 01` label, Split Text `EVENING LIGHT`, Blur Text `A brand film about the last hour of light.`, and a single-item ChromaGrid cover still (`showInfo: false`, 16:10).
- **Short intro:** `THE BRIEF` label plus a Blur Text paragraph: `A three-minute brand film following the last hour of sun across salt flats, steel and skin.`
- **Three stills:** one ChromaGrid (3 columns desktop, 1 column phone) with custom artwork and captions: `Last light` / Film still — 01, `Watch dial` / Film still — 02, `Afterglow` / Film still — 03.
- **Credit line:** `CREDITS` label; phone stacks `CLIENT — EVENING LIGHT`, `DIRECTION & MOTION — INK STUDIO`, `SOUND — STUDIO NORTH · 2026`; desktop sets them on one line.
- **Next-project link:** `NEXT PROJECT` label, Split Text `LOW TIDE`, Blur Text `Product loop · 2026 — the next case study.`, and beUI Button `Next project: Low Tide`. It is a static board link visual; no route is wired in Motion Lab.
- **Blocks used:** `reactbits-split-text`, `reactbits-blur-text`, `reactbits-chromagrid`, `beui-button-base`, plus native Google Sans text (nav, labels, credits, footer).
- **Artwork:** `public/images/ink-studio/case-evening-light-cover.webp`, `case-evening-light-01.webp`, `case-evening-light-02.webp`, `case-evening-light-03.webp` — 1200×800 dark on-brand placeholder stills.
- **Screenshots:**
  - `ink-studio-case-evening-light-phone-393x852.png` — phone viewport (393×852).
  - `ink-studio-case-evening-light-phone-full.png` — full phone page (393×2335).
  - `ink-studio-case-evening-light-desktop-1440x900.png` — desktop viewport (1440×900).
  - `ink-studio-case-evening-light-desktop-full.png` — full desktop page (1440×2195).
