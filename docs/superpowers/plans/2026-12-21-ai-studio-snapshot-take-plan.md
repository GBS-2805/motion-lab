# AI Studio Snapshot Review and Take Plan

> Merged into `2026-12-21-ink-native-combined-plan.md` on 2026-12-21. Use the combined plan.

Date: 2026-12-21
Status: Draft for review. Plan mode; no app code changed yet.
Source: Google Drive file `composite-ink-dec-21-2026-9-10-19-am.zip`
(74,210,662 bytes, id `16LP4EcZ_W09ReRknus1qDgKSnCqYdH3t`, modified 2026-12-21 17:23 UTC).
Local copy for this session: `/tmp/gdrive/ai/` (re-download from Drive if the VM is reset).
Target: `ink-native/` in this repo. Android only.

## 1. What the snapshot is

- It is a full copy of the Ink Studio Android project (Kotlin, Jetpack Compose).
  77 Kotlin source files, 43,212 lines (our `ink-native/` today: 72 files, 39,781 lines).
- Assets are the same block catalogue: `block_catalogue.json` and `catalogue_items.json` are byte-identical, and both have 259 block HTML pages. The zip only leaves out some source-only web folders (`beui-src`, `blocks/web/sources` and similar).
- It uses a newer build wrapper (Gradle 9.3.1, AGP 8.11.1). Ours uses Gradle 8.11.1, AGP 8.9.1.
- **Checked:** I copied it to `/tmp/gdrive/ai-build` and ran `./gradlew testDebugUnitTest --no-daemon`.
  Result: `BUILD SUCCESSFUL`. 26 test suites, 133 tests, 0 failures.
- **Not checked:** I did not run it on a device or emulator. The claims about wheel rotation, FPS, startup and WebView crashes are from the snapshot's own notes, not from my test.

### 1.1 Critical finding: the snapshot is behind our tree

The snapshot is built from an **older copy of `ink-native/` that does not include our mobile one-finger UI** (commit `4cb522e`). These files exist only in our tree:

- `data/GuidePrefs.kt`, `ui/components/MobileGuide.kt`
- `ui/canvas/CanvasQuickMenu.kt`, `ui/canvas/CanvasRotateHud.kt`
- `ui/components/ToolWordCanvas.kt`

The snapshot also removes `SheetTab.FRAME` (our mobile UI added it), removes `SelectionActionBar`, and changes `SheetMetrics` (default 50 → 38, snaps 30/50/92 → 30/60/92). It has no knowledge of the block touch and size plan (`2026-12-21-block-touch-and-size-plan.md`).

`ink-native/` is gitignored and not in git history, so there is no automatic merge. **Do not replace our files with the snapshot's files.** That would delete the mobile one-finger UI. Port each feature by hand into the current tree.

## 2. What to take, item by item

Legend: **TAKE** = copy or port mostly as is. **ADAPT** = take the feature, merge into our newer code by hand. **KEEP OURS** = do not take.

### 2.1 Performance, stability, wheels, preview (highest value, smallest risk)

| Item | Snapshot files | Ours today | Action |
|---|---|---|---|
| Wheel GL fixes: no 220 ms idle throttle (interactive 16–28 ms), wake lock instead of polling, 160 ms settle before EGL, software-GL detection passed to Compose, skip ambient frames on software GL | `ui/components/WheelGlView.kt` (largest change), `GooeyToolWheel.kt` | Old GL loop: `Thread.sleep(1200)` on software GL, 220 ms min interval, no wake lock. This matches the "wheels slow / low FPS" report. | **TAKE** `WheelGlView.kt` almost as is (it is a self-contained view). Then port `GooeyToolWheel.kt` pieces by hand. |
| Wheel drag from anywhere (including on icons); 8 dp slop so taps still work; right-wheel spin only snaps the tool and does not toggle it | `GooeyToolWheel.kt` (`WebCornerWheel`, `CornerThermalWheelsOverlay`, new `onRightToolSnap`) | Our handler consumes the down event at once (`down.consume()`) and uses 12 dp slop, so orb taps can be eaten. Our overlay has extra mobile-UI parts (`CompactCornerButton`, caption contrast) that the snapshot lacks. | **ADAPT**: keep our overlay signature and compact buttons; port the handler changes, `needsFrameEmit`, `wasDragged`, and separate `onSnap`/`onTap` for the right wheel. |
| Preview image quality | `ui/canvas/CanvasRenderer.kt` `filterQuality = FilterQuality.High` | `FilterQuality.Medium` | **TAKE** (one line). |
| Startup `SurfaceSyncGroup` 1000 ms timeout: update system bars only when theme or sheet state changes | `MainActivity.kt` (LaunchedEffect keyed on `themeDark`, `hideStatusBars`) | `SideEffect { ... }` runs on every recomposition | **TAKE** this change into our `MainActivity.kt`. |
| WebView renderer crash guards (`onRenderProcessGone`, safe destroy, fallback card) | `ui/studio/BlockWebEngine.kt`, `BlockAtomsEngine.kt`, `ui/sheets/WebPanelsB.kt` | No `onRenderProcessGone` anywhere | **TAKE** as one piece. These files are also touched by the block touch plan, so land this before that plan. |
| Defer offscreen / live block WebView creation until after first frame; cap preview capture size and live block layout height; foreground first | `BlockAtomsEngine.kt`, `BlockWebEngine.kt` (`mountReady`, `hostReady`, `rendererCrashed`) | Mounts immediately; no height cap | **TAKE**, merged with the crash-guard change. |
| WebGL-unavailable wheel fallback art | `WheelGlView.kt`, `GooeyToolWheel.kt` (`glUnavailable` drawing path) | Basic fallback only | **TAKE** with the GL change. |

### 2.2 Branding, touch targets, contrast

| Item | Snapshot files | Ours today | Action |
|---|---|---|---|
| Unified "Ink Studio" branding | `WebBoardChrome.kt` label, `BoardsSheet.kt`, `CatalogueScreen.kt`, `BlockHtmlExporter.kt`, `StudioViewModel.kt` message | 6 user-facing "Motion Lab" strings left (about screen title, catalogue title, board link text, board file error, export title) | **TAKE** the 6 string changes. **KEEP** the third-party brand label "Motion Lab" in the catalogue brand list. |
| 48 dp minimum touch targets for small controls | `SheetMetrics.kt`, `EditorChrome.kt`, `TopBar.kt`, `WebPanelsB*.kt`, `HtmlBlockCatalogueTab.kt` | Many controls below 48 dp (33 dp fields, small chips) | **ADAPT**: take the size rules; skip `SheetMetrics` default/snap changes (keep ours). |
| Better dark/light contrast on controls and starter board headings | `WebBoardChrome.kt` neutral chip colours, `CanvasRenderer.kt` dot/line colours, starter scene headings | Ours already added wheel caption contrast (`ChromeContrastTest`) | **ADAPT**: take the neutral chip colours and starter heading colours; keep our wheel caption colours and test. |
| WCAG badge in colour editors + recent colour swatches | `engine/LayoutMath.kt` (`contrastRatio`, grade), `ui/components/ColorContrastBar.kt`, `AppSettings.recentColors`, colour panels | Contrast exists only in `TesterOverlay` and `ToolWordCanvas` | **TAKE** with the Layout tools phase. |

### 2.3 Boards, templates, catalogue, bench

| Item | Snapshot files | Ours today | Action |
|---|---|---|---|
| 5 starter board templates | `data/KitsRepository.kt` (`BoardTemplate` enum: Blank, First board, Mobile screen, Social poster, Dashboard card, `createTemplateScene`), `BoardsSheet.kt`, `TopBar.kt`, `StudioViewModel.kt` | No templates | **TAKE**. |
| Local board JSON save/open with 10 MB cap, per-board export | `MainActivity.kt` (bounded stream read), `StudioViewModel.kt` (`boardFileForExport`), `BoardsSheet.kt`, `ExportFiles.kt` | `openBoardFile` exists but reads the whole file with no cap; no per-board export | **TAKE** (small, self-contained). |
| Block favourites and recent history (local) | `AppSettingsStore.kt` fields, `StudioViewModel.kt`, `CatalogueScreen.kt`, `HtmlBlockCatalogueTab.kt`, `BenchEditorScreen.kt` | None | **TAKE**. |
| Bench stage presets (Auto / 375 / 768 / 1280), Compare 3 view, light/dark paper toggle, favourite, reset style | `BenchEditorScreen.kt` | Our tree already has `benchStageWidth` with 3 widths; no compare, paper toggle, reset | **ADAPT** into our Bench screen. |
| Catalogue Saved / Recent filters, favourite stars, one-tap Bench editing | `CatalogueScreen.kt`, `HtmlBlockCatalogueTab.kt` | None | **TAKE**. |
| 4-group sheet strip instead of the long tab list | `ui/sheets/WebStudioSheet.kt` (`SheetTabGroup`: Design, Assets, Motion, File) | Flat 16-tab strip that includes our `FRAME` tab from the mobile UI | **ADAPT**: take the 4 groups, add `FRAME` to a group (Assets or Design), keep our `WebStudioPhoneSheet` mobile layout. |

### 2.4 Motion, timeline, export

| Item | Snapshot files | Ours today | Action |
|---|---|---|---|
| Animated H.264 MP4 export with live progress | `engine/SceneVideoExporter.kt` (218 lines, `MediaCodec` + `MediaMuxer`), `ScenePngExporter.renderFrameBitmap`, Export panel, `MainActivity.kt` | No video export | **TAKE**. Check encoder availability on the phone; show a clear error if no H.264 encoder exists. |
| Interactive easing curve editor with preview dot and scrub bar | `ui/components/InteractiveEasingCard.kt` (278 lines), Motion panel | Static easing buttons | **TAKE**. |
| Timeline: remove-keyframe toggle and 5 per-property lanes (Pos X, Pos Y, Scale, Rotation, Opacity) | `ui/components/TimelinePocket.kt` | One track; no remove-keyframe control | **ADAPT**: our `TimelinePocket.kt` differs by 367 lines (mobile UI + selection controls). Port the lane drawing and key handling into ours; do not replace the file. |
| Haptic ticks on wheels, keyframes, snap guides | `GooeyToolWheel.kt`, `TimelinePocket.kt`, `VectorCanvasView.kt` | Haptics in 2 files only | **ADAPT** during the phases above. |
| First-run 3-step tips overlay (saved in app settings) | `ui/components/FirstRunTipsOverlay.kt`, `AppSettings.onboardingDismissed`, `MainActivity.kt` | Our own `MobileGuide` + `GuidePrefs` already exists | **KEEP OURS**, or merge the tip text into `MobileGuide` later. Do not show two onboarding overlays. |

### 2.5 Typography, layers, artboards

| Item | Snapshot files | Ours today | Action |
|---|---|---|---|
| Typography card and model fields: multi-line text, scale presets, family, weight, italic, align, case, line-height, letter-spacing | `engine/TypographyMath.kt` (69 lines), `ui/components/TextTypographyCard.kt` (432 lines), `StudioModels.kt` (6 new `SceneNode` fields with defaults), `CanvasRenderer.kt`, `SvgExporter.kt` | None | **TAKE** the engine, the model fields and the card. **ADAPT** the renderer and SVG hunks (our `CanvasRenderer.kt` has 182 changed lines from the mobile UI). Old board JSON stays valid because every field has a default. |
| Layers panel: search, type filter chips, batch mode (hide/show, lock, delete with confirm), drag-to-reorder handles | `ui/components/SceneStackSection.kt` (553 lines), `data/LayerTree.kt` helpers, `StudioViewModel.kt` | Basic layers list | **TAKE** the component and `LayerTree` helpers. |
| Floating artboard switcher strip (names, layer count, + button) | `ui/components/ArtboardSwitcherStrip.kt` (153 lines), `MainActivity.kt` | None | **TAKE**, place it clear of our mobile top bar and our `SelectionActionBar`. |

### 2.6 Snap, grid, guides, align

| Item | Snapshot files | Ours today | Action |
|---|---|---|---|
| Collapsible Snap & Grid toolbar: snap-to-guides/grid, grid style cycle (Dots / Lines / Iso / Off), distance 2–24 with 4/8/12/16 presets, grid opacity slider (persisted) | `ui/components/SnapGridToolbar.kt` (487 lines), `AppSettings` (`snapThreshold`, `gridOpacity`), `StudioViewModel.kt`, `MainActivity.kt` | Grid modes exist in the model but no toolbar, threshold or opacity | **TAKE**; place above our Layers chip. |
| Pinned draggable ruler guides per artboard (add/clear, drag handles, double-tap to remove, snapping) | `StudioModels.kt` (`Artboard.pinnedGuides`, `PinnedGuide`), `VectorCanvasView.kt`, `CanvasRenderer.kt`, `CanvasGestures.kt`, `VectorMath.kt`, `StudioViewModel.kt` | None | **TAKE**. New `Artboard` field has a default, so old board files stay valid. |
| Align (6 ways) and distribute (H/V for 3+ layers) in the floating selection bar | `engine/LayoutMath.kt`, `SelectionActionBar`-like bar in snapshot's `TimelinePocket.kt` | Our `SelectionActionBar` exists in `EditorChrome.kt` | **ADAPT**: add the align and distribute buttons to our existing `SelectionActionBar`. Do not take the snapshot's bar layout. |
| Live distance measurements to artboard and nearest sibling while dragging | `engine/LayoutMath.kt` (`computeSpacingMeasurements`), `VectorCanvasView.kt`, `CanvasRenderer.kt` | None | **TAKE**. |
| Poster export ratio presets (4:5, 1:1, 9:16, 16:9) and Clean / HUD toggle | `LayoutMath.PosterAspect`, `ScenePngExporter.renderPoster(aspect, includeHud)`, `ExportFiles.kt`, Export panel | Fixed 4:5 poster with HUD always on | **TAKE**. |

### 2.7 Tests

- Snapshot adds `Pass4FeaturesTest.kt` (5 tests: snapping with pinned guides, settings persistence, contrast, spacing, poster presets) and `Pass5FeaturesTest.kt` (7 tests: typography transforms, tracking, line height, SVG anchors, layer search, layer reorder, text JSON round-trip). All 12 pass in the snapshot.
- **TAKE** them with the features they cover, adapted to our test names and packages. Keep our tests (`ChromeContrastTest`, `GuidePrefsTest`, `ToolWordLutTest`).

## 3. What not to take

- The snapshot's Gradle wrapper, AGP and `build.gradle.kts` changes. Keep our build setup.
- Any file that exists in our tree and was changed by the mobile one-finger UI, unless merged by hand:
  `MainActivity.kt`, `GooeyToolWheel.kt`, `WheelGlView.kt`, `VectorCanvasView.kt`, `CanvasGestures.kt`, `CanvasRenderer.kt`, `EditorChrome.kt`, `TimelinePocket.kt`, `WebBoardChrome.kt`, `WebStudioSheet.kt`, `WebPanelsB.kt`, `WebPanelsBAssets.kt`, `HtmlBlockCatalogueTab.kt`, `BlockAtomsEngine.kt`, `StudioViewModel.kt`.
- Removal of `SheetTab.FRAME`, removal of `SelectionActionBar`, `SheetMetrics` default/snap changes.
- The snapshot's older `GooeyToolWheel` overlay structure (it lacks our `CompactCornerButton` and caption contrast).
- `FirstRunTipsOverlay` as a second onboarding flow (we have `MobileGuide`).
- Any claim of device-level fixes as proven. Only compile and unit tests are verified here.

## 4. Conflict map (files changed on both sides)

Counts are diff lines between our tree and the snapshot.

| File | Diff lines | Main conflict |
|---|---|---|
| `GooeyToolWheel.kt` | 576 | Ours has mobile overlay; snapshot has wheel drag/GL emission fixes |
| `MainActivity.kt` | 560 | Ours has quick menu, rotate HUD, mobile guide, focus mode; snapshot has new feature wiring |
| `VectorCanvasView.kt` | 253 | Ours has mobile selection pill, pinned guide handles come from snapshot |
| `CanvasGestures.kt` | 210 | Ours has mobile one-finger rules; snapshot adds pinned-guide hit tests and snap threshold |
| `CanvasRenderer.kt` | 182 | Typography, pinned guides, contrast, `FilterQuality.High` |
| `TimelinePocket.kt` | 367 | Ours has mobile selection controls; snapshot has property lanes + quick bar |
| `WebStudioSheet.kt` | 326 | Ours has `FRAME` + phone sheet; snapshot has 4 tab groups |
| `WebPanelsB.kt` / `WebPanelsBAssets.kt` | 539 / 473 | Inspector, export, motion panels; 48 dp sizes |
| `BlockAtomsEngine.kt` | 203 | Crash guards + deferred mount; also target of the block touch plan |
| `StudioViewModel.kt` | 282 | New state, guides, favourites, templates, contrast |
| `BenchEditorScreen.kt`, `CatalogueScreen.kt`, `HtmlBlockCatalogueTab.kt`, `BoardsSheet.kt` | 327 / 295 / 365 / 229 | Bench, catalogue, boards features |

## 5. Suggested order

Do one phase at a time. Each phase ends with `./gradlew testDebugUnitTest lintDebug assembleDebug --no-daemon` and an emulator smoke check of the touched screen. Commit each phase separately after the user checks it.

1. **Phase A — stability and speed** (highest value, no UI redesign):
   system-bar effect keyed; `WheelGlView` GL loop + fallback; `GooeyToolWheel` drag/emission/right-wheel port; `CanvasRenderer` `FilterQuality.High`; WebView crash guards, deferred mount and memory caps. Check on emulator: wheel spins from icons, taps on orbs still select, FPS and crispness.
2. **Phase B — quick wins and local data**:
   branding strings (6); 48 dp sizes; templates (5); 10 MB cap + per-board export; favourites and recents; Bench presets, Compare 3, paper toggle, reset; 4-group sheet strip (keep `FRAME`).
3. **Phase C — typography and layers**:
   `TypographyMath`, model fields, `TextTypographyCard`, renderer and SVG merge; `SceneStackSection` layers panel; `ArtboardSwitcherStrip`.
4. **Phase D — motion and export**:
   `TimelinePocket` lanes + remove-keyframe; `InteractiveEasingCard`; `SceneVideoExporter` + progress; poster ratios + HUD toggle; haptics.
5. **Phase E — canvas layout tools**:
   `LayoutMath`; pinned guides; `SnapGridToolbar`; align/distribute and spacing measurements in our selection bar; contrast bar + recent colours.
6. **Phase F — tests and handoff**:
   port `Pass4FeaturesTest` / `Pass5FeaturesTest` (adapted); rebuild `ink-one-finger-debug.apk`; update `ink-native/PLAN-STATUS.md`.
7. **After that:** start the block touch and size plan (`2026-12-21-block-touch-and-size-plan.md`) on top of the merged tree.

Reason for this order: Phase A fixes the reported wheel and preview problems and lowers crash risk. Phases B–E add features that do not depend on the block touch changes. The block touch plan changes the same live-block files, so it goes last to avoid merging it twice.

## 6. Open points for the user

1. Phase order ok? Or do you want only Phase A (wheel, preview, crash guards) first, then decide?
2. Sheet tabs: keep our `FRAME` tab inside the new 4 groups, or drop `FRAME` as the snapshot did?
3. Onboarding: keep our `MobileGuide` only, or replace it with the snapshot's 3-step tips?
4. The snapshot adds a lot of UI. Each phase can be tested on the emulator and then on your phone. Should I prepare an APK after Phase A only, or after every phase?
