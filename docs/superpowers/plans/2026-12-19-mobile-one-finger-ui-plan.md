# Mobile One-Finger Editor Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use `executing-plans` to work this plan task-by-task. Load `test-driven-development` before code, `verification-before-completion` before claims, `review` at each phase end, and `git-workflow` before commits. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make the phone editor work with one thumb and one finger on web and Android. Add direct Frame access, a Frame/Layers split, a bottom thumb bar, collapsible corner tools, selection actions, Undo toast, one-finger canvas gestures, bigger handles and rotate controls, in-place rename, readable type/contrast, better sheets, and a first-run guide.

**Architecture:** Extend the existing sheet stacks (`StudioSheet.tsx` and `WebStudioSheet.kt`) with a `frame` tab. Reuse existing handlers, frame data (`ARTBOARD_PRESETS`, `ARTBOARD_GROUPS`, `DeviceFrames`, `deviceFrameOptions`), and VM actions. Add small focused components for the thumb bar, selection actions, quick canvas menus, rotate HUD, and guide. Keep desktop behavior unless a shared handler must change.

**Tech Stack:** Web: React 19, TypeScript, Vite 8, Tailwind 4, Playwright (`playwright-core`). Android: Kotlin, Jetpack Compose, Material 3, Robolectric, JUnit. Existing Android Gradle setup (`compileSdk 36`, min 26).

**Spec:** `docs/superpowers/specs/2026-12-19-mobile-one-finger-ui-design.md`

## Global Constraints

- Do not implement any part of this plan until the user asks for execution.
- Work in short steps. Keep each task independently checkable and committable.
- Keep all existing visual style and theme tokens. Do not add hard-coded grays for contrast fixes.
- Target sizes: at least 44×44 CSS px on web, at least 48×48 dp on Android. Visual handles may be smaller only when a larger invisible hit area exists.
- Do not change the board file schema. Recent frames and guide state are not written into boards.
- Do not add dependencies. `playwright-core` and Robolectric are already present.
- Web preview is the running Vite dev server only. Do not use `vite preview` or deploy.
- Web typecheck command: `node node_modules/typescript/bin/tsc --noEmit` (the known-good command in this repo; do not use `npx tsc`).
- Android commands:
  `cd ink-native && export JAVA_HOME=/tmp/jdk21 ANDROID_HOME=/tmp/android-sdk PATH=/tmp/jdk21/bin:/tmp/android-sdk/platform-tools:$PATH`
  then `./gradlew testDebugUnitTest lintDebug assembleDebug --no-daemon`.
- Web checks run against the preview host from `cloud_show_dev_server`, not `localhost`. The check script takes `--base`.
- Emulator checks back up the test board file first and restore it after. Stop the emulator when done.
- Keep the existing uncommitted board-frame changes untouched unless a task explicitly edits the same file.

## How this plan was made and which skills apply

### Process used now (planning only)

1. Read the available skills for planning, web UI, Android UI, accessibility, motion, and both test stacks.
2. Inspected the current web and Android source for every area in the 14 suggestions. Recorded what already exists so the plan extends it instead of rebuilding it.
3. Wrote `docs/superpowers/specs/2026-12-19-mobile-one-finger-ui-design.md` first (`planning`). Locked target sizes, sheet defaults, state contracts, and non-goals.
4. Broke the spec into six phases and 14 tasks, each with files, interfaces, red check, implementation steps, green check, and commit (`writing-plans`).
5. Self-reviewed the plan against S1-S14, existing symbols, interface consistency, and the Review Focus checks.

### Skills read and how they shaped this plan

| Skill | What it gave this plan | Where it is used |
| --- | --- | --- |
| `working-agreements` | Stay in scope, fix only what was asked, flag unverified points, do not claim checks that did not run. | Scope guard; plan vs execution boundary; "verified vs proposed" notes. |
| `planning` | Settle design decisions before code; split the work; write the spec first. | Spec file; phases; non-goals. |
| `writing-plans` | Exact files, interfaces, checkbox steps, test -> fail -> code -> pass -> commit, Review Focus. | Whole plan format and self-review. |
| `accessibility` | 44px/48dp targets, labels, focus, live regions, contrast ratios, reduced motion. | Tasks 1-14; S11, S12; quick menus; guide; sheet scrim. |
| `ui-craft` | Handle loading/empty/disabled states, cleanup timers/listeners, do not fake a working state. | Long-press timers, toast timers, disabled arrows, undoable state, guide persistence. |
| `frontend-design` | Keep visual hierarchy and one-thumb reach; keep the existing studio identity. | Bottom bar stacking, title/chip sizing, selection row placement. |
| `android-mobile-frontend-design` | Compose sizing, overflow-safe labels, RTL-safe rows, sheet ergonomics. | Tasks 2, 4, 6, 10, 12, 14; Android sheets and header. |
| `motion` | Limit motion, respect reduced motion, avoid heavy animation. | Wheel collapse, sheet snap, toast; haptics. |
| `webapp-testing` | Playwright checks at phone viewport, dark/light, real pointer/touch events, screenshots. | `scripts/mobile-ui-check.mjs`; Tasks 1, 3, 5, 8, 9, 11, 13. |
| `android-testing` | Emulator launch, APK install, restored data, bounded checks. | Tasks 2, 4, 6, 8, 10, 12, 14; Phase 5 gate. |
| `android-emulator-automation` | Semantic uiautomator tags/bounds and real taps instead of guessed coordinates. | Android target-size and flow checks. |

### Skills for implementation (load when that task starts)

- Every task: `test-driven-development`, `verification-before-completion`, `git-workflow`.
- Web tasks: `ui-craft`, `accessibility`, `frontend-design`, `webapp-testing`; `motion` only where motion changes.
- Android tasks: `android-mobile-frontend-design`, `accessibility`, `android-testing`, `android-emulator-automation`.
- Phase close: `review`.
- Do not use unread/unrelated skills. Do not load `motion` for static layout tasks.

### Verified now vs proposed

- Checked in source: sheet tab lists and bodies, existing frame presets and device frame chips, layer reorder controls, top bar phone/desktop headers, canvas tag chips, announcement rendering, bottom controls, corner wheel components, sheet metrics, VM action names, test commands, and existing check scripts.
- Proposed (verify exact names at implementation): `scripts/mobile-ui-check.mjs`, `'frame'`/`SheetTab.FRAME`, `recentDeviceIds`, `openFramePicker`, `MobileThumbBar`, `FramePickerPanel`, `WebFrameTab`, `SelectionActionBar`, `CanvasQuickMenu`, `CanvasQuickMenuOverlay`, `CanvasRotateHud`, `rotateSelected*` pipeline, `MobileGuide`, `GuidePrefs`, `renameArtboard`, `announce(..., undoable)`, sheet scroll-memory refs.
- Not run for this plan: no web or Android app checks were run because this turn only writes documents.

### Plan self-review (completed 2026-12-19 before handoff)

- [x] Every S1-S14 item has at least one task, one check, and one acceptance line in Phase 5.
- [x] Every task has Files, Interfaces, a red check, implementation steps, a green check, and a commit message.
- [x] Existing systems are reused: sheet stacks, `ARTBOARD_PRESETS`/`ARTBOARD_GROUPS`, `DeviceFrames`, `FrameChip`, Scene Stack, `moveLayerBy`, existing VM actions, existing announcement regions.
- [x] Title-tap conflict resolved: the title opens the Frame tab and focuses the board name field; the tag chip opens the same tab without focusing. No gesture has two owners.
- [x] Interface names match across tasks: `focusName`/`focusArtboardName`, `openFramePicker(focusName)`, `announce(..., undoable / { undo: true })`, sheet values 50 default and [30, 50, 92] snaps, 44px web / 48dp Android targets.
- [x] Every Review Focus item has a command, unit test, check-script assertion, or emulator bounds/screenshot check.
- [x] No code was changed and no test/build result is claimed for this planning turn.

## Phase map

| Suggestion | Phase / tasks |
| --- | --- |
| S1 direct Frame picker + targets | Phase 1: Tasks 1, 2 |
| S2 Frame/Layers split + recent frames | Phase 1: Tasks 1, 2 |
| S8 layer up/down targets and labels | Phase 1: Tasks 1, 2 (existing controls upgraded) |
| S4 compact wheels + Focus mode | Phase 2: Tasks 3, 4 |
| S3 bottom bar, S5 Undo toast, S6 selection row | Phase 2: Tasks 5, 6 |
| S7 one-finger canvas, S9 handles/rotate/haptics | Phase 3: Tasks 7, 8 |
| S10 rename in place | Phase 3: Tasks 9, 10 |
| S11 type, S12 contrast, S13 sheet behavior | Phase 4: Tasks 11, 12 |
| S14 first-run guide | Phase 4: Tasks 13, 14 |
| S15 LUT touch thermal on interface tools | Cross-cutting: Tasks 3-6 and 8; mockup scene 06 accepted 2026-12-19 |
| Full regression and release gate | Phase 5 |

### S15 addendum: LUT touch thermal on interface tools (mockup sign-off accepted 2026-12-19; do not start in Phase 1)

- Mockup source: `mockups/mobile-one-finger-ui.html?scene=thermal` (scene 06) and `proof/mockups/web-06-thermal.png`, `proof/mockups/android-06-thermal.png`. Spec: S15 and D10. The scene uses the same field + Neon LUT algorithm as `src/ink/bencho/blocks/heat-word/HeatWord.tsx` (`paintLutWords` in `mockups/mockup.js`).
- Final scene 06 live-pointer behavior (accepted 2026-12-19): scene 06 loads with static demo states. Pointer enter or move over a tool-word canvas moves the dashed touch ring to the pointer and repaints the Neon LUT at full power under the disc. This works on the four macro samples (Rest, TOOLS upper-right 0.6, FRAME centre 1.0, ADD left 0.8), the phone Add and Tools labels, thumb-bar labels, and quick-action labels. On pointer leave, pointer cancel, or touch pointerup, the word returns to its own shown demo state: Rest returns to grey with the ring hidden; the upper-right 0.6 sample returns to its partial reveal; the FRAME centre 1.0 sample returns to its full reveal. Exported PNGs keep these static demo states. The reference code is `initLutCanvas` and `paintLut` under `paintLutWords` in `mockups/mockup.js`: the rest field is built once, live repaint updates only pixels inside the reveal disc box, and one `.touch-ring` span per canvas is shown or hidden with `hidden`.
- Scene 06 checks (passed 2026-12-19): `node --check mockups/mockup.js`; Playwright pointer moves on the dev page had no console errors. Rest sample went from 0 coloured pixels and a hidden ring to 4,434 coloured pixels with the ring at the pointer, then back to 0. FRAME hover moved the ring and changed the pixels, then restored the centre 1.0 demo state. Phone Tools hover moved the ring from 30px, 7px to 7.2px, 12px, then restored the 0.62 demo state. A synthetic touch pointerup also restored the demo state.
- Task 3 (web) and Task 4 (Android): make the compact Add/Tools words tool-word canvases (or equivalent field + LUT renderer). At rest the word is grey; pointer down/move reveals the LUT inside the touch disc; pointer up/leave cools to grey. Do not fill the pill background with a gradient and do not add corner blobs to the collapsed state.
- Task 5 (web) and Task 6 (Android): render thumb-bar labels and quick-action labels with the same shared tool-word renderer. Keep icons on normal ink; keep sheet tabs, Save, Cancel, Undo and the selection row lavender.
- Task 8 (Android gestures/quick menu) and the web gesture task: reuse the same pointer reveal for quick-menu row words.
- Checks: assert resting grey vs touched LUT pixels inside the disc and unchanged grey outside it; assert pointer up/leave returns to grey; add rest-state grey contrast >= 4.5:1; add reduced-motion/animator-scale checks that the reveal appears with no melt or breathing loop. Update Task 3-6 and 8 screenshot proofs with one partial reveal (hand off-centre) and one full reveal.
- **Android gap fixed (2026-12-20):** Android had no S15 renderer: compact Add/Tools, thumb-bar labels and quick-action labels were plain `Text` in normal ink. Added `ink-native/app/src/main/java/com/example/inkstudio/ui/components/ToolWordCanvas.kt` with `ToolWordLut` (same 256-entry Neon LUT and reveal-disc math as web `ToolWordCanvas.tsx`; rest grey `#A4A4A8` dark / `#6B6B6B` light), `ToolWordField` (white blurred word field read from an Android bitmap) and Compose `ToolWordCanvas` (touch down/drag over the word reveals the LUT; up, cancel, leave and mouse exit reset to grey at once; no melt or breathing loop). Wired compact Add/Tools (`GooeyToolWheel.kt`, word widths 30/44dp, height 22dp, radius 22dp, row padding/icon adjusted so buttons stay 76dp/83dp wide), thumb-bar labels (`EditorChrome.kt`, widths 30/30/18/36/34dp, height 14dp, radius 18dp) and quick-menu labels (`CanvasQuickMenu.kt`, split into words, widths `max(18, len*6.4+8)`dp, height 18dp, radius 18dp, `themeDark` passed from `MainActivity.kt`). Icons, selection row, sheets, Save, Cancel, Undo stay as before. Added `ToolWordLutTest.kt` (5 tests: rest grey/no LUT, disc isolation, centre > partial, release returns rest, area knob, grey contrast >= 4.5:1).
- **Android S15 verification (2026-12-20):** `./gradlew testDebugUnitTest lintDebug assembleDebug --no-daemon` -> `BUILD SUCCESSFUL in 2m 18s`, exit 0; `ToolWordLutTest` tests=5, failures=0, errors=0; lint passed. On `emulator-5554` at 393×852 dp (`wm size 1032x2236`): rest screenshots `android-s15-rest-dark.png` / `-light.png`; compact Tools partial/full/cooled `android-s15-compact-tools-{partial,full,cooled}-{dark,light}.png`; thumb Layers partial/full dark+light and cooled light `android-s15-thumb-layers-*.png`; quick menu rest dark+light and Fit partial/full/cooled dark+light `android-s15-quick-*.png`. Screenshot pixel crops: compact Tools colored pixels rest 0 -> partial 1022 -> full 1628 -> cooled 0 (dark) and 0 -> 1012 -> 1625 -> 0 (light); thumb Layers dark 0 -> 618 -> 1030 (light 0 -> 615 -> 1035 -> cooled 0); quick Fit dark 0 -> 477 -> 737 -> cooled 0 (light 0 -> 469 -> 737 -> cooled 0). Text bounds from dumps: `corner_add_word` `[123,1892][202,1950]`, `corner_tools_word` `[863,1892][979,1950]`, thumb words `[110..928,2083..2120]`, quick words inside `quick_menu` `[289,737][751,1263]`. Board/prefs restored with matching SHA-256, display reset to `1032x2400`, emulator PID 27582 stopped, `adb devices` empty.
- Do not apply a gradient fill to canvas content, button backgrounds, sheet tabs, Save, Cancel, Undo or the selection row. Do not draw corner blobs in the collapsed state.

---

## Phase 1: Frame and Layers shortcuts

### Task 1: Web - Frame tab, direct picker, recent frames, Layers split

**Skills:** `ui-craft`, `accessibility`, `frontend-design`, `webapp-testing`, `test-driven-development`.

**Files:**
- Create: `scripts/mobile-ui-check.mjs`
- Modify: `src/ink/types.ts` (`SheetTab`)
- Modify: `src/ink/App.tsx`
- Modify: `src/ink/components/StudioSheet.tsx`
- Modify: `src/ink/components/TopBar.tsx`
- Modify: `src/ink/components/VectorCanvas.tsx`

**Interfaces:**
- `SheetTab` includes `'frame'`.
- App state: `recentDeviceIds: string[]` (session only, newest first, unique, max 4, empty device ignored); `rememberDevice(id: string): void`.
- `StudioSheetProps` adds `recentDeviceIds: string[]`, `onPickDevice: (deviceId: string) => void`, `onOpenBoardOptions: () => void`. `onPickDevice('')` means No frame.
- `FramePickerPanel` props: `{ artboard, presets, recentDeviceIds, onPickPreset, onPickDevice, onOpenBoardOptions }`.
- A frame pick closes the Frame sheet after applying so the resize and later Undo toast are visible.
- `handleOpenArtboardOptions(id)` selects `id`, closes any panel overlay, and opens the `'frame'` sheet. `artboardPanelId` opens only from "Board options" while the sheet closes first.
- Leave a header line at the top of the Frame tab for the current frame/name. Task 9 turns it into the editable name field.
- `handleUpdateArtboard` calls `rememberDevice(frame.id)` when a non-empty frame is picked and resets `deviceFinish` when cleared.
- `scripts/mobile-ui-check.mjs` supports `--base`, `--only`, `--theme` (`light`/`dark`), uses Playwright at 390×844 with `hasTouch: true`, exits 1 on a failed assertion, and writes screenshots under `proof/mobile-ui/`.

**Steps:**

- [x] **Step 1 (red):** Add `scripts/mobile-ui-check.mjs` with the `frame` scenario: open the phone editor, tap an artboard tag chip (`[data-testid^="artboard-tag-"]` or the existing tag hit element), assert a tab/button named "Frame" and a "No frame" row are visible, pick iPhone 16 Pro, assert the board name/tag/size update, reopen from the phone title, and assert iPhone 16 Pro is in Recent. Run it against the preview host. Expected: fail because the Frame tab does not exist.
- [x] **Step 2:** Add `'frame'` to `SheetTab` in `types.ts`. Add `recentDeviceIds`, `rememberDevice`, `openBoardOptions`, and the frame-pick handler in `App.tsx`. The handler applies the device, remembers it, closes the Frame sheet, and leaves the active artboard selected. Update `handleOpenArtboardOptions` to select the artboard and open the Frame tab. Pass the new props to `StudioSheet`.
- [x] **Step 3:** In `StudioSheet.tsx`, add Frame meta (`title: 'Frame'`, `sub: 'BOARD / DEVICE FRAME'`, size in `footL`, `FRAME · RECENT · NONE` in `footR`) and a Frame entry in the tab strip. Build `FramePickerPanel` with this order: header line for the current frame/name, existing `ArtboardPresetGrid` (reuse it; do not clone preset data), then "No frame", then Recent (when non-empty, max 4), then all device frames grouped by type using `deviceFrameOptions()` from `services/deviceFrames`, then "Board options..." which calls `onOpenBoardOptions`. Every row/chip has `min-h-[44px]` and an accessible name.
- [x] **Step 4:** Remove the frame preset section from the Layers tab. Put a `min-h-[44px]` row "Frame · {artboard.name}" at the top of Layers that calls `onChangeTab('frame')`. Keep the Scene Stack. Raise its up/down/eye/lock buttons from 40px to `min-w-[44px] min-h-[44px]`; keep disabled edge states and add `aria-label` text that includes the layer name. Keep any existing test IDs/data attributes.
- [x] **Step 5:** In `TopBar.tsx`, make the phone title a `<button>` with `min-h-[44px]` and `aria-label` "Board name and frame for {name}" that calls `onOpenSheet('frame')`; keep desktop board presets and add a "Frame..." row that closes the menu and opens the Frame tab. In `VectorCanvas.tsx`, give each tag chip an invisible hit area at least 44px tall without changing the drawn chip height. Keep labels complete (no 6-character cut).
- [x] **Step 6 (green):** Run `node node_modules/typescript/bin/tsc --noEmit` (expect exit 0). Run `node scripts/mobile-ui-check.mjs --only frame --base <preview-host>` for light and dark (expect exit 0). Verify with Playwright: picking a frame closes the Frame sheet; title opens Frame; Layers has no preset grid; arrows are at least 44px; Board options still opens `ArtboardPanel`; screenshots saved to `proof/mobile-ui/phase1-web-frame.png`.
- [x] **Step 7:** Commit: `feat(ink): add Frame tab with direct picker and recents`.

### Task 2: Android - Frame tab, direct picker, recent frames, Layers split

**Skills:** `android-mobile-frontend-design`, `accessibility`, `android-testing`, `android-emulator-automation`, `test-driven-development`.

**Files:**
- Modify: `ink-native/app/src/main/java/com/example/inkstudio/model/StudioModels.kt` (`SheetTab`)
- Modify: `ink-native/app/src/main/java/com/example/inkstudio/viewmodel/StudioViewModel.kt` (`StudioUiState`, `setDevice`, `setArtboard`, `openFramePicker`)
- Modify: `ink-native/app/src/main/java/com/example/inkstudio/ui/sheets/WebStudioSheet.kt` (tab list, meta, body switch)
- Modify: `ink-native/app/src/main/java/com/example/inkstudio/ui/sheets/WebPanelsB.kt` (`WebFrameTab`, `WebLayersTab`, `FrameChip`)
- Modify: `ink-native/app/src/main/java/com/example/inkstudio/ui/components/WebBoardChrome.kt`
- Modify: `ink-native/app/src/main/java/com/example/inkstudio/MainActivity.kt`
- Modify test: `ink-native/app/src/test/java/com/example/inkstudio/DeviceArtboardSizeTest.kt`

**Interfaces:**
- `SheetTab.FRAME`.
- `StudioUiState.recentDeviceIds: List<String> = emptyList()`.
- `fun openFramePicker()`: opens `SheetTab.FRAME` (used by tag, title, and bottom bar). Task 10 adds a focus-name flag for the title path.
- `setDevice(deviceId)` and `setArtboard(preset)` remember a non-blank device ID (newest first, unique, max 4).
- `WebFrameTab(state: StudioUiState, vm: StudioViewModel, modifier: Modifier = Modifier)` in `WebPanelsB.kt`. It reuses `KitsRepository.ARTBOARD_GROUPS`, `ARTBOARD_PRESETS`, `DeviceFrames.ALL`, `DeviceFrames.FINISHES`, and `FrameChip`. Leave a header line for the current frame/name; Task 10 adds the editable field there.
- Move existing test tags with their controls: `layer_preset_*`, `device_frame_*`, `device_finish_*` to Frame tab; `layer_up_*`, `layer_down_*`, `layer_eye_*`, `layer_lock_*` stay in Layers tab.
- `BoardPhoneHeader` title tap opens Frame tab. `ArtboardTagRow` tag tap selects that artboard when needed and opens Frame tab.
- Keep the existing Artboards sheet reachable: add an "Artboards" row to the phone More menu in `WebBoardChrome.kt` that calls the existing `onShowArtboardsChange(true)` path (`MainActivity.kt` already wires `showArtboardsSheet`).

**Steps:**

- [x] **Step 1 (red):** Add two Robolectric tests in `DeviceArtboardSizeTest`: `openFramePickerOpensFrameTab` (call `openFramePicker()`, assert `activeSheet == SheetTab.FRAME`) and `setDeviceKeepsAtMostFourRecentFramesNewestFirst` (set five device IDs, assert four unique IDs with newest first; clear with `""` does not add an entry). Run:
  `./gradlew testDebugUnitTest --tests com.example.inkstudio.DeviceArtboardSizeTest --no-daemon`.
  Expected: fail to compile/run because the tab and fields do not exist.
- [x] **Step 2:** Add `FRAME` to `SheetTab`, `recentDeviceIds` to state, and `openFramePicker()`. Update `setDevice` and `setArtboard` to remember non-blank device IDs. Keep the existing board-name/tag/size behavior.
- [x] **Step 3:** Add `WebFrameTab` with this order: header line for current frame/name, preset grid (reuse the code moved from `WebLayersTab`), "No frame" chip, Recent section when non-empty, all frames grouped by type, finish chips for the current frame. `FrameChip` gets a 48dp minimum touch height. Picking a frame closes the sheet after `setDevice` so the canvas and Undo toast are visible. Keep the Artboards sheet reachable only from the phone More menu, not from this tab.
- [x] **Step 4:** Slim `WebLayersTab`: remove preset/device/finish sections; add a 48dp "Frame · {artboard.name}" row (`testTag("layers_frame_row")`) that calls `vm.openSheet(SheetTab.FRAME)`; keep Scene Stack rows. Raise up/down/eye/lock targets from 40dp to 48dp; add content descriptions such as "Move {layer} up"; keep disabled states and existing test tags.
- [x] **Step 5:** Wire `SheetTab.FRAME` into `WebStudioSheet.kt` tab registry, `webSheetMeta`, and `WebSheetTabBody`. Raise the Frame/Layers tab strip targets to at least 48dp. Update `WebBoardChrome.kt`: phone title opens Frame (`artboard_menu_button` test tag kept or renamed with all UI checks updated); tag chip hit area is at least 48dp tall with an 11sp label; header icon buttons become 48dp; add the "Artboards" row to the phone More menu. Update `MainActivity.kt` title/tag callbacks.
- [x] **Step 6 (green):** Run `./gradlew testDebugUnitTest lintDebug assembleDebug --no-daemon`. Expected: BUILD SUCCESSFUL, all unit tests green, lint 0 errors. Start AVD `apk`, install the APK, tap the title and a tag chip, pick iPhone 16 Pro, reopen and confirm iPhone is first in Recent, check `uiautomator dump` bounds are at least 48dp for title, tag chip, preset, frame and finish chips, and layer arrows. Confirm the Artboards sheet still opens from More. Restore the test board. Save `proof/mobile-ui/phase1-android-frame.png`.
- [ ] **Step 7:** Commit: `feat(android): add Frame tab with direct picker and recents`.

---

## Phase 2: Thumb zone and feedback

### Task 3: Web - compact corner tools and Focus mode

**Skills:** `ui-craft`, `motion`, `accessibility`, `webapp-testing`, `test-driven-development`.

**Files:**
- Modify: `src/ink/components/GooeyToolWheel.tsx`
- Modify: `src/ink/components/VectorCanvas.tsx`
- Modify: `src/ink/App.tsx`
- Modify: `src/ink/components/TopBar.tsx`
- Modify: `src/ink/ink.css` (only if a reduced-motion-safe transition rule is needed)
- Modify: `scripts/mobile-ui-check.mjs`

**Interfaces:**
- `GooeyToolWheelProps` adds `collapsed?: boolean`, `onExpand?: () => void`, `onCollapse?: () => void`, `paused?: boolean`. `App.tsx` owns open/closed state and passes it to both wheels.
- Collapsed mode renders one compact corner button per side: "Add" (left) and "Tools" (right). Each is at least 44×44px, with `aria-label` and `aria-expanded`. Tap calls `onExpand`.
- Expanded mode renders only the opened side's wheel. A pick, outside tap, or collapse action calls `onCollapse`.
- `VectorCanvas` adds `onInteractionChange?: (active: boolean) => void`. It fires true on canvas pointer down and false on pointer up/cancel/lost capture. App uses it for wheel `paused`.
- `paused` is true when `focusMode`, sheet open, non-Select drawing tool active, text edit active, or canvas interaction active. A paused wheel collapses.
- App state: `focusMode: boolean` (phone default false). `TopBarProps` adds `focusMode?: boolean` and `onToggleFocusMode?: () => void`; a "Focus mode" / "Show UI" row appears in phone and desktop More menus. Escape exits Focus mode on web.
- Focus mode hides TopBar, tag chips, asset yard tab, bottom bar, selection row, wheels, and toast. It leaves an "Exit Focus" fixed button at top right, at least 44×44px, `aria-label="Exit Focus mode"`.

**Steps:**

- [x] **Step 1 (red):** Add wheel/Focus checks to `mobile-ui-check.mjs`: at 390×844 initial corner controls are compact buttons with boxes >= 44×44 and no full wheel; tap Tools shows wheel items; pointer down/move on empty canvas hides the wheel while the pointer is down and restores it on release; More -> Focus mode hides header/tags/bar/wheels and shows Exit; Exit restores chrome; Escape exits. Run `--only wheels`. Expected: fail.
- [x] **Step 2:** Add `collapsed`, `paused`, `onExpand`, `onCollapse` to `GooeyToolWheel.tsx`. In collapsed mode render the two compact buttons in the same corners; in expanded mode keep the existing wheel and caption. Add a 120-180ms opacity/scale transition gated by `prefers-reduced-motion`. Hide both while `paused`.
- [x] **Step 3:** Add `onInteractionChange` to `VectorCanvas.tsx` around `handlePointerDown`/`handlePointerUp`/`handlePointerCancel` (verify exact handler names and add `onLostPointerCapture`). Clear the busy flag on unmount. Wire App state: `wheelsOpen` (left/right/none), `canvasBusy`, `focusMode`. Default phone wheels closed; desktop keeps current expanded behavior.
- [x] **Step 4:** Add the Focus mode row to both TopBar variants. In `App.tsx`, gate phone chrome renders with `!focusMode`; add the Exit button and an Escape key handler with cleanup. Opening a sheet or changing screen size exits Focus mode. Add `onToggleFocusMode` to the TopBar call.
- [x] **Step 5 (green):** Run `tsc` (exit 0) and `node scripts/mobile-ui-check.mjs --only wheels --base <preview-host>` in light and dark (exit 0). Check keyboard focus order and `aria-expanded`. Save `proof/mobile-ui/phase2-web-wheels.png` and `phase2-web-focus.png`.
- [ ] **Step 6:** Commit: `feat(ink): collapse corner wheels and add phone Focus mode`.

### Task 4: Android - compact corner tools and Focus mode

**Skills:** `android-mobile-frontend-design`, `motion`, `accessibility`, `android-testing`, `android-emulator-automation`, `test-driven-development`.

**Files:**
- Modify: `ink-native/app/src/main/java/com/example/inkstudio/ui/components/GooeyToolWheel.kt`
- Modify: `ink-native/app/src/main/java/com/example/inkstudio/ui/canvas/VectorCanvasView.kt`
- Modify: `ink-native/app/src/main/java/com/example/inkstudio/MainActivity.kt`
- Modify: `ink-native/app/src/main/java/com/example/inkstudio/ui/components/WebBoardChrome.kt` (More-menu row)

**Interfaces:**
- `CornerThermalWheelsOverlay` adds `collapsed: Boolean = true`, `expandedSide: String? = null`, `paused: Boolean = false`, `onExpand: (String) -> Unit = {}`, `onCollapse: () -> Unit = {}`. `"left"` means Add/Assets, `"right"` means Tools.
- Collapsed and not paused: two 48dp buttons with `testTag("corner_add_button")`, `testTag("corner_tools_button")`, `contentDescription` "Open assets" / "Open tools", `semantics` state description. Tapping one sets `expandedSide`; selecting an item, tapping the canvas, or pausing collapses.
- `VectorCanvasView` adds `onInteractionChange: (Boolean) -> Unit = {}`; fire true on pointer down, false when all pointers are up/cancel/leave. MainActivity tracks `canvasBusy`.
- MainActivity local state: `focusMode` (`rememberSaveable`), `expandedSide` (`rememberSaveable`). `paused = focusMode || state.activeSheet != null || state.activeTool != ToolId.SELECT || state.editingTextNodeId != null || canvasBusy`.
- Focus mode hides `StudioTopBar`/`SiteChrome`, `EditorLayersChip`, `EditorBottomControls`, `ArtboardTagRow`, `AssetYardTab`, selection actions, and corner wheels. It renders one 48dp Exit button at top right (`testTag("focus_exit_button")`, contentDescription "Exit Focus mode"). Back exits Focus mode first via `BackHandler`.
- Add a "Focus mode" row to the phone More menu in `WebBoardChrome.kt`; pass through the existing more-menu callback path used by `MainActivity.kt`.

**Steps:**

- [x] **Step 1 (red):** On the current APK, run the emulator flow described in Step 5. Expected: no compact corner buttons exist and full wheels cover the corners; record the missing test tags as the failure.
- [x] **Step 2:** Add the new parameters and compact buttons to `CornerThermalWheelsOverlay`. Do not rewrite the shader/render path. Keep existing 44dp orb hit boxes when expanded and ensure all compact/exit controls are 48dp. Add a short fade/scale transition that respects the system animator scale.
- [x] **Step 3:** Add pointer-activity reporting to `VectorCanvasView`. Wire MainActivity state for `focusMode`, `expandedSide`, `canvasBusy`, and `paused`. Gate chrome renders; add Exit and Back handling; add the More-menu row.
- [x] **Step 4 (green):** Run `./gradlew testDebugUnitTest lintDebug assembleDebug --no-daemon`. On the emulator, check with uiautomator bounds: compact Add/Tools buttons are 48dp; tapping Tools opens the wheel; dragging the canvas hides it during the drag; Focus mode hides all chrome and shows Exit; Back exits Focus before leaving the app. Save `proof/mobile-ui/phase2-android-wheels.png` and `phase2-android-focus.png`.
- [ ] **Step 5:** Commit: `feat(android): collapse corner wheels and add Focus mode`.

### Task 5: Web - one-thumb bar, selection action row, Undo toast

**Skills:** `ui-craft`, `accessibility`, `frontend-design`, `webapp-testing`, `test-driven-development`.

**Files:**
- Create: `src/ink/components/MobileThumbBar.tsx`
- Modify: `src/ink/App.tsx`
- Modify: `src/ink/components/TopBar.tsx`
- Modify: `src/ink/components/StudioSheet.tsx` (only if a prop/helper is needed; avoid unrelated edits)
- Modify: `scripts/mobile-ui-check.mjs`

**Interfaces:**
- `MobileThumbBarProps = { canUndo: boolean; canRedo: boolean; onUndo(): void; onRedo(): void; onFit(): void; onLayers(): void; onFrame(): void }`. Render Undo, Redo, Fit, Layers, Frame as 48×48px touch targets with visible icons and small labels; disabled buttons use `disabled` and `aria-disabled`. The bar hides when `focusMode`, a sheet is open, or not phone.
- `TopBar` adds `onZoomIn`, `onZoomOut`, `onZoomToFit` props for the phone More menu (or reuse existing callbacks if already present; verify before adding). Keep old zoom behavior reachable.
- Toast state in `App.tsx`: `announcement: { message: string; undo: boolean } | null`. Keep helper signature backward-compatible: `announce(message: string, options?: { undo?: boolean; durationMs?: number }): void`. Default duration 2400 ms; 5000 ms when `options.undo` is true. Clear the previous timer before setting a new one, and clear it on unmount.
- `undoRef` points to `handleUndo`. `handleUndo` clears the toast's undo action when it runs. `handleRedo` is unchanged.
- `commitNodes` announcements pass `{ undo: true }`. Frame/preset board changes push one snapshot before changing `artboards` (new helper beside `handleUpdateArtboard`; use the existing `snapshotCurrent()` shape) and announce with `{ undo: true }`. This covers `handleUpdateArtboard`, TopBar `onSelectArtboard`, and StudioSheet `onChangeArtboard`. Do not push two snapshots for one pick when dimensions also reflow.
- Phone selection row replaces the current phone selection bubble content: Edit, Duplicate, Delete, More, each 48×48px. Group/Ungroup move into the More menu. More also offers "Arrange in Layers" (`setActiveSheet('layers')`) and "Frame options" (`setActiveSheet('frame')`). No duplicate actions for desktop; desktop selection row stays.
- Layout: bottom bar at safe-area + 8px, height about 56px; selection row above it (about 72px offset); toast above the selection row. All use `fixed` and center alignment. Bar/row/toast hide behind sheets and Focus mode.
- Toast markup keeps `role="status"` and `aria-live="polite"`; only the Undo button is interactive (`pointer-events-auto`).

**Steps:**

- [x] **Step 1 (red):** Add checks to `mobile-ui-check.mjs`: phone bar shows Undo, Redo, Fit, Layers, Frame, all >= 44×44; Frame opens Frame tab; Layers opens Layers; Fit changes zoom toward fit; select a shape and check the row has Edit/Duplicate/Delete/More with More containing Group/Ungroup (as available), Arrange in Layers, Frame options; change the frame and check a toast with an Undo button appears, tap Undo, check the old frame returns; zoom out/in are still in More; sheet open and Focus mode hide the bar/row/toast. Run `--only thumbbar`. Expected: fail.
- [x] **Step 2:** Create `MobileThumbBar.tsx`. Replace the phone undo/redo block and phone zoom pill in `App.tsx` with it. Move zoom in/out into the phone More menu; keep Fit as its own bar button. Add the Exit Focus guard.
- [x] **Step 3:** Rework the phone selection bubble into the four-button row above the bar. Keep it within the viewport at 343px width and near the selection only if it does not collide with the bar; clamp it above the bar. Add the More menu and reuse existing `handleGroupSel`, `handleUngroupSel`, `handleDuplicate`, `handleDelete`, `setActiveSheet`.
- [x] **Step 4:** Change `announce` and the toast render (both the canvas toast and the BoardsScreen toast) to use the object state and timer cleanup. Add Undo button rendering with 44px/48px target and `aria-label="Undo"`. Update frame/preset handlers to push one snapshot and call `announce(..., { undo: true })`. Update `commitNodes` to use undoable announcements. Ensure undo still restores nodes, artboards, selection, and tokens using the existing snapshot fields.
- [x] **Step 5 (green):** Run `tsc` (exit 0) and `node scripts/mobile-ui-check.mjs --only thumbbar --base <preview-host>` in light and dark (exit 0). Check 343px width for overlap and labels; check keyboard focus and disabled states. Save `proof/mobile-ui/phase2-web-thumbbar.png`, `phase2-web-selection.png`, `phase2-web-undo-toast.png`.
- [ ] **Step 6:** Commit: `feat(ink): add phone thumb bar, selection actions and undo toast`.

### Task 6: Android - one-thumb bar, selection action row, Undo toast

**Skills:** `android-mobile-frontend-design`, `accessibility`, `android-testing`, `android-emulator-automation`, `test-driven-development`.

**Files:**
- Modify: `ink-native/app/src/main/java/com/example/inkstudio/viewmodel/StudioViewModel.kt`
- Modify: `ink-native/app/src/main/java/com/example/inkstudio/ui/components/EditorChrome.kt`
- Modify: `ink-native/app/src/main/java/com/example/inkstudio/ui/components/WebBoardChrome.kt`
- Modify: `ink-native/app/src/main/java/com/example/inkstudio/MainActivity.kt`
- Modify test: `ink-native/app/src/test/java/com/example/inkstudio/DeviceArtboardSizeTest.kt`

**Interfaces:**
- `StudioUiState` adds `announcementUndoable: Boolean = false`.
- `fun announce(msg: String, undoable: Boolean = false)`: stores both values; timeout is 5000 ms when undoable, otherwise 2400 ms. Clear both on timeout. Existing one-argument calls stay valid.
- Mark these announcements undoable when they correspond to a pushed snapshot: `setDevice`, `setDeviceFinish`, `setArtboard`, `deleteSelected`, `duplicateSelected`, `moveLayerBy`, `reorderLayer`, later `renameArtboard`/`renameLayer`. Verify each pushes a snapshot once before announcing.
- MainActivity announcement overlay becomes a bottom-center snackbar above the thumb bar/selection row (use safe-area/navigation padding). When `announcementUndoable && canUndo`, show an "Undo" button with 48dp target and `testTag("toast_undo")`; tap calls `vm.undo()`. Keep text readable at 11sp or larger. Hide while Focus mode.
- `EditorBottomControls` already takes `canUndo`, `canRedo`, `onUndo`, `onRedo`, `onZoomOut`, `onZoomFit`, `onZoomIn`, `themeDark`, `modifier`. Keep those and add `onOpenLayers: () -> Unit`, `onOpenFrame: () -> Unit`. Render five 48dp targets with icons and small labels: Undo, Redo, Fit, Layers, Frame. Remove the old 18dp zoom icon group from this component; keep using `onZoomOut`/`onZoomIn` in new phone More-menu rows (reuse existing viewport clamp logic from MainActivity).
- Remove the bottom-right `EditorLayersChip` render from MainActivity (Layers is now in the bar); keep `AssetYardTab` unless it collides (check bounds).
- New `SelectionActionBar` composable in `EditorChrome.kt`: props `canGroup`, `canUngroup`, `onEdit`, `onDuplicate`, `onDelete`, `onOpenLayers`, `onOpenFrame`. Four 48dp buttons with `testTag`s `sel_action_edit`, `sel_action_duplicate`, `sel_action_delete`, `sel_action_more`. More opens a small menu with Group/Ungroup (when enabled), "Arrange in Layers", "Frame options". Show only when `selectedIds.isNotEmpty()`, `activeSheet == null`, not editing text, not focus.
- MainActivity wires Edit -> `vm.openSheet(SheetTab.INSPECTOR)`, Duplicate -> `vm.duplicateSelected`, Delete -> `vm.deleteSelected`, Layers/Frame -> `vm.openSheet(...)`. Group/Ungroup -> existing `vm.groupSelected`/`vm.ungroupSelected`.

**Steps:**

- [x] **Step 1 (red):** Add Robolectric tests to `DeviceArtboardSizeTest`: after `setDevice("iphone-16-pro")`, `announcement` is non-blank and `announcementUndoable` is true; `undo()` restores the previous frame; `announce("plain")` leaves `announcementUndoable` false; use `shadowOf(Looper.getMainLooper()).idleFor(...)` to show the plain toast clears at 2400 ms and the undoable one stays at 2400 ms and clears after 5000 ms. Run targeted test; expected fail.
- [x] **Step 2:** Add the state field, update `announce`, and pass `undoable = true` at the listed call sites. Confirm each site pushes one snapshot; fix double pushes. Run targeted test; expected pass.
- [x] **Step 3:** Update `EditorBottomControls` to the five-target bar; add `SelectionActionBar`; move zoom out/in to the phone More menu; remove the old layers chip render; wire MainActivity. Keep `testTag`s stable or add new ones.
- [x] **Step 4:** Replace the top announcement chip with the bottom snackbar and Undo button. Handle focus, sheets, and IME insets; toast hides in Focus mode and when no announcement is set. Position it above the selection row when selection exists and above the thumb bar otherwise.
- [x] **Step 5 (green):** Run full Android checks: BUILD SUCCESSFUL, tests green, lint 0 errors. On the emulator: bar buttons are 48dp; Fit fits board; Layers/Frame open; selection bar appears with selection; Duplicate then Undo toast restores; delete then Undo restores; frame change then Undo restores old frame; zoom out/in work from More; no overlap with wheels at 393×852. Save `proof/mobile-ui/phase2-android-thumbbar.png`, `phase2-android-selection.png`, `phase2-android-undo-toast.png`.
- [ ] **Step 6:** Commit: `feat(android): add thumb bar, selection actions and undo toast`.

---

## Phase 3: One-finger canvas and edits

### Task 7: Android - one-finger gestures, hit areas, rotate control, haptics

**Skills:** `android-mobile-frontend-design`, `accessibility`, `android-testing`, `android-emulator-automation`, `test-driven-development`.

**Files:**
- Modify: `ink-native/app/src/main/java/com/example/inkstudio/ui/canvas/CanvasGestures.kt`
- Modify: `ink-native/app/src/main/java/com/example/inkstudio/ui/canvas/VectorCanvasView.kt`
- Create: `ink-native/app/src/main/java/com/example/inkstudio/ui/canvas/CanvasQuickMenu.kt`
- Modify: `ink-native/app/src/main/java/com/example/inkstudio/MainActivity.kt`
- Modify test: `ink-native/app/src/test/java/com/example/inkstudio/CanvasGestureMachineTest.kt`

**Interfaces:**
- `CanvasGestureMachine` adds `CanvasGestureMode.PAN`. In Select tool, a single pointer down on empty canvas creates a pan interaction; move updates the viewport by the drag delta (reuse the existing viewport action used by pinch; do not add a second viewport update path); up ends it. Pen/add tools keep their current empty-canvas behavior.
- Double-tap empty canvas (same position within 32dp, within 320ms, Select tool, no movement) emits the fit action. Existing double-tap behavior on text/objects stays.
- Long-press constants: `LONG_PRESS_MS = 450L`, `LONG_PRESS_SLOP_DP = 8f`. Add `fun onTick(ctx: CanvasGestureContext, x: Float, y: Float, timeMs: Long): List<CanvasGestureAction>` (name is new; keep it deterministic for tests). `VectorCanvasView` starts a coroutine timer on down and cancels on move beyond slop, up, cancel, or pointer count change. Emit `CanvasGestureAction.ShowQuickMenu` (or equivalent action consumed in `applyActions`) for empty canvas vs selected object.
- New callbacks on `VectorCanvasView`: `onLongPressEmpty: (Float, Float) -> Unit = { _, _ -> }`, `onLongPressSelection: (Float, Float) -> Unit = { _, _ -> }`. Double-tap empty and the quick-menu Fit row use the existing `onZoomFitOrSelection` path. MainActivity holds `quickMenu: CanvasQuickMenuState?` and renders `CanvasQuickMenuOverlay`.
- `CanvasQuickMenuState` data class: `{ kind: Empty|Selection, x: Float, y: Float }` in `CanvasQuickMenu.kt`. `CanvasQuickMenuOverlay` renders a small card at the clamped tap point with 48dp rows and scrim/outside-tap dismissal. Empty rows: Add text (`selectTool(ToolId.TEXT)`), Shapes (`openSheet(SheetTab.SHAPES)`), Frame (`openSheet(SheetTab.FRAME)`), Fit (`zoomToFitOrSelection()`). Selection rows: Duplicate (`duplicateSelected()`), Delete (`deleteSelected()`), Edit (`openSheet(SheetTab.INSPECTOR)`), Arrange (`openSheet(SheetTab.LAYERS)`). All these VM calls exist.
- Handles: add `SELECTION_HANDLE_HIT_DP = 48f` hit area around each corner and rotate knob. Draw handles at least 12dp wide in `CanvasRenderer.kt` or `VectorCanvasView.kt` (whichever owns handle drawing; verify). The move/resize/rotate hit test uses the 48dp area and nearest handle.
- Rotate HUD: new composable in `VectorCanvasView.kt` (or `CanvasRotateHud.kt`) shown when exactly one node is selected, Select tool active, no sheet/edit/quick menu. Contains -15° and +15° buttons (48dp) and a horizontal slider from -180° to 180° whose thumb/touch height is at least 48dp. On first slider movement, take a snapshot of the pre-drag node list; live updates use `latestOnMutateNodes(updated, recordHistory = false)`; on release commit one history entry (or use the existing mutation commit path so one undo reverts the whole drag). Degree buttons apply one commit each. Rotation is around the node center. Add a top-level pure helper `rotateNodesAroundCenter(nodes: List<SceneNode>, ids: Collection<String>, deltaDeg: Float): List<SceneNode>` in `CanvasGestures.kt` (reuse an existing rotation helper if one exists) and test it.
- Haptics: use `LocalHapticFeedback.current.performHapticFeedback(HapticFeedbackType.TextHandleMove)` on long-press and on 15° snap crossings while rotating; store last snapped step so continuous drag does not fire every frame.

**Steps:**

- [x] **Step 1 (red):** Add tests to `CanvasGestureMachineTest`: empty-canvas drag changes viewport pan (not marquee/selection); double-tap empty emits fit; long-press timer on empty emits quick-menu action; moving >8dp or lifting cancels it; long-press on selected node emits selection quick menu; touching 20dp from a corner handle still starts resize; touching 20dp from the rotate knob starts rotate; rotation helper rotates around center by the given delta. Run targeted test; expected fail.
- [x] **Step 2:** Implement PAN, double-tap fit, long-press timer/action, and the expanded handle hit test in `CanvasGestures.kt`. Keep existing pinch as an extra. Update `VectorCanvasView.kt` to drive the timer, emit actions, and call the new callbacks.
- [x] **Step 3:** Add `CanvasQuickMenu.kt` and wire it in MainActivity with existing VM actions; close it on outside tap, Back, tool change, or selection change. Add haptic feedback on long-press and rotate snap. Add the rotate HUD and mutation/undo pipeline.
- [x] **Step 4 (green):** Run full Android checks (tests/lint/assemble). On the emulator: drag empty canvas pans; double-tap fits; long-press empty shows four rows and each action works; long-press selection shows four rows and actions work; resize from ~20dp outside the visible corner works; rotate slider rotates with one finger and one Undo reverts the drag; ±15° buttons work; haptic fires on long-press (device log/observe). Save `proof/mobile-ui/phase3-android-gestures.png` and `phase3-android-rotate.png`.
- [ ] **Step 5:** Commit: `feat(android): add one-finger canvas gestures, bigger handles and rotate HUD`.

### Task 8: Web - one-finger gestures, hit areas, rotate control, haptics

**Skills:** `ui-craft`, `accessibility`, `webapp-testing`, `test-driven-development`.

**Files:**
- Modify: `src/ink/components/VectorCanvas.tsx`
- Modify: `src/ink/App.tsx`
- Create: `src/ink/components/CanvasQuickMenu.tsx`
- Modify: `scripts/mobile-ui-check.mjs`

**Interfaces:**
- `VectorCanvasProps` adds `touchPanOnEmpty?: boolean` (App passes `isPhone`), `onLongPressEmpty?: (clientX: number, clientY: number) => void`, `onLongPressSelection?: (clientX: number, clientY: number) => void`, and `onZoomToFit: () => void` (App passes `handleZoomToFit`). App owns quick-menu state and actions, so VectorCanvas needs no sheet callback.
- App state: `quickMenu: { kind: 'empty' | 'selection'; x: number; y: number } | null`; renders `<CanvasQuickMenu>` fixed over the canvas with 44px rows. Empty items: Add text (`setActiveTool('text')`), Shapes (`setActiveSheet('shapes')`), Frame (`setActiveSheet('frame')`), Fit (`handleZoomToFit`). Selection items: Duplicate (`handleDuplicate`), Delete (`handleDelete`), Edit (`setActiveSheet('inspector')`), Arrange (`setActiveSheet('layers')`). Close on outside pointer down, Escape, tool/sheet/selection change, with listener cleanup.
- In `VectorCanvas.tsx`: when `touchPanOnEmpty` and Select tool and pointer down hits empty canvas/artboard background, start pan mode and update viewport pan on pointer move; do not marquee. Double-tap empty (within 32px/320ms) calls `onZoomToFit`; keep double-tap text edit. Long-press timer: 450ms, cancel on >8px move, pointer up/cancel, or unmount. Long-press over a selected node calls `onLongPressSelection`; empty calls `onLongPressEmpty`. Use pointer capture so touch drag does not scroll/select text.
- Handles: visible selection handles >= 12px diameter; add transparent hit circles/rects >= 44px around the four corners and rotate knob. Keep existing rotate stem; hit test uses the larger targets. Existing handle drag/resize/rotate math stays.
- Rotate HUD: inline/portal control shown for one selection with Select tool, no sheet, no quick menu: -15°/+15° buttons (44px) and `<input type="range" min={-180} max={180} step={1}>` with a 44px touch area. Use existing `onLiveUpdateNodes` during drag with a baseline snapshot; call `onCommitNodes(next, 'Rotated object', baselineNodes)` once on release so one Undo reverts the drag. Degree buttons commit once each. Position above the bottom bar/selection row so it does not overlap.
- Haptics: call `navigator.vibrate?.(8)` on long-press trigger and when rotation crosses each 15° step; guard with feature detection and do not call continuously. No vibration if the API is absent.

**Steps:**

- [x] **Step 1 (red):** Add checks to `mobile-ui-check.mjs` using a mobile context with touch: drag empty canvas changes the camera transform/pan; double-tap empty fits (zoom changes toward fit); long-press empty opens a menu with Add text/Shapes/Frame/Fit and each action opens the expected tool/sheet or fits; long-press selected shows Duplicate/Delete/Edit/Arrange and actions work; pointer down ~20px outside a corner and drag resizes the object; rotate slider changes rotation and one Undo restores it; ±15° buttons work; all menu/hud buttons are >= 44px. Run `--only gestures`. Expected: fail.
- [x] **Step 2:** Add the touch-pan branch, double-tap, and long-press timer to `VectorCanvas.tsx`; clean up timers/listeners on unmount and pointer cancel. Add `onInteractionChange` remains wired from Task 3. Add the bigger invisible handle hit targets and keep visible sizes.
- [x] **Step 3:** Create `CanvasQuickMenu.tsx`, add App state and actions, and position/dismiss safely (clamp inside viewport, above bottom bar). Add the rotate HUD with baseline/commit undo behavior and haptics.
- [x] **Step 4 (green):** Run `tsc` (exit 0) and `node scripts/mobile-ui-check.mjs --only gestures --base <preview-host>` in light and dark (exit 0). Verify at 390×844 and 343×844. Save `proof/mobile-ui/phase3-web-gestures.png` and `phase3-web-rotate.png`.
- [ ] **Step 5:** Commit: `feat(ink): add one-finger canvas gestures, bigger handles and rotate HUD`.

### Task 9: Web - rename board from the Frame panel name field

**Skills:** `ui-craft`, `accessibility`, `webapp-testing`, `test-driven-development`.

**Files:**
- Modify: `src/ink/components/TopBar.tsx`
- Modify: `src/ink/components/StudioSheet.tsx`
- Modify: `src/ink/App.tsx`
- Modify: `scripts/mobile-ui-check.mjs`

**Interfaces:**
- `TopBarProps` adds `onOpenFrame?: (options?: { focusName?: boolean }) => void`. The phone title button calls `onOpenFrame?.({ focusName: true })` (fallback to `onOpenSheet('frame')`). The desktop board menu adds "Rename board..." and calls `onOpenFrame?.({ focusName: true })` after closing the menu. Title `aria-label` becomes "Board name and frame for {name}".
- App adds `frameNameFocus: boolean`, `openFrameSheet(options?: { focusName?: boolean })` (sets focus flag and calls `openStudioSheet('frame')`), and passes `focusName={frameNameFocus}`, `onRenameArtboard={handleRenameArtboard}`, and `onFocusNameConsumed={() => setFrameNameFocus(false)}` to StudioSheet. Tag/chip, bottom bar, and Layers Frame row call `openFrameSheet()` with no focus; `handleOpenArtboardOptions` and `onOpenFrame` from TopBar are wired in App.
- `StudioSheetProps` adds `focusName?: boolean`, `onRenameArtboard: (name: string) => void`, `onFocusNameConsumed?: () => void`. `FramePickerPanel` receives these plus the existing new props.
- `handleRenameArtboard(rawName: string)` in App: trim; reject empty or unchanged; clamp to 60 chars; push one snapshot (same shape as frame/preset changes), clear redo, update active artboard `name` only, bump history, close the sheet (`setActiveSheet(null)`), reset focus flag, and call `announce('Renamed board to ...', { undo: true })`. Tag text follows the name. Do not change frame, size, deviceFinish, or tags.
- Name field at the top of Frame tab: input prefilled with the current name, min height 44px, max length 60, plus Save and Cancel buttons at least 44×44px. Save is disabled when trimmed text is empty or unchanged. Enter saves; Escape restores the current name and removes focus (keeps the sheet open); Save commits and closes the sheet. When `focusName` is true, focus and select the input after the panel renders, then call `onFocusNameConsumed`. When opened from the tag/chip, bottom bar, or Layers, do not focus the field. Clean up focus timers/effects on unmount.

**Steps:**

- [x] **Step 1 (red):** Add checks to `mobile-ui-check.mjs`: tap phone title -> Frame tab opens, name input is `document.activeElement`, its text is fully selected; clear input -> Save disabled; type "Samsung Galaxy Tab S9 Landscape" -> Save updates header and chip text, closes sheet, toast shows Undo; tap Undo restores old name; reopen from title, change text, press Escape -> old name kept and sheet stays; open Frame from tag chip -> name input is not focused; desktop board menu has "Rename board..." and opens the Frame tab with the name focused. Run `--only rename`. Expected: fail.
- [x] **Step 2:** Add `handleRenameArtboard`, `frameNameFocus`, and `openFrameSheet` in App. Make sure the snapshot includes nodes/selection/artboards and undo restores the old name. Pass the new props to StudioSheet and TopBar.
- [x] **Step 3:** Add the name field header to `FramePickerPanel` in `StudioSheet.tsx` with local draft state, focus/select effect keyed on `focusName`, Enter/Escape handling, 44px Save/Cancel, and 60-character clamp. Wire TopBar phone title and desktop "Rename board..." to `onOpenFrame({ focusName: true })`. Keep tag/bottom bar/Layers opening without focus.
- [x] **Step 4 (green):** Run `tsc` (exit 0) and `node scripts/mobile-ui-check.mjs --only rename --base <preview-host>` in light and dark (exit 0). Check keyboard navigation and labels. Save `proof/mobile-ui/phase3-web-rename.png`.
- [ ] **Step 5:** Commit: `feat(ink): rename the board from the Frame panel`.

### Task 10: Android - rename board from the Frame panel name field

**Skills:** `android-mobile-frontend-design`, `accessibility`, `android-testing`, `android-emulator-automation`, `test-driven-development`.

**Files:**
- Modify: `ink-native/app/src/main/java/com/example/inkstudio/viewmodel/StudioViewModel.kt`
- Modify: `ink-native/app/src/main/java/com/example/inkstudio/ui/sheets/WebPanelsB.kt` (`WebFrameTab` name field)
- Modify: `ink-native/app/src/main/java/com/example/inkstudio/MainActivity.kt`
- Modify test: `ink-native/app/src/test/java/com/example/inkstudio/DeviceArtboardSizeTest.kt`

**Interfaces:**
- `StudioUiState` adds `focusArtboardName: Boolean = false`.
- `fun openFramePicker(focusName: Boolean = false)`: sets `activeSheet = SheetTab.FRAME` and `focusArtboardName = focusName`. `openSheet(tab)` resets `focusArtboardName = false` for all other paths. Add `fun clearFrameNameFocus()` to set it false. Title wiring uses `openFramePicker(focusName = true)`; tag chip uses `openFramePicker()` after selecting that artboard; bottom bar/Layers use `openSheet(SheetTab.FRAME)`.
- `fun renameArtboard(rawName: String)` in VM: trim; take at most 60 chars; ignore blank or unchanged; push one snapshot; update the active artboard's `name` only with `recordHistory = false`; call `announce("Renamed board to $name", undoable = true)`. Callers close the sheet after a successful rename so the Undo toast is visible.
- `WebFrameTab` adds the name field at the top, before the preset grid: single-line `BasicTextField`/`OutlinedTextField` prefilled from `state.artboard.name`, 48dp minimum height, max 60 chars, `KeyboardOptions(imeAction = ImeAction.Done)`, `KeyboardActions(onDone = save)`. Save and Cancel are 48dp buttons (`testTag("frame_name_save")`, `frame_name_cancel`; Save disabled when trimmed text is empty or unchanged). When `state.focusArtboardName` is true, a `LaunchedEffect` requests focus and selects all text, then calls `vm.clearFrameNameFocus()`. Save calls `vm.renameArtboard(text)`, clears focus/hides keyboard, and for a valid change calls `vm.openSheet(null)`. Cancel restores the current name and clears focus (keeps the sheet open). Leaving/restarting the tab resets the draft from `state.artboard.name`.
- Keep `BoardPhoneHeader` title tap wired to `vm.openFramePicker(focusName = true)` in MainActivity (test tag stays `artboard_menu_button` or is renamed with UI checks updated). All header icons keep 48dp targets from Task 2.

**Steps:**

- [x] **Step 1 (red):** Add Robolectric tests to `DeviceArtboardSizeTest`: `renameArtboardTrimsAndUpdatesName`, `renameArtboardRejectsBlankAndUnchanged`, `renameArtboardUndoRestoresOldName`, `renameArtboardClampsToSixtyCharacters`, `openFramePickerFocusesNameOnlyWhenAsked` (`openFramePicker(true)` sets `activeSheet == FRAME` and `focusArtboardName == true`; `openFramePicker()` and `openSheet(FRAME)` set false; `clearFrameNameFocus()` clears it). Run targeted test; expected fail.
- [x] **Step 2:** Implement the state field, `openFramePicker(focusName)`, `clearFrameNameFocus`, `openSheet` reset, and `renameArtboard`. Run targeted test; expected pass.
- [x] **Step 3:** Add the name field header and Save/Cancel row to `WebFrameTab` with focus/selectAll, IME Done, 60-char clamp, cancel restore, and 48dp controls. Wire MainActivity title to `openFramePicker(focusName = true)` and ensure tag tap opens without focus. Close the sheet after a successful save.
- [x] **Step 4 (green):** Run full Android checks. On the emulator: tap title -> Frame sheet opens with name field focused and selected; IME Done saves and closes sheet; toast shows Undo; Undo restores old name; empty field disables Save; Cancel restores; tapping the tag chip opens Frame with the field unfocused; tag chip shows the new first word. Save `proof/mobile-ui/phase3-android-rename.png`. Restore test board.
- [ ] **Step 5:** Commit: `feat(android): rename the board from the Frame panel`.

---

## Phase 4: Readability, sheets, and guide

### Task 11: Web - typography, contrast, sheet behavior

**Skills:** `ui-craft`, `accessibility`, `frontend-design`, `motion`, `webapp-testing`, `test-driven-development`.

**Files:**
- Modify: `src/styles.css` and/or `src/ink/ink.css` (tokens only)
- Modify: `src/ink/components/TopBar.tsx`
- Modify: `src/ink/components/VectorCanvas.tsx`
- Modify: `src/ink/components/GooeyToolWheel.tsx`
- Modify: `src/ink/components/StudioSheet.tsx`
- Modify: `scripts/mobile-ui-check.mjs`

**Interfaces:**
- Typography: phone title 15px, medium weight, color `var(--color-ink)` (not muted), max width 56vw, ellipsis only when the name overflows. Tag chip label 11px and shows the full first word. Frame/device/finish chips at least 11px. Sheet footer/meta labels that carry meaning use the readable dim token, not 6-9px low-contrast text on phone. (Keep desktop sheet density if needed; phone overrides are acceptable.)
- Contrast: add or adjust a `--color-ink-dim` token in `styles.css` for light/dark if `--color-ink-muted` fails 4.5:1 on its surface; update `--wheel-caption` in `ink.css` so captions reach 4.5:1 on both themes and remove the `opacity: 0.85` reduction if needed. Record the measured ratio in a CSS comment. Do not hard-code section-local grays.
- Sheet height: `sheetH` initial state 50; `SNAP_HEIGHTS = [30, 50, 92]`. Default opens at 50vh on phone; desktop side panel unchanged.
- Outside tap: inside the `createPortal` return, render a phone-only scrim button before the `<aside>`: fixed inset-0, z-30, transparent/dim background, `md:hidden`, `aria-label="Close panel"`, onClick `onChangeTab(null)`. The sheet stays z-40. Do not block desktop.
- Scroll memory: keep `scrollByTabRef = useRef<Record<string, number>>({})`; attach a ref to the sheet's scroll container; save current offset before tab changes and restore in `useLayoutEffect` when `activeTab` changes (after content renders, using `requestAnimationFrame` if needed). Add `data-layer-row={node.id}` and `data-selected` to Layers rows. When Layers opens with a selected row, scroll it into view with `scrollIntoView({ block: 'nearest' })`.
- Keep reduced-motion behavior for sheet/other transitions; no new animations required for this task.

**Steps:**

- [x] **Step 1 (red):** Add checks to `mobile-ui-check.mjs`: at 390×844 sheet opens at ~50% of viewport (current 38 fails); tapping the scrim closes; opening Layers, scrolling, switching tabs, and returning restores scroll; opening Layers with a far-down selected row makes it visible; computed contrast ratios for title, tag chip, wheel caption, and sheet meta meet >= 4.5:1 (>= 3:1 for large text) in both themes; title font-size >= 15px, chip font-size >= 11px; a 24-character name fits without ellipsis at 390px. Run `--only sheettype`. Expected: fail on height and contrast.
- [x] **Step 2:** Update tokens/typography in `styles.css`, `ink.css`, `TopBar.tsx`, `VectorCanvas.tsx`, `GooeyToolWheel.tsx`, and phone sheet labels.
- [x] **Step 3:** Update `sheetH` initial/snap values and add the scrim. Add scroll memory and selected-row reveal with cleanup-safe ref reads. Ensure the scrim does not appear on desktop or block sheet interaction.
- [x] **Step 4 (green):** Run `tsc` (exit 0) and `node scripts/mobile-ui-check.mjs --only sheettype --base <preview-host>` in light and dark (exit 0). Check reduced-motion and 343px width. Save `proof/mobile-ui/phase4-web-sheet.png`, `phase4-web-type-light.png`, `phase4-web-type-dark.png`.
- [ ] **Step 5:** Commit: `feat(ink): improve phone type contrast and sheet behavior`.

### Task 12: Android - typography, contrast, sheet behavior

**Skills:** `android-mobile-frontend-design`, `accessibility`, `android-testing`, `android-emulator-automation`, `test-driven-development`.

**Files:**
- Modify: `ink-native/app/src/main/java/com/example/inkstudio/ui/sheets/SheetMetrics.kt`
- Modify: `ink-native/app/src/main/java/com/example/inkstudio/ui/sheets/StudioSheetContainer.kt`
- Modify: `ink-native/app/src/main/java/com/example/inkstudio/ui/sheets/WebStudioSheet.kt`
- Modify: `ink-native/app/src/main/java/com/example/inkstudio/ui/sheets/WebPanelsBShared.kt` and `WebPanelTabs.kt` (palette tokens only as needed)
- Modify: `ink-native/app/src/main/java/com/example/inkstudio/ui/components/WebBoardChrome.kt`
- Modify: `ink-native/app/src/main/java/com/example/inkstudio/ui/components/GooeyToolWheel.kt`
- Modify test: `ink-native/app/src/test/java/com/example/inkstudio/SheetMetricsTest.kt`
- Create test: `ink-native/app/src/test/java/com/example/inkstudio/ChromeContrastTest.kt`

**Interfaces:**
- `SheetMetrics.DEFAULT_PERCENT = 50f`, `SNAP_PERCENTS = listOf(30f, 50f, 92f)`; keep live drag clamp/snap logic.
- Phone sheet presentation in `StudioSheetContainer.kt`: when `!isExpandedPane`, render a Box fillMaxSize with a scrim (`testTag("sheet_scrim")`, tappable `vm.openSheet(null)`, background black at ~35% alpha) and a bottom-aligned Surface filling `state.sheetHeightPercent / 100f` of the available height, full width, rounded top corners. Put a drag handle at the top of the sheet (48dp touch height) that updates height live and snaps on release with `SheetMetrics.snapPercent`. Keep `WebStudioPhoneSheet` content inside. `isExpandedPane` keeps the current side pane with no scrim/height override. Ensure Back closes as before.
- Scroll memory per tab: hold a per-tab `ScrollState` map or save/restore scroll values keyed by tab in `WebStudioPhoneSheet`/`WebLayersTab`; when Layers opens with selected rows, scroll the selected row into view (use `LazyListState` or scroll state; pick one and keep it consistent).
- Typography: phone title 15sp medium in ink color, up to available width; header title/icon targets 48dp; tag chip text 11sp and 48dp hit height; chip labels >= 11sp. Existing wheel caption must be readable against the wheel corner background.
- Contrast: adjust `webSheetPalette`/`webTwPalette`/`WebPanelTabs` muted values or add a stronger dim token, and update wheel caption color so pairs meet >= 4.5:1 on their backgrounds in dark and light. `ChromeContrastTest` (Robolectric, SDK 34) computes relative luminance for the exported palette foreground/background pairs and asserts the ratios.
- Keep the sheet content backgrounds opaque enough that text contrast is measured against the real surface.

**Steps:**

- [x] **Step 1 (red):** Update `SheetMetricsTest` expected default 50 and snaps [30, 50, 92]; add clamp/release tests for the new snap table. Add `ChromeContrastTest` checking the changed sheet/tw/wheel text/background pairs in both themes for >= 4.5:1 (or >= 3:1 for large text). Run targeted tests; expected fail because old values fail.
- [x] **Step 2:** Update `SheetMetrics` and tests. Update `StudioSheetContainer.kt` with the scrim, half-height bottom Surface, and drag handle. Preserve expanded pane behavior. Add scroll memory and selected-row reveal.
- [x] **Step 3:** Apply typography and contrast changes in header, tag row, chips, wheel captions, and sheet palettes. Update tests until green.
- [x] **Step 4 (green):** Run full Android checks (tests/lint/assemble). On the emulator: sheet opens near half height; scrim tap closes; drag handle snaps at 30/50/92; Layers returns to its scroll offset and reveals the selected row; labels/chips fit at 393dp width; screenshots dark/light `proof/mobile-ui/phase4-android-sheet-dark.png`, `phase4-android-sheet-light.png`, `phase4-android-type.png`.
- [ ] **Step 5:** Commit: `feat(android): improve phone type contrast and sheet behavior`.

### Task 13: Web - first-run guide and web review pass

**Skills:** `ui-craft`, `accessibility`, `webapp-testing`, `review`, `test-driven-development`.

**Files:**
- Create: `src/ink/components/MobileGuide.tsx`
- Modify: `src/ink/App.tsx`
- Modify: `scripts/mobile-ui-check.mjs`

**Interfaces:**
- `MobileGuide` props: `{ onDone: () => void }`. Internal `step` state 0..2. App owns storage: reads `localStorage['ink-mobile-guide-v1']` safely with try/catch and writes `'done'` in `onDone`. Mark done on Skip or Start.
- Steps and copy: use the exact three steps in spec D8. Last primary button says "Start"; earlier says "Next"; secondary button says "Skip". All buttons min-h/min-w 44px. Show "Step n of 3". `role="dialog"`, `aria-modal="true"`, labelled by the step title. Focus primary button on open; Escape calls `onDone` (same as Skip). Clean up keydown listeners. Restore focus to the canvas/main after close.
- App state: `guideOpen` starts true when phone (`window.matchMedia('(max-width: 699px)').matches`) and storage is not `'done'`. Render `MobileGuide` above all chrome (z-60) whenever `isPhone && guideOpen && phoneNav === 'canvas'`; it renders a full-screen backdrop so no chrome or sheet can be used behind it. Desktop and `BoardsScreen` never show it. `onDone` writes storage and sets `guideOpen` false.
- Mobile check additions: fresh context (clear storage) at 390×844 shows step 1; Next -> step 2 -> Next -> step 3; Start closes; reload hides; fresh context Skip hides and persists; desktop 1024x800 never shows; buttons >= 44px; text contrast checked. Save screenshots.

**Steps:**

- [x] **Step 1 (red):** Add guide checks to `mobile-ui-check.mjs` and run `--only guide`. Expected: fail.
- [x] **Step 2:** Build `MobileGuide.tsx` with dialog semantics, backdrop, focus handling, storage read/write, and the three steps. Wire it in App only for phone canvas.
- [x] **Step 3 (green):** Run `tsc` (exit 0) and the full `node scripts/mobile-ui-check.mjs --base <preview-host>` in light and dark (exit 0). Save `proof/mobile-ui/phase4-web-guide.png`.
- [x] **Step 4 (review):** Run `review` on the web changes: check S1-S14 coverage, no duplicate handlers, no leftover fixed-position overlap at 343px. The review found four gaps (343px corner tools, desktop fit reservation, guide focus trap, no-op frame history); all four are fixed and covered by the green checks above.
- [ ] **Step 4b (commit):** Commit: `feat(ink): add phone first-run guide`.

### Task 14: Android - first-run guide and Android review pass

**Skills:** `android-mobile-frontend-design`, `accessibility`, `android-testing`, `android-emulator-automation`, `review`, `test-driven-development`.

**Files:**
- Create: `ink-native/app/src/main/java/com/example/inkstudio/data/GuidePrefs.kt`
- Create: `ink-native/app/src/main/java/com/example/inkstudio/ui/components/MobileGuide.kt`
- Modify: `ink-native/app/src/main/java/com/example/inkstudio/MainActivity.kt`
- Create test: `ink-native/app/src/test/java/com/example/inkstudio/GuidePrefsTest.kt`

**Interfaces:**
- `object GuidePrefs`: `fun isDone(context: Context): Boolean`, `fun markDone(context: Context)`. Use `context.getSharedPreferences("ink-prefs", Context.MODE_PRIVATE)` with boolean key `mobile_guide_v1`. Keep all reads/writes local and synchronous-safe (or use `apply()`).
- `MobileGuide(onDone: () -> Unit)` composable in `ui/components/MobileGuide.kt`: internal `step` 0..2, uses `Dialog` or full overlay with scrim, card with `testTag("guide_card")`, step title/body, "Step n of 3", Skip (`guide_skip`) and Next/Start (`guide_next`) buttons at least 48dp, all 48dp. Exact three steps/copy from spec D8. Dismiss/back/skip calls `onDone` and marks done in MainActivity. Non-phone/expanded pane never shows it.
- MainActivity state: `showGuide` from `rememberSaveable`; initialize after state load with `!GuidePrefs.isDone(hostContext) && state.destination == CANVAS && !isExpanded`. Show at most once; after `onDone`, call `GuidePrefs.markDone(hostContext)` and set false. If user opens board/app in expanded pane, do not mark done; show later on phone canvas. Guide sits above canvas chrome; while visible it blocks canvas interaction.
- Keep the existing board backup/restore routine for emulator testing. Clearing app data for a guide test is allowed only after backing up the board file; restore it after.

**Steps:**

- [x] **Step 1 (red):** Add Robolectric `GuidePrefsTest`: `isDone` false on fresh prefs, `markDone` makes it true, a second call/context read returns true. Run targeted test; expected fail to compile/run until the object exists.
- [x] **Step 2:** Implement `GuidePrefs`, `MobileGuide`, and MainActivity wiring with 48dp controls, Back/Skip behavior, and show-once logic. Keep tests green.
- [x] **Step 3 (green):** Run full Android checks (tests/lint/assemble). On emulator with fresh prefs: guide shows step 1; Next through step 3; Start closes; relaunch does not show; clear prefs again and Skip closes and persists; rotate/expanded does not show; buttons measured >= 48dp. Save `proof/mobile-ui/phase4-android-guide.png`. Restore board data.
- [x] **Step 4 (review):** Run `review` on Android changes: check all S1-S14 items, no layout overlap at 393×852, tags/labels present.
- [ ] **Step 4b (commit):** Commit: `feat(android): add phone first-run guide`.

---

## Phase 5: Release gate

No new feature code. This phase fixes only failures found. Run after Tasks 1-14, both repos clean of unrelated edits.

### Web gate

- [x] Run `node node_modules/typescript/bin/tsc --noEmit`; expect exit 0.
- [x] Run `node scripts/mobile-ui-check.mjs --base <preview-host>` at 390×844 and 343×844, light and dark; expect exit 0. Ran against the running Vite dev server at `http://127.0.0.1:3000` because the preview host rejects direct node script requests with 401/403 from the VM; all 9 scenarios passed in both themes, including the 343×844 checks.
- [ ] Run `npm run check` while the dev server is running; expect exit 0. If the repo check fails on unrelated baseline issues, record the exact failure and do not hide it. Raw run first failed because Chromium could not load `libglib-2.0.so.0`; added the same repo sysroot fallback as `mobile-ui-check.mjs` to `visual-check.mjs` and reran. The rerun passed typecheck and fidelity (`592 items · 592 source-true`), then did not finish the first catalogue viewport pass (`CATALOGUE · LIGHT · 320px`) within 6.5 minutes under software WebGL (Chromium GPU process at ~167% CPU); the full 592-block × 8-pass gate was stopped and is not claimed as passed. **Still open (2026-12-20):** Alfredo asked to drop the slow web gate for now and run the Android emulator check first. The background run was stopped; no final web gate result is claimed.
- [x] Confirm reduced motion: set `prefers-reduced-motion: reduce` in Playwright; wheel/sheet transitions are instant or minimal; guide focus works.
- [x] Confirm keyboard-only path works for rename, quick menu, selection More, sheet scrim, and guide.
- [x] Check screenshots for every task in `proof/mobile-ui/` in both themes. Check the title is readable for a long device name and the chip shows the full word.

### Android gate

- [x] Run `./gradlew testDebugUnitTest lintDebug assembleDebug --no-daemon` with the environment above; expect BUILD SUCCESSFUL, 0 test failures/errors, lint 0 errors.
- [x] On AVD `apk`, back up the test board. Install the debug APK. Run real-tap checks for S1-S14 with `uiautomator dump` bounds and `testTag`s. Verify all primary targets are at least 48dp.
- [x] Run gesture checks with one finger: pan, double-tap fit, long-press empty, long-press selection, corner/rotate handle from 20dp outside, rotate slider and ±15°, undo one drag step. Check the screen does not scroll or open a sheet while dragging.
- [x] Check dark and light screenshots for overlap at 393×852: bottom bar, selection row, toast, wheels, tag row, sheet. Checked on `emulator-5554` on 2026-12-20, including the light-theme selection+toast state; see "Android emulator check 2026-12-20" below.
- [x] Restore the original board file, stop the emulator, and confirm `adb devices` shows no device.

#### Android emulator check 2026-12-20

- **Device and display:** `emulator-5554` (AVD `apk`, Android 15/API 35, 1080×2400, density 420). Headless emulator started with `emulator -avd apk -no-window -no-audio -no-snapshot -no-boot-anim -gpu swiftshader_indirect` (with repo sysroot `LD_LIBRARY_PATH`), booted in 36 s, PID 22160 in `/tmp/avd.pid`. `device_health.py --serial emulator-5554 --json` exit 0. Set phone size with `adb -s emulator-5554 shell wm size 1032x2236` = 393×852 dp (2.625 px/dp). Reset to the previous `wm size 1032x2400` after the check.
- **Build and launch:** `cd ink-native && JAVA_HOME=/tmp/jdk21 ANDROID_HOME=/tmp/android-sdk PATH=/tmp/jdk21/bin:/tmp/android-sdk/platform-tools:$PATH ./gradlew testDebugUnitTest lintDebug assembleDebug --no-daemon` -> `BUILD SUCCESSFUL in 2m 54s` (exit 0; test/lint/assemble tasks UP-TO-DATE), APK `app-debug.apk` SHA-256 `575b89709947cd50e49417c6…`. Installed and launched with `app_launcher.py --serial emulator-5554 --install <apk> --json` and `--launch com.aistudio.inkstudio.mlabkx --activity com.example.inkstudio.MainActivity --wait-secs 15 --json` (both `ok: true`).
- **Semantic controls:** taps used `navigator.py --serial emulator-5554 --find-text '<label>' --tap --json` (labels: `Open tools`, `Select`, `More studio actions`, `Focus mode`, `Exit Focus mode`, `Switch to light mode`, `Switch to dark mode`, `Layers`, `Weekly report Copy`, `sheet_close`, `Duplicate selection`, `toast_undo`). Reads used `screen_mapper.py --serial emulator-5554` and `adb -s emulator-5554 shell uiautomator dump` + `adb pull`. Screenshots used `adb -s emulator-5554 exec-out screencap -p`. Back was `adb -s emulator-5554 shell input keyevent KEYCODE_BACK`.
- **Compact corner wheels (dark and light):** `proof/mobile-ui/android-check-01-launch.png` + `.xml` (dark), `android-check-05-launch-light.png` + `.xml` (light). Add `[32,1858][237,1984]` = 205×126 px = 78×48 dp; Tools `[781,1858][1000,1984]` = 219×126 px = 83×48 dp; bottom bar `[60,2013][973,2139]` = 126 px = 48 dp tall; tag row y 313–440. No intersections. Tapping Tools opens the right wheel (`right_wheel_orb_select/pen/eyedropper`, screenshots `android-check-02-tools-wheel-dark.png` and `android-check-06-tools-wheel-light.png`); compact corners and bottom bar are hidden while open. Tapping the Select orb collapses the wheel and restores corners and bottom bar.
- **Focus mode (dark and light):** `android-check-04-focus-dark.png` + `.xml`, `android-check-07-focus-light.png` + `.xml`. Dump contains only `vector_canvas` and `focus_exit_button` `[698,32][1000,158]` = 302×126 px = 115×48 dp (text "Exit Focus"); top/site header, tags, asset tab, bottom bar, selection bar, wheels and toast are all gone. Tapping Exit Focus (`Exit Focus mode`) restores all chrome. `KEYCODE_BACK` exits Focus first, restores chrome, and leaves `MainActivity` as `topResumedActivity` (`android-check-13-back-from-focus-dark.png`; `/tmp/focus-before-back.xml`, `/tmp/after-back.xml`).
- **Light-theme selection + toast overlap:** `android-check-09-selection-light.png` + `.xml`, `android-check-10-undo-toast-light.png` + `.xml`. Selected "Weekly report Copy" from Layers (`android-check-08-layers-sheet.png` + `.xml`), then closed the Inspector sheet. Selection bar `[257,1847][776,1973]` = 519×126 px = 198×48 dp; each action 126×126 px = 48 dp. Gaps: 20 px to Add, 5 px to Tools, 40 px to bottom bar; toast `[249,1668][784,1816]` (204×56 dp) is 31 px above the selection bar and 42 px above the corners; Undo target `toast_undo` `[642,1679][773,1805]` = 131×126 px = 50×48 dp; rotate HUD moves to `[148,1500][885,1648]`, 20 px above the toast. No pairwise intersection among bottom bar, selection bar, toast, compact corners, rotate HUD, tag row, asset tab. `toast_undo` tap undid the duplicate (toast became "Undid change", `android-check-11-after-undo-light.png` + `.xml`).
- **Dark selection + toast overlap:** `android-check-12-undo-toast-dark.png` + `.xml`; identical bounds to light, no intersections.
- **Sheet overlap (light):** `android-check-08-layers-sheet.png` + `.xml`: scrim `[0,0][1032,1118]`, sheet `[0,1118][1032,2236]`; bottom bar, selection bar, toast, corners and tag row are absent from the dump while the sheet is open; Layers rows/tabs fit within the sheet.
- **Comparison with web and mockups:** chrome layout and one-finger controls match the web proof screenshots (`phase2-web-wheels.png`, `phase2-web-wheels-light.png`, `phase2-web-focus.png`, `phase2-web-focus-light.png`, `phase2-web-selection-light.png`, `phase2-web-undo-toast*.png`) and the mockup layout in `mockups/mobile-one-finger-ui.html` / `mockup.js`. Difference seen: board fixture content is not pixel-identical to the web fixture — the "Weekly report" card stays near-black in light mode on Android and the title renders larger. Android compact tool words use normal ink; the S15 LUT thermal treatment (mockup scene 06) was not checked in this run.
- **Cleanup:** backed up board/prefs in `proof/mobile-ui/android-emulator-backup/`; after tests ran `am force-stop com.aistudio.inkstudio.mlabkx`, restored `files/boards/index.json`, `files/boards/b533e5b50abdf4b8e.json`, `files/project.json`, and `shared_prefs/ink-prefs.xml` through `run-as ... sh -c 'cat > <path>'`, and SHA-256 matched backup for all four (index `23e1d718874c…`, board `31476c262fb4…`, project `4df47a181720…`, ink-prefs `19f8fd8a6b70…`). Killed only PID 22160; `adb devices -l` shows no device.
- **S15 follow-up (2026-12-20, later run):** Android S15 LUT thermal was missing and is now implemented and verified for compact Add/Tools, thumb-bar labels and quick-action labels, dark and light; see the S15 addendum above for files, tests, pixel counts and screenshots.
- **Not checked:** physical-device haptics and TalkBack; the web `npm run check` gate (left open above); S15 LUT thermal on Android was checked only in the later follow-up above (emulator, not a physical device).

### Acceptance and Review Focus

- [x] S1-S14 each have a passing check in Phase 1-4 and a screenshot or test record; no item is verified only by "looks right".
- [x] No duplicate frame/device/layer systems were added: Frame tab reuses `ARTBOARD_PRESETS`, `ARTBOARD_GROUPS`, `DeviceFrames`, `deviceFrameOptions`, and `FrameChip`; Layers keeps the existing Scene Stack and `moveLayerBy`/`LayerTree` paths.
- [x] Every new prop/function named in "Interfaces" matches the final code and every caller. No interface is left unused.
- [x] Every Review Focus item has an automated check or an explicit emulator/visual check: targets, contrast, overlay stacking, undo toasts, sheet defaults, guide persistence, gesture cleanup.
- [x] No open questions remain for the executor. Any deviation found during implementation is fixed in the same task and this plan is updated before the next task starts.
- [x] Final handoff lists what was checked, what failed (if anything), and what was not checked (for example physical-device haptics or TalkBack behavior).
