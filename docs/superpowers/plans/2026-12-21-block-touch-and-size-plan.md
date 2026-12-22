# Block Touch and Size Plan

> Merged into `2026-12-21-ink-native-combined-plan.md` on 2026-12-21. Use the combined plan.

Date: 2026-12-21
Status: Draft 3. Decisions locked. No code is written yet.
Scope: Android app only (`ink-native/`, the Kotlin "Ink Studio" app). No changes to the web app or to `src/ink/`.

## 0. Decisions from review (Draft 2)

- **Android only.** All work is in `ink-native/` (Kotlin, Jetpack Compose, Android `WebView`). The web Ink editor is out of scope.
- **Blocks stay web pages in a native WebView.** That is how they work now and it is the right base: a block is real HTML/CSS/JS rendered in a `WebView`, while the editor around it (selection, move, resize, fit, atom editing) is native Kotlin. The plan adds small native measurement and transform code around the WebView so blocks behave like native canvas objects.
- **Fit means full board width, where it applies.** Layout blocks (cards, forms, lists, tables, dashboards, menus, dialogs, sections) fit the artboard width.
- **Fit depends on the block.** Buttons, toggles, sliders, badges, small widgets and effects must not be stretched to the board width. They fit to their own visible content box.
- **No new schema fields for other apps.** Any new fit metadata is native-side and optional. The board file schema does not change.

### 0.1 Answers locked in Draft 3

1. **COMPACT natural scale:** 1 CSS px = 1 dp. A 140-px button shows at 140 dp.
2. **Fill width for COMPACT blocks:** yes. A compact block gets two actions: "Fit" (natural size, centred) and "Fill width" (scale its content box to the artboard width, flush left).
3. **`fit` overrides:** yes. Add a curated starter `fit` field to `ink-native/app/src/main/assets/block_catalogue.json` now for known buttons, controls and full-bleed effects, and keep the runtime size check as a safety net.

## 1. What the user reported

- Blocks are somewhat editable, but dragging them is hard.
- Interacting with blocks and activating their controls does not work most of the time.
- Blocks are hard to adjust to the right size to fit the artboard device mockup.

## 2. What the code does now

A "live block" is a `SceneNode` with `htmlBlockId` set. It renders a real bundled block page in a `WebView` at a 520 CSS-px layout width, scaled uniformly to `node.width` (`ScaledBlockContainer` in `BlockAtomsEngine.kt`). Its height is always reset to `natH * node.width / 520` when the page reports its natural height (`updateBlockEngineState` in `StudioViewModel.kt`). The 520-wide page is the source of truth for content size.

### 2.1 Why dragging is hard

- The canvas and the live page compete for the same touch area. A selected live block forwards touches inside its body to the `WebView` (`liveBlockTouchFraction` in `CanvasGestures.kt`, called from the pointer loop in `VectorCanvasView.kt`).
- The canvas keeps only a 4 dp strip *inside* the block edge (`borderDp = 4f`) for moving, and 24 dp-radius circles *inside* each corner for resizing. A finger is about 48 dp wide. So on a selected block there is no comfortable place to grab and drag. Touching the body scrolls, clicks a control, or does nothing.
- The web editor (`src/ink/components/LKLayer.tsx`) uses an 18 px grab band *outside* the block (`GRAB = 18`). The Android port shrank that band to 4 dp and moved it inside the block. (Read for reference only; no web change is planned.)
- An unselected block can be dragged on the first touch (hit test starts `MOVE`). After one tap it is selected and that stops working, which feels random.

### 2.2 Why interaction and activation fail

1. **Corner and edge taps are eaten.** `liveBlockTouchFraction` returns null inside `borderDp` of the edge and inside `handleRadiusDp` (24 dp) of every corner. Block controls that sit near a block edge or corner (most header buttons, tabs, chips) are dead zones for the live page and start move/resize instead.
2. **Only one pointer is forwarded.** `LiveBlockTouchController` in `BlockAtomsEngine.kt` hard-codes one pointer with id 0 and sends every event to the container view. A second finger inside the block is not forwarded. It reaches the canvas and starts pinch zoom.
3. **Touches are forwarded through the scaled container.** `send()` dispatches to `ScaledBlockContainer` (a `FrameLayout` that scales its `WebView` child), not to the `WebView` in its own coordinates. Any mismatch in the child's scale/translation moves the tap off its target.
4. **Interactive state has too many gates.** `interactiveLiveNode` returns null when the block is not the only selection, a sheet is open, atoms mode or text edit is open, the tool is not Select, the board is playing, or `boardResting` is false. `boardResting` is false for 130 ms after blocks are added or removed, and that 130 ms also fades the live page to alpha 0. A tap in that window is lost.
5. **Selection and activation are unclear.** The first tap on an unselected block only selects it and is not sent to the page. The second tap is sent to the page. Nothing on screen tells the user which state the block is in, so a control tap that only selects feels like a broken button.
6. **Atoms mode hides the live page.** A tap on the selected block's border, or a double-tap on it, enters atoms mode (`EnterAtomMode`). There is no Back handler for atoms mode, and its pick overlay replaces the live interaction.

### 2.3 Why sizing to the artboard is hard

1. **Drops ignore the artboard.** `HtmlBlockRules.buildHtmlBlockNode` always uses `DEFAULT_WIDTH = 420`, `DEFAULT_X = -15`, `DEFAULT_Y = 65`. On a 390-wide phone artboard the block is wider than the board and hangs 15 px off each side from the start.
2. **Every block is treated as a page.** The node box always represents the full 520-wide, `natH`-tall page, including the empty space around a small widget. A button page centred in a 390 × 244 box has a 390 × 244 selection, move and tap area for a 100 × 40 button. Fit-to-board makes no sense for such a box.
3. **Height is not really the user's to set.** The Inspector shows an editable `HEIGHT` field (`WebPanelsBAssets.kt`, `WebLayerInspector`), but `updateBlockEngineState` overwrites the node height from `natH * width / 520`. Typing a height either does nothing or is undone on the next engine report. Typing a width does not update the height until the page reports again, so the block is briefly squashed.
4. **Resize does not snap to the artboard.** Corner resize in `CanvasGestures.kt` (`CanvasGestureMode.RESIZE`) is uniform scale only on touch (`shiftKey` is false on touch) and snaps to an 8 px grid at best. It has no "snap to board width" point and no size readout while the finger covers the corner handle.
5. **No fit action.** There is no "Fit to board" control on the canvas or in the Inspector. The user must drag a corner by eye, or open the sheet and type into a 33 dp-high field with ~7.8 sp text.

## 3. Goal

On a phone, with one thumb:

- Move a selected block by a clear, large surface that never steals taps from the block's own controls.
- Use the selected block's own controls (buttons, tabs, inputs, sliders, menus) with one tap, reliably, including near edges and corners.
- Fit a block to the artboard with one action: full board width for layout blocks, natural content size for compact blocks (buttons, toggles, small widgets, effects).
- Keep width, height, the visible content and the selection box on the same rectangle at all times.

Non-goals:

- No web app changes.
- No change to the board file schema.
- No change to block content or block pages.
- No new dependencies.
- No rework of how blocks are selected in the catalogue or how atoms are edited, except the entry and exit rules in 4.1.

## 4. Design

### 4.1 Separate "use the block" from "move the block"

Keep the web model, but make the bands real finger targets on the outside of the block:

- **Body of a selected live block = live page.** Every touch inside the block rectangle goes to the block's `WebView`. Remove the inner 4 dp border strip and the inner 24 dp corner exclusions from `liveBlockTouchFraction`. Only the ATOMS pill and the controls in this section sit above it.
- **Unselected block = pick and move.** First touch on an unselected block selects it and starts a move (as today). A tap without movement just selects it.
- **Selected block gets real canvas controls outside the block:**
  - A **move grip**: a 48 dp-tall pill bar centered on the top edge, just outside the block (like the ATOMS pill, but always visible while selected and not in atoms mode). Dragging it moves the block. Tapping it does nothing else.
  - An **outer drag band**: 20 dp outside the block on all sides (between the grip and corner handles). It also moves the block.
  - **Corner resize handles**: 48×48 dp hit areas centered on each corner, drawn outside the block so they do not cover the block body. These resize instead of forwarding touch.
  - The existing **rotate knob** stays above the top edge.
- **Atoms mode** is entered only from the ATOMS pill (remove EnterAtomMode on border tap and double-tap inside the block). Back exits atoms mode. While atoms mode is open, the block body stays non-interactive as today.
- **Visual state:** a selected live block shows its outline, the move grip, four corner handles, and the ATOMS pill. No extra mode switch is needed. The rule is: tap once to select; tap controls on the selected block to use them; drag the grip or outer band to move; drag a corner to resize.

Why not a Move/Use toggle chip: it adds a state the user must remember and an extra tap before every interaction. Out-of-body handles give both jobs a stable target at the same time.

### 4.2 Make live touch reliable

In `BlockAtomsEngine.kt` (`LiveBlockTouchController`, `LiveBlockWebSurface`, `ScaledBlockContainer`) and `VectorCanvasView.kt`:

- **Forward directly to the `WebView` in its own coordinates.** Map the node fraction to the page CSS point through the content-box transform (4.4) and send it as `WebView` pixels. Do not route through the scaled container.
- **Forward all active pointers** while a live gesture owns the canvas. Build multi-pointer `MotionEvent`s with the real pointer ids and the correct `ACTION_POINTER_DOWN/UP/MOVE` action. While a live pointer is active, the canvas must not start pinch zoom, pan or marquee from other fingers.
- **Remove the `boardResting` gate** from `interactiveLiveNode` and from the touch forwarder. Keep the fade-in for newly mounted pages only, and do not set the selected block to alpha 0 on engine reports.
- **Keep the live page mounted and interactive** while the block is the single selection, Select tool is active, no sheet/edit/atoms/playback is open, and the block is visible and unlocked.
- **Keep page focus** for text inputs, and clear it when leaving live mode (existing `clearFocus`).
- **No tap swallow on the block body:** remove the path where a border tap on a selected block enters atoms mode.

### 4.3 Block fit classes (new in Draft 2)

Every live block belongs to one of two fit classes. The class decides what the node box means and what "Fit" does.

- **LAYOUT** — blocks that are full surfaces: forms, logins, onboarding, tables, dashboards, stats, lists, sidebars, command menus, dialogs, chat, AI panels, sections, hero/feature/pricing cards, and full-bleed effects and backgrounds.
  - Node box = the block's full content column.
  - **Fit** = node width becomes the artboard width (minus no margin; full width). `x = artboard.x`. Height follows content height at that width. Resize snaps to artboard width.
- **COMPACT** — blocks that are a single widget or small control: buttons, action-swap, toggles, sliders, like, checkbox, radio, switch, badges, loaders, small text effects (split/blur/shiny text), micro widgets.
  - Node box = the visible widget box, not the 520-px page with empty space around it.
  - **Fit** = set the block so the widget fits the board at natural scale (1 CSS px = 1 dp), and only scale down when the widget is wider than the board. Centre it horizontally inside the artboard, keep `y`. Normal Fit never stretches a button to 390 px.
  - **Fill width** = a second, explicit action for compact blocks that are designed to stretch (full-width CTA buttons, banners). It scales the widget's content box to the artboard width: `width = artboard.width`, `x = artboard.x`, `y` clamped, height derived from the content aspect ratio. The scale is uniform, so the block keeps its own look. Normal Fit stays the default.
  - Width/height stay linked by the content aspect ratio. Corner resize scales the widget.

Class rule (native Kotlin, one pure function so it can be tested):

1. An explicit `fit` field on the catalogue record wins (`"layout"` or `"compact"`). It is optional and lives in `block_catalogue.json` (native asset); nothing changes in the board file. For the starter set, write `fit` on the known compact items (the `beui` `micro` controls, the button/toggle/slider/switch/checkbox/radio/like/badge/chip/loader/bell/reaction blocks, small text effects such as split/blur/shiny text) and on the known full-bleed effects (`beui-shader-background`, `beui-wave-reveal` and the other pure background blocks). Do not mark lists or tables as effects: for example `blocksso-grid-list-01..03` is a data list and stays LAYOUT. Leave all other records without the field so the rule below decides.
2. Otherwise use the record's brand, category and slug:
   - `beui` category `micro` → COMPACT, except slugs with `card`, `list`, `menu`, `panel`, `section`, `hero`.
   - slugs or names with `button`, `toggle`, `slider`, `switch`, `checkbox`, `radio`, `like`, `badge`, `chip`, `loader`, `spinner`, `cursor`, `text` effects → COMPACT.
   - slugs with `background`, `shader`, `particle`, `wave`, `grid`, `noise`, `aurora`, `starfield`, `metaball` → LAYOUT (full-bleed effect).
   - everything else (`blocksso` categories and `beui` `components`/`blocks`/`charts`/`agents` that are not listed above) → LAYOUT.
3. A size check corrects obvious mistakes at runtime: after measurement, if a LAYOUT block's visible content is narrower than 60% of the 520 page and shorter than 160 px, treat it as COMPACT for Fit. If a COMPACT block has content that fills the 520 width, treat it as LAYOUT. The user can still resize freely either way.

### 4.4 Measure the visible content box and crop the page to it (new in Draft 2)

The engine already walks the block page and reports every atom in 520-page coordinates, plus the `bg` root box (`blockAtoms.ts`, `BlockAtomsEngine.kt`). Use that to give the node a real content box:

- **Extend the engine report** with `contentBox` in 520-page CSS px: `{x, y, w, h}` = union of the visible, painted atom rects (text, buttons, inputs, images, panels), clamped to the page. Exclude the `bg` atom when it spans the whole viewport (it is the page, not content). For full-bleed effects, where the only atom is the page background, `contentBox` = the full viewport so the effect keeps filling the block.
- **Store `contentBox` per node** in the UI state, next to `blockAtomNatH` (for example `blockContentBox: Map<String, BlockContentBox>`). No board schema change: it is measured, not saved.
- **Generalise the page transform.** `ScaledBlockContainer` currently maps the whole 520-wide page to the node box. Give it a content box: scale = `node.width / contentBox.w`, translate by `-contentBox.x * scale, -contentBox.y * scale`, clip to the node box. This is the same math as `ScaledPieceContainer` (the existing piece clip). Result:
  - a COMPACT button block shows just the button, tightly boxed;
  - a LAYOUT block shows its content column (or the full page for effects);
  - the node box, the live page, the atom overlay and forwarded touches all use the same transform.
- **Derived height.** `node.height = contentBox.h * node.width / contentBox.w`. Width is the only free dimension. Apply it in the same state update when width changes, and again on each engine report.
- **Atoms overlay and text edit** map through the same content box so highlights stay on the widget text.

### 4.5 Fit and resize to the artboard

- **Drop uses the class.** `HtmlBlockRules.buildHtmlBlockNode` no longer uses the fixed 420 / −15 / 65:
  - LAYOUT: `width = artboard.width`, `x = artboard.x`, `y` at the drop point clamped inside the board.
  - COMPACT: `width = contentBox.w` at natural scale (1:1), `x` centered in the artboard, `y` at the drop point clamped inside the board. Until the first measurement arrives, use the 420 default then settle; the node does not jump once the box is known.
- **Fit actions.** Add one pure helper with an explicit mode: `fitBlockToBoard(node, artboard, contentBox, fitClass, fill: Boolean)`:
  - LAYOUT (always fills): `width = artboard.width`, `x = artboard.x`, `y` clamped, height derived.
  - COMPACT, Fit (`fill = false`): natural width `contentBox.w` (or `artboard.width` when wider than the board), `x = artboard.x + (artboard.width - width) / 2`, `y` clamped, height derived.
  - COMPACT, Fill width (`fill = true`): `width = artboard.width`, `x = artboard.x`, `y` clamped, height derived (`contentBox.h * artboard.width / contentBox.w`).
  - Expose on canvas: the selection pill shows "Fit" for a LAYOUT block, and two chips "Fit" and "Fill" for a COMPACT block (both at least 44 dp tall).
  - Expose in Inspector → POSITION & SIZE for a live block: "Fit to board" for LAYOUT; "Fit content" and "Fill board width" for COMPACT as full-width buttons.
  - Both actions are one history step, so one Undo reverts them.
- **Resize snaps to the board.** During corner resize:
  - LAYOUT: snap `width` to `artboard.width`, 75% and 50% of it within 8 dp, with a haptic tick. Show a small width badge above the block while resizing ("390 px · Board width").
  - COMPACT: snap `width` to the natural content width within 8 dp ("natural size") and to the artboard width within 8 dp ("board width").
  - Resize stays uniform (one scale) and only changes width; height follows at once using the last known `contentBox`.
- **Inspector.** For live blocks:
  - `HEIGHT` is read-only and shows the derived value.
  - `WIDTH` is editable and updates height at once.
  - Add − / + step buttons next to `WIDTH` for thumb use, and the "Fit to board" button.
  - Keep the existing POSITION fields and constraints.

### 4.6 Selection pill overlay and placement

The selection pill currently sits just below the selection box. For a live block, the move grip sits above the block and the corner handles extend 24 dp outside the block, so the pill placement must avoid the handles and the bottom thumb bar. Reuse the existing clamped placement math and add a test for a block that fills the board. For a COMPACT block the selection box is now small, so the pill must not cover the widget or its ATOMS pill.

## 5. Phases

Each phase ends with `cd ink-native && JAVA_HOME=/tmp/jdk21 ANDROID_HOME=/tmp/android-sdk PATH=/tmp/jdk21/bin:/tmp/android-sdk/platform-tools:$PATH ./gradlew testDebugUnitTest lintDebug assembleDebug --no-daemon`.

### Phase 1 — Hit zones and gesture machine

Files: `ui/canvas/CanvasGestures.kt`, `ui/canvas/VectorCanvasView.kt`, `test/.../CanvasGestureMachineTest.kt`.

- Add pure helpers for the selected live-block controls: `liveBlockBodyFraction(...)` (whole rect, no inner border or corner exclusions) and `liveBlockChromeHit(...)` (move grip, outer 20 dp band, outside corner handles).
- Change `onPointerDown` order: corner handles → move grip → outer band → live body → existing node hit test.
- Remove EnterAtomMode on border tap and double-tap; keep ATOMS pill entry.
- Tests: interior point 2 dp inside an edge and inside a 24 dp corner goes to the live body; point 10 dp outside an edge is a move band; corner point 20 dp outside opens resize; ATOMS pill still enters atoms mode; unselected first drag still moves.

### Phase 2 — Content box measurement and page crop

Files: `ui/studio/BlockAtomsEngine.kt`, `model/StudioModels.kt` (new `BlockContentBox` value class only), `viewmodel/StudioViewModel.kt`, `ui/canvas/VectorCanvasView.kt`.

- Engine computes and reports `contentBox` (union of painted atoms, excluding a full-viewport `bg`; full viewport for effects with no other atoms).
- ViewModel stores `blockContentBox[nodeId]` and derives node height from `contentBox.h * width / contentBox.w`.
- `ScaledBlockContainer` gains a content-box mode (scale + translate + clip, same math as `ScaledPieceContainer`). Atom overlay, inline atom editing and touch forwarding use the same transform.
- Tests: union of rects with and without `bg`; full-bleed fallback; derived height for a 520 × 800 content box at width 390 and for a compact 140 × 44 box at natural width; mapping node fractions to page CSS points.

### Phase 3 — Live touch bridge

Files: `ui/studio/BlockAtomsEngine.kt`, `ui/canvas/VectorCanvasView.kt`, `ui/canvas/CanvasGestures.kt`.

- Send pointer events straight to the `WebView` in its own pixel space through the content-box transform; support multiple pointers; block canvas pinch while a live pointer is active.
- Remove `boardResting` from `interactiveLiveNode` and from the touch gate.
- Add `BackHandler` for atoms mode.
- Tests: unit-test the fraction-to-WebView-pixel mapping (including scaled and compact nodes); two live pointers produce `ACTION_POINTER_DOWN` and `MOVE`.
- Emulator check on a real block with buttons, an input, a slider and a popover: tap each control five times from cold select and five times while selected; every tap must reach the control. Do this at normal zoom and while zoomed out.

### Phase 4 — On-canvas controls

Files: `ui/canvas/VectorCanvasView.kt`, `MainActivity.kt` (if the pill placement needs state).

- Draw the move grip (48 dp bar above the block, test tag `block_move_grip`), outside corner handles (`block_resize_nw`, etc.), and keep the rotate knob.
- Keep the selection pill clear of the new controls and the bottom bar.
- Emulator: drag by the grip, drag by the outer band, resize from each corner, open the ATOMS pill, exit atoms with Back, use a control in the block, then drag by the grip again.

### Phase 5 — Fit classes and sizing

Files: `data/BlockFamilies.kt` or a new `data/BlockFitClasses.kt`, `ui/studio/BlockAtomsEngine.kt`, `engine/HtmlBlockRules.kt`, `ui/canvas/CanvasGestures.kt`, `viewmodel/StudioViewModel.kt`, `ui/sheets/WebPanelsBAssets.kt`, `ui/canvas/VectorCanvasView.kt` (selection pill), tests.

- Add the optional `fit` field to `HtmlBlockRecord` (`HtmlBlockCatalogue.kt`) and write the curated starter overrides into `ink-native/app/src/main/assets/block_catalogue.json` (compact controls and text effects, full-bleed effects; see 4.3).
- Add `blockFitClassFor(record, contentBox)` with the rule in 4.3 and the `fit` override.
- Drop uses the class (4.5).
- Add `fitBlockToBoard(..., fill)`; wire the selection pill chips ("Fit" for LAYOUT; "Fit" and "Fill" for COMPACT) and the Inspector buttons ("Fit to board" for LAYOUT; "Fit content" and "Fill board width" for COMPACT).
- Snap resize (board width / 75% / 50% for LAYOUT; natural size and board width for COMPACT) with a readout badge; derived height applied in the same state update; HEIGHT read-only for live blocks; add − / + width buttons.
- Tests: class rule for a button, a toggle, a text effect, a full-bleed effect, a login form, a stats card, a `grid-list` (must stay LAYOUT) and an override; drop geometry for LAYOUT and COMPACT; `fitBlockToBoard` for LAYOUT, COMPACT Fit and COMPACT Fill width; width change updates height in the same state update; snap selects the right target within 8 dp and not beyond it; a catalogue asset test that every `fit` value is `layout` or `compact` and only known ids carry it.

### Phase 6 — Verification and handoff

- Full Android checks pass (tests, lint, assembleDebug).
- Emulator walkthrough on a 390 × 844 board: drop a LAYOUT block and a button block; check the button is boxed tightly and centred, the layout block fills the width; use controls in both; drag by grip and band; resize with snap; Fit to board; undo/redo; save and reload; export HTML.
- Rebuild `ink-one-finger-debug.apk` and list what still needs a real phone test (finger feel, multi-touch inside blocks, keyboard/IME for block inputs, WebView scroll, real device WebView version).
- Update `ink-native/PLAN-STATUS.md`.

## 6. Decisions made (Draft 3)

1. COMPACT natural scale is 1 CSS px = 1 dp (a 140-px button shows at 140 dp).
2. COMPACT blocks get "Fit" (natural, centred) as the default, plus "Fill width" (full board width, uniform scale) for buttons that should stretch.
3. The optional `fit` field is added to `block_catalogue.json` now with a curated starter set of compact controls, text effects and full-bleed effects. The runtime size check stays as a safety net.

No open questions remain. Ready for execution when asked.
