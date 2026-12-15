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

## Rendering notes

- Screenshots come from the Motion Lab canvas with editor chrome hidden. MorphSlider is on slide 2 in the stills ("Frame 2"); the block keeps its own numbered frame captions on its other slides.
- ChromaGrid titles/subtitles are real atom edits made inside Motion Lab (`Evening Light`, `Steel Arches`, `Low Tide`, `Cloud Front`, `Pink Drift`, `Cumulus`). The block's shipped demo photos are left in place.
- On phone, ChromaGrid falls back to one column (its inline `--chroma-min` is 180px and the node is 369px wide), so the work list is long but no preview is cropped.
- Only the active artboard paints its background in the editor; click the DESKTOP / PHONE artboard tag to switch.
