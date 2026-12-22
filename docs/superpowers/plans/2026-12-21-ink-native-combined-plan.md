# Ink Native Combined Plan — Snapshot Port + Block Touch and Size

Date: 2026-12-21
Status: Draft 1 (combined). Plan mode; no app code changed yet.
Supersedes:

- `2026-12-21-block-touch-and-size-plan.md` (Draft 3, decisions locked)
- `2026-12-21-ai-studio-snapshot-take-plan.md` (Draft 1, review and take plan)

Scope: Android only (`ink-native/`, the Kotlin "Ink Studio" app). No web app changes. No new dependencies. No change to the saved board file schema (new model fields always have defaults).

Source snapshot: Google Drive file `composite-ink-dec-21-2026-9-10-19-am.zip`
(74,210,662 bytes, id `16LP4EcZ_W09ReRknus1qDgKSnCqYdH3t`, modified 2026-12-21 17:23 UTC).
Local copy for this session: `/tmp/gdrive/ai/` (re-download from Drive if the VM is reset).

## 1. Decisions locked

From the block touch and size plan (Draft 3):

1. COMPACT blocks use natural scale: 1 CSS px = 1 dp. A 140-px button shows at 140 dp.
2. COMPACT blocks get two fit actions: **Fit** (natural size, centred) and **Fill width** (scale the content box to artboard width, flush left).
3. A curated starter `fit` field is added now to `ink-native/app/src/main/assets/block_catalogue.json`. The runtime size check stays as a safety net.
4. Blocks stay web pages in a native `WebView`. The editor around them (selection, move, resize, fit, touch routing, content crop) is native Kotlin.

From the snapshot review:

5. The snapshot is from an **older base without our mobile one-finger UI**. Never replace our files with snapshot files. Port by hand, feature by feature.
6. Keep our build setup (Gradle 8.11.1, AGP 8.9.1). Do not take the snapshot's Gradle 9.3.1 / AGP 8.11.1 wrapper.
7. Do not take the snapshot's `SheetMetrics` changes, removal of `SheetTab.FRAME`, or removal of `SelectionActionBar`.

Proposed defaults for the three remaining snapshot questions (confirm before Phase 2):

- Keep `FRAME` in the 4-group sheet strip, inside the **Assets** group.
- Keep our `MobileGuide` as the only onboarding. Do not add `FirstRunTipsOverlay`.
- Build an APK for the phone after Phase 1 and after the last phase.

## 2. Sources and what is true

### 2.1 The AI Studio snapshot

- Full Kotlin project: 77 source files, 43,212 lines (our `ink-native/`: 72 files, 39,781 lines).
- Assets match ours: `block_catalogue.json` and `catalogue_items.json` are byte-identical, and both have 259 block HTML pages. The zip only leaves out some source-only web folders.
- **Checked:** copied to `/tmp/gdrive/ai-build` and ran `./gradlew testDebugUnitTest --no-daemon`.
  Result: `BUILD SUCCESSFUL`. 26 suites, 133 tests, 0 failures.
- **Not checked:** not run on a device or emulator. Claims about wheel rotation, FPS, startup and WebView crashes come from the snapshot's own notes.
- **Behind our tree:** it has no `GuidePrefs.kt`, `MobileGuide.kt`, `CanvasQuickMenu.kt`, `CanvasRotateHud.kt`, `ToolWordCanvas.kt`. It also drops `SheetTab.FRAME`, drops `SelectionActionBar`, and changes sheet height rules. `ink-native/` is gitignored, so there is no automatic merge.

### 2.2 The block touch and size problem

A live block is a `SceneNode` with `htmlBlockId`. It renders a bundled block page in a `WebView` at a 520 CSS-px layout width, scaled uniformly to `node.width` (`ScaledBlockContainer` in `BlockAtomsEngine.kt`). Its height is always reset to `natH * node.width / 520` (`updateBlockEngineState` in `StudioViewModel.kt`).

Why dragging is hard:

- The canvas keeps only a 4 dp strip inside the block edge (`borderDp = 4f`) and 24 dp-radius circles inside the corners for resize. A finger is about 48 dp wide.
- An unselected block can be dragged on first touch. After one tap it is selected, and that stops working. It feels random.

Why interaction and activation fail:

1. Corner and edge taps are eaten by `liveBlockTouchFraction` (inner border and inner corner exclusions).
2. Only one pointer is forwarded (`LiveBlockTouchController` hard-codes pointer id 0). A second finger starts canvas pinch zoom.
3. Touches are forwarded through the scaled container instead of the `WebView` in its own coordinates.
4. Too many gates in `interactiveLiveNode`: single selection, no sheet/atoms/text, Select tool, idle, and `boardResting` (false for 130 ms after blocks change; that also fades alpha to 0).
5. Selection and activation are unclear: the first tap only selects; the second tap reaches the page.
6. Atoms mode is entered by a border tap or double-tap on the selected block; there is no Back handler.

Why sizing to the artboard is hard:

1. `HtmlBlockRules.buildHtmlBlockNode` always uses `DEFAULT_WIDTH = 420`, `DEFAULT_X = -15`, `DEFAULT_Y = 65`, so blocks hang off a 390-wide board.
2. Every block is treated as a full page. A compact button gets a 390 × 244 box for a 100 × 40 button.
3. `HEIGHT` is editable in the Inspector but overwritten from `natH`; a new width does not update height until the next engine report.
4. Corner resize is uniform scale with no snap to board width and no size readout.
5. There is no fit action. The width field is 33 dp high with ~7.8 sp text.

## 3. What to take from the snapshot

Legend: **TAKE** = copy or port mostly as is. **ADAPT** = merge into our newer code by hand. **KEEP OURS** = do not take.

### 3.1 Performance, stability, wheels, preview

| Item | Snapshot files | Ours today | Action |
|---|---|---|---|
| Wheel GL fixes: no 220 ms idle throttle (interactive 16–28 ms), wake lock instead of polling, 160 ms settle before EGL, software-GL flag passed to Compose, skip ambient frames on software GL | `WheelGlView.kt`, `GooeyToolWheel.kt` | Old GL loop: `Thread.sleep(1200)` on software GL, 220 ms min interval, no wake lock | **TAKE** `WheelGlView.kt` almost as is. Port `GooeyToolWheel.kt` parts by hand. |
| Wheel drag from anywhere (including on icons), 8 dp slop so taps work, right-wheel spin only snaps and does not toggle | `GooeyToolWheel.kt` (`WebCornerWheel`, `CornerThermalWheelsOverlay`, new `onRightToolSnap`) | Our handler consumes down at once (`down.consume()`) with 12 dp slop, so orb taps can be eaten. Our overlay has extra mobile-UI parts (`CompactCornerButton`, caption contrast) | **ADAPT**: keep our overlay signature and compact buttons; port the handler changes, `needsFrameEmit`, `wasDragged`, and separate `onSnap`/`onTap` for the right wheel. |
| Preview image quality | `CanvasRenderer.kt` `filterQuality = FilterQuality.High` | `FilterQuality.Medium` | **TAKE** (one line). |
| Startup `SurfaceSyncGroup` timeout: update system bars only when theme or sheet state changes | `MainActivity.kt` (LaunchedEffect keyed on `themeDark`, `hideStatusBars`) | `SideEffect { ... }` runs on every recomposition | **TAKE** into our `MainActivity.kt`. |
| WebView renderer crash guards (`onRenderProcessGone`, safe destroy, fallback card) | `BlockWebEngine.kt`, `BlockAtomsEngine.kt`, `WebPanelsB.kt` | No `onRenderProcessGone` anywhere | **TAKE** as one piece, before the block touch work. |
| Defer WebView creation until after first frame; cap preview capture size and live block layout height; foreground first | `BlockAtomsEngine.kt`, `BlockWebEngine.kt` (`mountReady`, `hostReady`, `rendererCrashed`) | Mounts immediately; no height cap | **TAKE** with the crash guards. |
| WebGL-unavailable wheel fallback art | `WheelGlView.kt`, `GooeyToolWheel.kt` (`glUnavailable`) | Basic fallback | **TAKE** with the GL change. |

### 3.2 Branding, touch targets, contrast

| Item | Snapshot files | Ours today | Action |
|---|---|---|---|
| Unified "Ink Studio" branding | `WebBoardChrome.kt`, `BoardsSheet.kt`, `CatalogueScreen.kt`, `BlockHtmlExporter.kt`, `StudioViewModel.kt` | 6 user-facing "Motion Lab" strings | **TAKE** the 6 strings. Keep the third-party brand label "Motion Lab" in the catalogue brand list. |
| 48 dp minimum touch targets | `SheetMetrics.kt`, `EditorChrome.kt`, `TopBar.kt`, `WebPanelsB*.kt`, `HtmlBlockCatalogueTab.kt` | Many small controls (33 dp fields, small chips) | **ADAPT**: take the sizes; keep our `SheetMetrics` values. |
| Better dark/light contrast on controls and starter board headings | `WebBoardChrome.kt` neutral chip colours, `CanvasRenderer.kt` grid colours, starter headings | Ours already has wheel caption contrast (`ChromeContrastTest`) | **ADAPT**: take chip and heading colours; keep our caption colours and test. |
| WCAG badge in colour editors + recent colour swatches | `engine/LayoutMath.kt`, `ColorContrastBar.kt`, `AppSettings.recentColors`, colour panels | Contrast only in `TesterOverlay` and `ToolWordCanvas` | **TAKE** in the canvas layout tools phase. |

### 3.3 Boards, templates, catalogue, bench

| Item | Snapshot files | Ours today | Action |
|---|---|---|---|
| 5 starter board templates (Blank, First board, Mobile screen, Social poster, Dashboard card) | `data/KitsRepository.kt` (`BoardTemplate`, `createTemplateScene`), `BoardsSheet.kt`, `TopBar.kt`, `StudioViewModel.kt` | None | **TAKE**. |
| Local board JSON save/open with 10 MB cap, per-board export | `MainActivity.kt` (bounded read), `StudioViewModel.kt` (`boardFileForExport`), `BoardsSheet.kt`, `ExportFiles.kt` | `openBoardFile` exists but has no cap; no per-board export | **TAKE**. |
| Block favourites and recent history (local) | `AppSettingsStore.kt`, `StudioViewModel.kt`, `CatalogueScreen.kt`, `HtmlBlockCatalogueTab.kt`, `BenchEditorScreen.kt` | None | **TAKE**. |
| Bench presets (Auto / 375 / 768 / 1280), Compare 3, light/dark paper, favourite, reset style | `BenchEditorScreen.kt` | `benchStageWidth` with 3 widths; no compare, paper toggle, reset | **ADAPT**. |
| Catalogue Saved / Recent filters, favourite stars, one-tap Bench editing | `CatalogueScreen.kt`, `HtmlBlockCatalogueTab.kt` | None | **TAKE**. |
| 4-group sheet strip (Design, Assets, Motion, File) | `WebStudioSheet.kt` (`SheetTabGroup`) | Flat 16-tab strip that includes our `FRAME` tab | **ADAPT**: take the groups; put `FRAME` in Assets; keep `WebStudioPhoneSheet`. |

### 3.4 Motion, timeline, export

| Item | Snapshot files | Ours today | Action |
|---|---|---|---|
| Animated H.264 MP4 export with live progress | `engine/SceneVideoExporter.kt`, `ScenePngExporter.renderFrameBitmap`, Export panel, `MainActivity.kt` | None | **TAKE**. Show a clear error if no H.264 encoder exists. |
| Interactive easing curve editor with preview dot and scrub bar | `ui/components/InteractiveEasingCard.kt`, Motion panel | Static easing buttons | **TAKE**. |
| Timeline: remove-keyframe toggle and 5 per-property lanes (Pos X, Pos Y, Scale, Rotation, Opacity) | `TimelinePocket.kt` | One track; no remove-keyframe control | **ADAPT** into ours (our `TimelinePocket.kt` differs by 367 lines from mobile UI work). |
| Haptic ticks on wheels, keyframes, snap guides | `GooeyToolWheel.kt`, `TimelinePocket.kt`, `VectorCanvasView.kt` | Haptics in 2 files only | **ADAPT** during the phases above. |
| First-run 3-step tips overlay | `FirstRunTipsOverlay.kt`, `AppSettings.onboardingDismissed`, `MainActivity.kt` | Our `MobileGuide` + `GuidePrefs` already exists | **KEEP OURS** (default). Do not show two onboarding overlays. |

### 3.5 Typography, layers, artboards

| Item | Snapshot files | Ours today | Action |
|---|---|---|---|
| Typography card + model fields: multi-line text, scale presets, family, weight, italic, align, case, line-height, letter-spacing | `engine/TypographyMath.kt`, `TextTypographyCard.kt`, `StudioModels.kt` (6 `SceneNode` fields with defaults), `CanvasRenderer.kt`, `SvgExporter.kt` | None | **TAKE** engine, fields and card. **ADAPT** renderer and SVG hunks (our `CanvasRenderer.kt` differs by 182 lines). Old JSON stays valid. |
| Layers panel: search, type filter chips, batch mode (hide/show, lock, delete with confirm), drag-to-reorder handles | `SceneStackSection.kt`, `data/LayerTree.kt` helpers, `StudioViewModel.kt` | Basic list | **TAKE**. |
| Floating artboard switcher strip (names, layer count, + button) | `ArtboardSwitcherStrip.kt`, `MainActivity.kt` | None | **TAKE**, placed clear of our mobile top bar and selection bar. |

### 3.6 Snap, grid, guides, align

| Item | Snapshot files | Ours today | Action |
|---|---|---|---|
| Collapsible Snap & Grid toolbar: snap-to-guides/grid, grid style cycle (Dots / Lines / Iso / Off), distance 2–24 with 4/8/12/16 presets, grid opacity slider (persisted) | `SnapGridToolbar.kt`, `AppSettings` (`snapThreshold`, `gridOpacity`), `StudioViewModel.kt`, `MainActivity.kt` | Grid modes exist in the model; no toolbar, threshold or opacity | **TAKE**; place above our Layers chip. |
| Pinned draggable ruler guides per artboard (add/clear, drag handles, double-tap to remove, snapping) | `StudioModels.kt` (`Artboard.pinnedGuides`, `PinnedGuide`), `VectorCanvasView.kt`, `CanvasRenderer.kt`, `CanvasGestures.kt`, `VectorMath.kt`, `StudioViewModel.kt` | None | **TAKE**. New `Artboard` field has a default, so old board files stay valid. Do this **before** block touch work, because both change canvas files. |
| Align (6 ways) and distribute (H/V for 3+) in the floating selection bar | `engine/LayoutMath.kt`, snapshot's selection bar in `TimelinePocket.kt` | Our `SelectionActionBar` in `EditorChrome.kt` | **ADAPT**: add align and distribute buttons to our existing `SelectionActionBar`. Do not take the snapshot bar layout. |
| Live distance measurements to artboard and nearest sibling while dragging | `LayoutMath.computeSpacingMeasurements`, `VectorCanvasView.kt`, `CanvasRenderer.kt` | None | **TAKE**. |
| Poster ratio presets (4:5, 1:1, 9:16, 16:9) and Clean / HUD toggle | `LayoutMath.PosterAspect`, `ScenePngExporter.renderPoster`, `ExportFiles.kt`, Export panel | Fixed 4:5 with HUD always on | **TAKE**. |

### 3.7 Tests to take

- `Pass4FeaturesTest.kt` (5 tests: snapping with pinned guides, settings persistence, contrast, spacing, poster presets).
- `Pass5FeaturesTest.kt` (7 tests: typography transforms, tracking, line height, SVG anchors, layer search, layer reorder, text JSON round-trip). All 12 pass in the snapshot.
- Port with the features they cover. Keep our tests (`ChromeContrastTest`, `GuidePrefsTest`, `ToolWordLutTest`).

### 3.8 What not to take

- The snapshot's Gradle wrapper, AGP and `build.gradle.kts` changes.
- Any file changed by the mobile one-finger UI, unless merged by hand: `MainActivity.kt`, `GooeyToolWheel.kt`, `WheelGlView.kt`, `VectorCanvasView.kt`, `CanvasGestures.kt`, `CanvasRenderer.kt`, `EditorChrome.kt`, `TimelinePocket.kt`, `WebBoardChrome.kt`, `WebStudioSheet.kt`, `WebPanelsB.kt`, `WebPanelsBAssets.kt`, `HtmlBlockCatalogueTab.kt`, `BlockAtomsEngine.kt`, `StudioViewModel.kt`.
- Removal of `SheetTab.FRAME`, removal of `SelectionActionBar`, `SheetMetrics` default/snap changes.
- The snapshot's older `GooeyToolWheel` overlay structure (lacks `CompactCornerButton` and caption contrast).
- `FirstRunTipsOverlay` as a second onboarding flow.
- Snapshot notes as proof of device-level fixes.

### 3.9 Conflict map (files changed on both sides)

Counts are diff lines between our tree and the snapshot.

| File | Diff lines | Main conflict |
|---|---|---|
| `GooeyToolWheel.kt` | 576 | Ours has mobile overlay; snapshot has wheel drag/GL fixes |
| `MainActivity.kt` | 560 | Ours has quick menu, rotate HUD, mobile guide, focus mode; snapshot has new feature wiring |
| `VectorCanvasView.kt` | 253 | Ours has mobile selection pill; snapshot adds pinned-guide handles, spacing measurements, block touch plan also changes it |
| `CanvasGestures.kt` | 210 | Ours has mobile one-finger rules; snapshot adds pinned-guide hit tests and snap threshold; block touch plan adds new hit zones |
| `CanvasRenderer.kt` | 182 | Typography, pinned guides, contrast, `FilterQuality.High` |
| `TimelinePocket.kt` | 367 | Ours has mobile selection controls; snapshot has property lanes + quick bar |
| `WebStudioSheet.kt` | 326 | Ours has `FRAME` + phone sheet; snapshot has 4 tab groups |
| `WebPanelsB.kt` / `WebPanelsBAssets.kt` | 539 / 473 | Inspector, export, motion panels, 48 dp sizes |
| `BlockAtomsEngine.kt` | 203 | Crash guards + deferred mount; also target of the block touch plan |
| `StudioViewModel.kt` | 282 | New state, guides, favourites, templates, contrast |
| `BenchEditorScreen.kt`, `CatalogueScreen.kt`, `HtmlBlockCatalogueTab.kt`, `BoardsSheet.kt` | 327 / 295 / 365 / 229 | Bench, catalogue, boards features |

## 4. Block touch and size design

All of section 4 is implemented **after** the snapshot phases that change the canvas files (see 5). Section 4 is unchanged from the block touch plan Draft 3.

### 4.1 Separate "use the block" from "move the block"

- **Body of a selected live block = live page.** Every touch inside the block rectangle goes to the block's `WebView`. Remove the inner 4 dp border strip and the inner 24 dp corner exclusions from `liveBlockTouchFraction`. Only the ATOMS pill and the controls below sit above it.
- **Unselected block = pick and move.** First touch selects and starts a move. A tap without movement just selects.
- **Selected block gets real controls outside the block:**
  - **Move grip**: a 48 dp-tall pill bar centered on the top edge, just outside the block. Dragging moves the block. Tapping it does nothing else.
  - **Outer drag band**: 20 dp outside the block on all sides. It also moves the block.
  - **Corner resize handles**: 48×48 dp hit areas centered on each corner, drawn outside the block.
  - The existing **rotate knob** stays above the top edge.
- **Atoms mode** is entered only from the ATOMS pill. Back exits atoms mode. The block body stays non-interactive while atoms mode is open.
- No Move/Use toggle chip: out-of-body handles give both jobs a stable target at the same time.

### 4.2 Make live touch reliable

- **Forward directly to the `WebView` in its own coordinates.** Map the node fraction to the page CSS point through the content-box transform (4.4) and send it as `WebView` pixels. Do not route through the scaled container.
- **Forward all active pointers** while a live gesture owns the canvas. Build multi-pointer `MotionEvent`s with real pointer ids and correct `ACTION_POINTER_DOWN/UP/MOVE`. The canvas must not start pinch, pan or marquee from other fingers during that time.
- **Remove the `boardResting` gate** from `interactiveLiveNode` and from the touch forwarder. Keep the fade-in for newly mounted pages only.
- **Keep the live page interactive** when: single selection, Select tool, no sheet/edit/atoms/playback open, block visible and unlocked.
- **Keep page focus** for text inputs; clear it when leaving live mode.
- **No border-tap or double-tap entry** into atoms mode.

### 4.3 Block fit classes

- **LAYOUT** — full surfaces: forms, logins, onboarding, tables, dashboards, stats, lists, sidebars, command menus, dialogs, chat, AI panels, sections, hero/feature/pricing cards, and full-bleed effects and backgrounds.
  - Node box = the block's full content column.
  - **Fit** = node width becomes the artboard width (full width, no margin), `x = artboard.x`, height derived.
- **COMPACT** — single widgets and small controls: buttons, action-swap, toggles, sliders, like, checkbox, radio, switch, badges, loaders, small text effects (split/blur/shiny text), micro widgets.
  - Node box = the visible widget box, not the 520-px page with empty space.
  - **Fit** = natural scale (1 CSS px = 1 dp), scale down only if wider than the board, centred horizontally, keep `y`.
  - **Fill width** = scale the content box to the artboard width: `width = artboard.width`, `x = artboard.x`, `y` clamped, height derived. Uniform scale.
  - Width and height stay linked by the content aspect ratio.

Class rule (one pure Kotlin function):

1. An explicit `fit` field on the catalogue record wins (`"layout"` or `"compact"`). It lives in `block_catalogue.json`; nothing changes in the board file.
   - Starter set: write `fit = "compact"` on the known compact items (`beui` `micro` controls, the button/toggle/slider/switch/checkbox/radio/like/badge/chip/loader/bell/reaction blocks, small text effects such as split/blur/shiny text), and `fit = "layout"` on known full-bleed effects (`beui-shader-background`, `beui-wave-reveal` and the other pure background blocks).
   - Do not mark lists or tables as effects: `blocksso-grid-list-01..03` is a data list and stays LAYOUT.
   - Leave all other records without the field.
2. Otherwise use brand, category and slug:
   - `beui` category `micro` → COMPACT, except slugs with `card`, `list`, `menu`, `panel`, `section`, `hero`.
   - slugs or names with `button`, `toggle`, `slider`, `switch`, `checkbox`, `radio`, `like`, `badge`, `chip`, `loader`, `spinner`, `cursor`, text effects → COMPACT.
   - background/shader/particle/wave/grid-noise/aurora/starfield/metaball effects → LAYOUT.
   - everything else (`blocksso` categories; `beui` `components`/`blocks`/`charts`/`agents` not listed above) → LAYOUT.
3. Runtime size check: after measurement, a LAYOUT block whose visible content is narrower than 60% of the 520 page and shorter than 160 px is treated as COMPACT for Fit; a COMPACT block whose content fills the 520 width is treated as LAYOUT. The user can still resize freely.

### 4.4 Measure the visible content box and crop the page to it

- **Extend the engine report** with `contentBox` in 520-page CSS px: `{x, y, w, h}` = union of visible painted atom rects, clamped to the page. Exclude the `bg` atom when it spans the whole viewport. For full-bleed effects (only the background atom), `contentBox` = full viewport.
- **Store `contentBox` per node** in UI state next to `blockAtomNatH` (for example `blockContentBox: Map<String, BlockContentBox>`). Measured, not saved.
- **Generalise the page transform.** `ScaledBlockContainer` maps the content box to the node box: scale = `node.width / contentBox.w`, translate by `-contentBox.x * scale, -contentBox.y * scale`, clip to the node box (same math as `ScaledPieceContainer`). Node box, live page, atom overlay and forwarded touches all use this transform.
- **Derived height.** `node.height = contentBox.h * node.width / contentBox.w`. Apply in the same state update when width changes, and on each engine report.
- **Atoms overlay and text edit** map through the same content box.

### 4.5 Fit and resize to the artboard

- **Drop uses the class.** `HtmlBlockRules.buildHtmlBlockNode` no longer uses fixed 420 / −15 / 65:
  - LAYOUT: `width = artboard.width`, `x = artboard.x`, `y` at drop point clamped inside the board.
  - COMPACT: natural width `contentBox.w` at 1:1, centred in the artboard, `y` clamped. Until the first measurement, use the 420 default then settle; do not jump once the box is known.
- **Fit actions.** `fitBlockToBoard(node, artboard, contentBox, fitClass, fill: Boolean)`:
  - LAYOUT (always fills): `width = artboard.width`, `x = artboard.x`, `y` clamped, height derived.
  - COMPACT Fit (`fill = false`): natural width `contentBox.w` (or `artboard.width` if wider), centred, `y` clamped.
  - COMPACT Fill width (`fill = true`): `width = artboard.width`, `x = artboard.x`, `y` clamped, height derived.
  - On canvas: selection pill shows "Fit" for LAYOUT, and "Fit" + "Fill" for COMPACT (chips at least 44 dp tall).
  - In Inspector → POSITION & SIZE: "Fit to board" for LAYOUT; "Fit content" and "Fill board width" for COMPACT as full-width buttons.
  - Each action is one history step.
- **Resize snaps to the board.** During corner resize:
  - LAYOUT: snap width to artboard width, 75% and 50% of it within 8 dp, with a haptic tick. Show a width badge above the block ("390 px · Board width").
  - COMPACT: snap width to natural content width within 8 dp ("natural size") and to artboard width within 8 dp ("board width").
  - Resize stays uniform and changes width only; height follows at once from the last `contentBox`.
- **Inspector.** For live blocks: `HEIGHT` is read-only (derived); `WIDTH` is editable and updates height at once; add − / + step buttons next to `WIDTH` and the fit buttons; keep POSITION fields and constraints.

### 4.6 Selection pill placement

The selection pill currently sits just below the selection box. For a live block, the move grip sits above the block and corner handles extend 24 dp outside it. Reuse the clamped placement math and add a test for a block that fills the board and for a COMPACT block with a small box, so the pill does not cover the widget or the ATOMS pill, and stays clear of the bottom thumb bar and the snapshot's new Snap & Grid toolbar.

## 5. Combined phases

Each phase ends with `cd ink-native && JAVA_HOME=/tmp/jdk21 ANDROID_HOME=/tmp/android-sdk PATH=/tmp/jdk21/bin:/tmp/android-sdk/platform-tools:$PATH ./gradlew testDebugUnitTest lintDebug assembleDebug --no-daemon` and an emulator smoke check of the touched screens. Commit each phase separately after the user checks it.

Order rule: snapshot features that touch the canvas files (`VectorCanvasView`, `CanvasGestures`, `CanvasRenderer`, `BlockAtomsEngine`) come **before** the block touch work, so the block touch code is written once against the final canvas code.

### Phase 1 — Stability and speed (snapshot)

Files: `WheelGlView.kt`, `GooeyToolWheel.kt`, `CanvasRenderer.kt`, `MainActivity.kt`, `BlockWebEngine.kt`, `BlockAtomsEngine.kt`, `WebPanelsB.kt`, tests.

- System bars updated by `LaunchedEffect` keyed on theme and sheet state.
- `WheelGlView` GL loop, wake lock, settle, software-GL flag, fallback art.
- `GooeyToolWheel`: 8 dp slop, no `down.consume()` before slop, drag from anywhere, `needsFrameEmit`, right-wheel `onSnap` separate from `onTap`. Keep our compact buttons and caption contrast.
- `CanvasRenderer` image `FilterQuality.High`.
- WebView `onRenderProcessGone` guards, safe destroy, fallback card; deferred WebView mount; memory caps.
- Emulator: wheel spins from icons, orb tap still selects, a spun-to tool does not toggle on its own, wheel stays responsive when WebGL fails, canvas preview is crisp, no crash when a WebView renderer dies (use `adb shell am force-stop` on the WebView process via developer settings if available, or revoke GPU).
- Handoff: rebuild `ink-one-finger-debug.apk` for a phone test of wheel feel and FPS.

### Phase 2 — Quick wins and local data (snapshot)

Files: branding strings (`WebBoardChrome.kt`, `BoardsSheet.kt`, `CatalogueScreen.kt`, `BlockHtmlExporter.kt`, `StudioViewModel.kt`); 48 dp sizes (`EditorChrome.kt`, `TopBar.kt`, `WebPanelsB*.kt`, `HtmlBlockCatalogueTab.kt`); `KitsRepository` (`BoardTemplate`, `createTemplateScene`); `BoardsSheet.kt`, `TopBar.kt`, `StudioViewModel.kt`, `ExportFiles.kt`, `MainActivity.kt` (10 MB cap, per-board export); `AppSettingsStore.kt` (`favoriteBlockIds`, `recentBlockIds`, `recentColors`, `snapThreshold`, `gridOpacity`); `CatalogueScreen.kt`, `HtmlBlockCatalogueTab.kt`; `BenchEditorScreen.kt`; `WebStudioSheet.kt` (4 groups, keep `FRAME` in Assets); `LayoutMath.PosterAspect`, `ScenePngExporter.renderPoster` (ratios + HUD), Export panel; contrast chip colours and starter headings.

- Tests: templates, board file cap, poster presets, favourites/recents persistence, sheet tab grouping.

### Phase 3 — Typography, layers, artboard strip (snapshot)

Files: `engine/TypographyMath.kt`, `ui/components/TextTypographyCard.kt`, `StudioModels.kt` (6 text fields with defaults), `CanvasRenderer.kt`, `SvgExporter.kt`; `ui/components/SceneStackSection.kt`, `data/LayerTree.kt`, `StudioViewModel.kt`; `ui/components/ArtboardSwitcherStrip.kt`, `MainActivity.kt`.

- Tests: port `Pass5FeaturesTest` (7 tests) and add a PNG/SVG export test for multi-line aligned text.

### Phase 4 — Motion, timeline, export (snapshot)

Files: `TimelinePocket.kt` (property lanes, remove-keyframe, haptics), `InteractiveEasingCard.kt`, `engine/SceneVideoExporter.kt`, `ScenePngExporter.renderFrameBitmap`, Export panel, `MainActivity.kt`, `GooeyToolWheel.kt`, `VectorCanvasView.kt` (haptics).

- Tests: port timeline tests; add a pure test for lane geometry and remove-keyframe; MP4 encoder availability check on the emulator and device.

### Phase 5 — Canvas layout tools (snapshot)

Files: `engine/LayoutMath.kt`, `StudioModels.kt` (`PinnedGuide`, `Artboard.pinnedGuides`), `VectorMath.kt`, `VectorCanvasView.kt`, `CanvasGestures.kt`, `CanvasRenderer.kt`, `StudioViewModel.kt`, `ui/components/SnapGridToolbar.kt`, `EditorChrome.kt` (`SelectionActionBar`: align, distribute), main wiring, `ColorContrastBar.kt`, colour panels.

- Tests: port `Pass4FeaturesTest` (5 tests); add align/distribute tests.
- Emulator: add a pinned guide, drag it, double-tap to remove, snap to it; align and distribute three layers; drag with distance measurements; Snap & Grid toolbar toggles; WCAG bar in colour editor.

### Phase 6 — Block touch, Phase 1: hit zones and gesture machine

Files: `ui/canvas/CanvasGestures.kt`, `ui/canvas/VectorCanvasView.kt`, `test/.../CanvasGestureMachineTest.kt`.

- Pure helpers: `liveBlockBodyFraction(...)` (whole rect, no inner border or corner exclusions) and `liveBlockChromeHit(...)` (move grip, outer 20 dp band, outside corner handles).
- `onPointerDown` order: corner handles → move grip → outer band → live body → existing node hit test.
- Remove EnterAtomMode on border tap and double-tap; keep ATOMS pill entry.
- Tests: point 2 dp inside an edge or a 24 dp corner goes to the live body; point 10 dp outside an edge is a move band; corner point 20 dp outside opens resize; ATOMS pill still enters atoms mode; unselected first drag still moves.

### Phase 7 — Block touch, Phase 2: content box measurement and page crop

Files: `BlockAtomsEngine.kt`, `model/StudioModels.kt` (`BlockContentBox` value class), `StudioViewModel.kt`, `VectorCanvasView.kt`.

- Engine computes and reports `contentBox` (union of painted atoms, excluding a full-viewport `bg`; full viewport for effects with no other atoms).
- ViewModel stores `blockContentBox[nodeId]` and derives height from `contentBox.h * width / contentBox.w`.
- `ScaledBlockContainer` gains content-box mode (scale + translate + clip). Atom overlay, inline atom editing and touch forwarding use the same transform.
- Tests: union with and without `bg`; full-bleed fallback; derived height for a 520 × 800 box at width 390 and a 140 × 44 box at natural width; node fraction to page CSS mapping.

### Phase 8 — Block touch, Phase 3: live touch bridge

Files: `BlockAtomsEngine.kt`, `VectorCanvasView.kt`, `CanvasGestures.kt`.

- Send pointer events straight to the `WebView` in its own pixel space through the content-box transform; multiple pointers with real ids; block canvas pinch while a live pointer is active.
- Remove `boardResting` from `interactiveLiveNode` and the touch gate.
- Add `BackHandler` for atoms mode.
- Tests: fraction-to-WebView-pixel mapping for scaled and compact nodes; two live pointers produce `ACTION_POINTER_DOWN` and `MOVE`.
- Emulator: tap buttons, an input, a slider and a popover five times from cold select and five times while selected; every tap reaches the control, at normal zoom and zoomed out.

### Phase 9 — Block touch, Phase 4: on-canvas controls

Files: `VectorCanvasView.kt`, `MainActivity.kt` (pill placement state if needed).

- Draw the move grip (48 dp bar above the block, tag `block_move_grip`), outside corner handles (`block_resize_nw`, …), keep the rotate knob.
- Keep the selection pill clear of new controls, the Snap & Grid toolbar and the bottom bar.
- Emulator: drag by grip, drag by outer band, resize from each corner, open ATOMS pill and exit with Back, use a control in the block, then drag by the grip again.

### Phase 10 — Block touch, Phase 5: fit classes and sizing

Files: `data/BlockFamilies.kt` or new `data/BlockFitClasses.kt`, `BlockAtomsEngine.kt`, `engine/HtmlBlockRules.kt`, `CanvasGestures.kt`, `StudioViewModel.kt`, `WebPanelsBAssets.kt`, `VectorCanvasView.kt` (selection pill), `assets/block_catalogue.json`, `HtmlBlockCatalogue.kt`, tests.

- Add optional `fit` field to `HtmlBlockRecord`; write the curated starter overrides into `block_catalogue.json`.
- Add `blockFitClassFor(record, contentBox)` with the override and fallback rule.
- Drop uses the class.
- Add `fitBlockToBoard(..., fill)`; wire the selection pill chips and Inspector buttons.
- Snap resize; derived height in the same state update; HEIGHT read-only for live blocks; − / + width buttons.
- Tests: class rule for a button, a toggle, a text effect, a full-bleed effect, a login form, a stats card, a `grid-list` (must stay LAYOUT) and an override; drop geometry for both classes; fit actions for LAYOUT, COMPACT Fit and COMPACT Fill width; width change updates height in the same update; snap within 8 dp and not beyond; catalogue asset test that every `fit` value is `layout` or `compact` and only known ids carry it.

### Phase 11 — Verification and handoff

- Full Android checks pass (tests, lint, assembleDebug).
- Emulator walkthrough on a 390 × 844 board: drop a LAYOUT block and a button block; the button is boxed tightly and centred; the layout block fills the width; use controls in both; drag by grip and band; resize with snap; Fit to board and Fill width; undo/redo; save and reload; export HTML. Repeat a short walkthrough of the snapshot features (templates, layers, timeline lanes, MP4, Snap & Grid, pinned guides, typography).
- Rebuild `ink-one-finger-debug.apk`. List what needs a real phone test: finger feel, multi-touch inside blocks, keyboard/IME for block inputs, WebView scroll, real device WebView version, MP4 encoders, FPS and wheel feel on the device.
- Update `ink-native/PLAN-STATUS.md`.

## 6. Open points

1. Confirm the three proposed defaults in section 1: keep `FRAME` in Assets, keep `MobileGuide` only, build an APK after Phase 1 and after the last phase.
2. Phase order ok? Phase 1 (stability and speed) can ship alone if you want to test the wheel and preview fix first.

No open questions remain on the block touch and size design itself.
