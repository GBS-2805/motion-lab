# Mobile One-Finger Editor UI Design

Date: 2026-12-19
Status: Proposed. No code is written from this spec yet.
Plan: `docs/superpowers/plans/2026-12-19-mobile-one-finger-ui-plan.md`

## 1. Goal

Make the phone editor comfortable to use with one thumb and one finger on web and Android. Keep the existing studio look. Remove small targets, hidden actions, and two-finger-only controls.

The work covers the 14 suggestions from the 2026-12-19 review, plus the thermal tool treatment in S15 (shown in mockup scene 06). It does not add new editor features outside those suggestions.

## 2. Non-goals

- Do not change the desktop layout, except where a shared component needs a new prop.
- Do not change drawing math, file formats, or board JSON schema.
- Do not require pinch, two-finger rotate, or long-press-only paths for core actions.
- Do not add a new backend, cloud sync, analytics, or dependency.
- Do not repaint the studio style. Use the existing tokens and wheel palettes.

## 3. Current state (checked in source on 2026-12-19)

| Area | Web | Android |
| --- | --- | --- |
| Frame presets | `StudioSheet.tsx` Layers tab has `ArtboardPresetGrid` and Scene Stack rows with 40px up/down, eye, lock buttons. | `WebPanelsB.kt` `WebLayersTab` has the preset grid, `Device Frame` chips, finish chips, and Scene Stack rows with 40dp controls. |
| Frame entry | Phone title in `TopBar.tsx` is a plain truncated span. Tag chip calls `onOpenArtboardOptions`, which opens `ArtboardPanel` (`#ab-device` select, finish, size, radius, delete). | `BoardPhoneHeader` title and `ArtboardTagRow` chips open the artboards sheet (`showArtboardsSheet`). |
| Bottom controls | Phone has undo/redo at the bottom edge and a separate 18px-icon zoom pill. Phone selection bubble already has Edit, Duplicate, Delete, and optional Group/Ungroup. | `EditorBottomControls` has 18dp zoom icons and 40dp undo/redo. `EditorLayersChip` is 40dp at bottom right. |
| Corner tools | `GooeyToolWheel.tsx` always shows the corner radial wheels with 44px orb buttons. | `CornerThermalWheelsOverlay` in `GooeyToolWheel.kt` always shows both corner wheels. |
| Undo toast | `announce()` sets a small live-region pill. It has no action. Artboard updates do not push undo history. | `StudioViewModel.announce` sets a top chip for 2400 ms. It has no Undo action. VM edits already push snapshots. |
| Targets and type | Tag chips are about 24px tall. Layers arrows are 40px. Phone header icons are 36px. | Tag chips are about 24dp tall. Header icon buttons are 36dp. Layer arrows, eye, and lock are 40dp. Title is 14.5sp. |
| Sheets | `StudioSheet.tsx` opens at 38vh and has a drag handle and snap heights 30/60/92. No explicit scrim was found. | `WebStudioPhoneSheet` fills the screen (`phase2_sheet`). `SheetMetrics` uses 38% default and 30/60/92 snaps. |
| Haptics | No vibration/haptic calls found. | No haptic calls found. |
| Tests | No web unit test runner. `scripts/visual-check.mjs` checks block previews. `npm run check` = typecheck + visual. | Robolectric/JUnit tests exist, including `DeviceArtboardSizeTest`, `SheetMetricsTest`, `LayerTreeTest`, `CanvasGestureMachineTest`. |

Already done before this plan: web Layers tab has frame presets and layer arrows; Android Layers tab has frame presets, device frame chips, finish chips, and layer arrows; both have a phone selection action path of some kind; Android VM undo covers node and artboard edits. The plan extends these paths. It does not build duplicate layer or frame systems.

## 4. Requirements from the 14 suggestions

Use these IDs in the plan and in review.

| ID | Suggestion | Acceptance |
| --- | --- | --- |
| S1 | Direct Frame picker from chip/title with 44dp targets | A tap on the canvas artboard tag chip opens the Frame tab at once. A tap on the phone title opens the same Frame tab with the board name field focused. The current frame, "No frame", recent frames, and all frames are visible without scrolling through layers. All picker rows/chips are at least 44px on web and 48dp on Android. |
| S2 | Split Layers into Frame and Layers tabs; No frame and recent frames at top | Frame and Layers are separate tabs in the existing sheet stack. Frame tab holds board presets, No frame, up to 4 recent frames, all frames grouped by type, and finish controls (Android; web keeps frame options reachable from the same tab). Layers tab holds a Frame shortcut row and the Scene Stack only. |
| S3 | Bottom one-thumb bar | Phone canvas shows a bottom bar with Undo, Redo, Fit, Layers, and Frame. Each target is at least 44px/48dp. The bar hides behind sheets and Focus mode. Zoom out/in remain reachable from the phone More menu. |
| S4 | Collapse corner tool wheels; hide while dragging/drawing; hide UI | On phone, each corner shows one compact button (Add, Tools) at 44px/48dp. A tap opens that wheel. The wheel collapses after a pick, outside tap, drag start, or draw start. Focus mode hides all chrome except a 44px/48dp Exit button. |
| S5 | Undo toast after changes | Toast shows a short message and an Undo button after destructive, structural, frame, preset, rename, and layer changes. Toast has a live region, stays at least 5 s when Undo is offered, and the button is at least 44px/48dp. Frame changes must be undoable on web. |
| S6 | Selection action row | With a selection on phone, a row above the bottom bar shows Edit, Duplicate, Delete, More. More holds Group, Ungroup, Arrange in Layers, and Frame options. Hidden behind sheets and Focus mode. |
| S7 | Empty-canvas one-finger gestures | Drag on empty canvas pans. Double-tap on empty canvas fits the board. Long-press on empty canvas opens Add text, Shapes, Frame, Fit. Long-press on a selected object opens Duplicate, Delete, Edit, Arrange. No gesture requires two fingers. Pinch may remain as an extra. |
| S8 | Layer up/down buttons | Keep the existing up/down arrows. Make them at least 44px/48dp with readable names ("Move {layer} up/down"). Disable the arrow at the top/bottom edge. Keep reorder in undo history. |
| S9 | Bigger handles, haptics, rotate slider/button | Drag handles draw at least 12px/12dp and hit an invisible area of at least 44px/48dp. A one-finger rotate slider plus -15°/+15° buttons appears for one selected object. Light haptic/vibration fires on long-press and on 15° snap changes, not on every move. |
| S10 | Rename in place | Tap the phone title to edit the name in the field at the top of the Frame panel (focused and selected on open). Save/Cancel are 44px/48dp. Empty names are rejected. Max length is 60 characters. Rename is undoable and updates the tag text. |
| S11 | Full title + chip typography | Phone title is 15px/15sp medium weight and uses up to 56vw, with ellipsis only when needed. Tag chip label is 11px/11sp and shows the full first word. No fixed 6-character cut. Preset/device/finish chip labels are at least 11px/11sp. |
| S12 | Lift dim labels contrast | Body labels and small chrome text meet at least 4.5:1 against their own background in dark and light themes. Large text and control boundaries meet at least 3:1. Use theme tokens, not new hard-coded grays. Measure with the check script/tests. |
| S13 | Sheet behavior | Phone sheets open at 50% height with snaps 30/50/92. Tap outside closes the sheet. Each tab remembers its scroll position. Opening Layers scrolls the selected row into view if present. Android keeps the expanded side pane unchanged. |
| S14 | First-run guide | On first phone visit/install, show a 3-step card: Frame, one-thumb bar, gestures. Next, Skip, and Start/Close are at least 44px/48dp. Skip marks the guide done. Show once. Desk/large pane does not show it. |
| S15 | LUT touch thermal on interface tools | Interface tool words (Add, Tools, thumb-bar labels, quick-action labels) use the Bencho Heat-Word field + Neon LUT touch reveal. At rest, words show as a flat grey field. Inside a soft reveal disc around the finger, field brightness reads the 256-entry Neon LUT (pink rim → red → gold → cyan → blue → navy core), with centre cooling that opens the strokes. Outside the disc stays grey. Release cools the word to grey. No gradient fills on button backgrounds and no corner goo. Icons keep normal ink; sheets, Save, Undo and the selection row keep lavender. Resting grey labels meet at least 4.5:1 contrast; reduced motion shows the reveal without a melt or breathing loop. |

## 5. Design decisions

### D1. Targets and type

- Web minimum target: 44×44 CSS px. Android minimum: 48×48 dp (meets the 44dp request and the Android accessibility baseline).
- A visual element may be smaller than its target. Use padding or an invisible hit layer. Do not shrink the target to match the visual.
- Selection handles: visible diameter 12px/12dp, hit diameter at least 44px/48dp.
- Chip text: 11px/11sp. Phone title: 15px/15sp at medium weight. Use ellipsis only after the name exceeds the allowed width.
- Color: reuse `--color-ink`, `--color-ink-2`, `--color-ink-muted` on web and the sheet/chrome palettes on Android. If a dim label fails contrast, switch it to the next stronger token or adjust a dedicated token and record the measured ratio in the task check.

### D2. Frame tab and recent frames

- Add `'frame'` / `SheetTab.FRAME` to the existing sheet stacks. Do not add a separate modal system.
- Tapping the tag chip selects that artboard when needed and opens the Frame tab. Tapping the phone title opens the same Frame tab and focuses the board name field.
- Frame tab order: board name field header (focused only when opened from the title), then board presets grid, then No frame, then Recent frames (session, up to 4, newest first, duplicates removed), then all device frames grouped by type, then finish/options. Web keeps finish/size/radius/delete in the existing `ArtboardPanel`, opened from a "Board options" row in Frame tab. Android moves the existing finish chips into Frame tab.
- Picking a frame or saving a rename closes the Frame sheet so the canvas change and Undo toast are visible.
- Recent frames are session-only in this plan. They do not change the board file schema.
- Layers tab drops its frame/preset/device/finish sections. It starts with a "Frame: {name}" row that opens Frame tab, then the Scene Stack.
- Android keeps the existing Artboards sheet reachable from a new "Artboards" row in the phone More menu. Web keeps all existing artboard controls.

### D3. Bottom bar and selection row

- Bar slots: Undo, Redo, Fit, Layers, Frame. Use icons plus small labels. Fit calls the existing fit handler.
- Zoom out and zoom in move to the phone More menu. No zoom control is removed from the product.
- Phone selection row: Edit, Duplicate, Delete, More. Reuse the existing action handlers. Group/Ungroup moves into More so the row has at most four equal targets.
- Stack from bottom up: safe area, bottom bar, selection row, Undo toast. No element may cover another at 343px width.
- Desktop selection row and desktop thumb pocket stay as they are unless a shared handler changes.

### D4. Corner wheels and Focus mode

- Collapsed state is the phone default. The compact buttons sit in the same corners and say "Add" and "Tools".
- Opening one wheel shows only that wheel. Pick, outside tap, drag start, draw tool activation, sheet open, or Focus mode collapses it.
- Focus mode hides header, tags, asset tab, bottom bar, selection row, wheels, and toast. A floating Exit button is the only chrome. Escape (web) and Back (Android) exit Focus mode first.
- Use a short opacity/scale transition (120-180 ms) only. Skip it under reduced motion.

### D5. One-finger canvas

- Empty-canvas single-pointer drag becomes pan on phone/touch. Desktop mouse marquee stays if it has no conflict; when a modifier is needed, keep it documented in code.
- Double-tap empty canvas fits the board. Double-tap on a text/selected object keeps the current edit behavior.
- Long-press threshold: 450 ms, cancel when the pointer moves more than 8px or lifts. Empty-canvas menu: Add text, Shapes, Frame, Fit. Selected-object menu: Duplicate, Delete, Edit, Arrange.
- Long-press opens a small anchored menu with 44px/48dp rows. It does not replace direct buttons.
- Rotate HUD appears for one selected object when the Select tool is active and no sheet is open. It has a -180..+180° slider plus -15°/+15° buttons. Slider drag updates live; release commits one undo step. Buttons commit one undo step per tap.
- Haptics: use platform haptic APIs or `navigator.vibrate` when present. Fire once on long-press detection and when snapping crosses a 15° step. Do not vibrate continuously.

### D6. Rename

- The Frame tab starts with an editable board name field. Opening the tab from the phone title focuses and selects that field. Opening from the tag chip, bottom bar, or Layers keeps the field unfocused.
- Trim the name. Reject empty or unchanged names. Clamp to 60 characters. Enter/IME Done saves. Escape/Back cancels. Save/Cancel are 44px/48dp. Save closes the sheet so the Undo toast is visible.
- Rename pushes one undo snapshot. The toast offers Undo. Tag text follows the name.
- Web desktop board menu gets a "Rename board..." row that opens the same Frame field focused.

### D7. Sheets

- Phone sheet defaults: 50%. Snap points: 30%, 50%, 92%.
- Web: add a phone-only scrim button behind the sheet. Tap closes. Keep the existing drag handle.
- Android: wrap the phone sheet in a bottom-anchored surface at `sheetHeightPercent` with a scrim and a drag handle. Expanded pane keeps its current side-pane presentation.
- Scroll memory: save the scroll offset per tab on leave, restore on return. When Layers opens and a selected row exists, scroll that row into view after layout.
- Sheet open hides the bottom bar, selection row, and toast.

### D8. First-run guide

- Three steps in one card. Copy:
  1. "Change the frame" - "Tap the title or Frame chip to pick a device frame."
  2. "One-thumb bar" - "Undo, Redo, Fit, Layers and Frame sit at the bottom."
  3. "Move the board" - "Drag empty canvas to pan. Double-tap to fit."
- Buttons: Skip and Next; last step uses Start. Last step marks the guide done. Skip also marks it done.
- Web key: `localStorage['ink-mobile-guide-v1'] = 'done'`. Android: `SharedPreferences` file `ink-prefs`, key `mobile_guide_v1` = true.
- Show only on phone/canvas. Never show on desktop or when the expanded pane is active.

### D9. Persistence and compatibility

- No board file format change. Recent frames and guide state do not go into boards.
- Existing test tags (`layer_preset_*`, `device_frame_*`, `device_finish_*`, `layer_up_*`, `layer_down_*`, `layer_eye_*`, `layer_lock_*`) move with their controls to Frame/Layers so existing checks keep meaning.
- Web board/tool state and Android `StudioUiState` snapshots keep their current fields. New fields have defaults.

### D10. LUT touch thermal on interface tools (S15)

- Source effect: use the Bencho Heat-Word field + LUT algorithm from `src/ink/bencho/blocks/heat-word/HeatWord.tsx`, not the wheel radial ramp. Build a blurred word field, apply the centre cooling multiply around the finger, and map field brightness through the same 256-entry Neon LUT (pink rim → red → gold → cyan → blue → navy core). At rest use the same grey (`150,150,154`) and alpha threshold as the block.
- Apply it to tool **word labels only**: compact Add and Tools words, thumb-bar labels, and quick-action labels. Do not fill button or row backgrounds with a thermal gradient. Icons keep normal ink. Sheet tabs, Save, Cancel, Undo, and the selection row keep the lavender accent.
- Touch state: track pointer down/move/up inside each tool target; place the reveal disc at the finger. Outside the disc the word stays grey; inside it blends to the LUT by power. When the finger lifts or leaves, power goes to zero and the word cools back to grey. The disc is clipped only by the label canvas; it never draws a corner blob over the canvas.
- Motion: pointer movement updates the field live. Enter and leave may ease for 120-180ms; with reduced motion (web `prefers-reduced-motion`, Android animator scale 0) show the reveal immediately with no melt or breathing loop.
- Contrast: resting grey labels must meet at least 4.5:1 on their dark button/row surface; the touched core uses the LUT with a visible pink rim. Include these labels in the S12 checks.
- Desktop and the expanded pane keep the full wheels as they are. Expanded phone wheels keep their existing shader when opened. The mockup reference renderer is in `mockups/mockup.js` (`paintLutWords`); scene 06 is the review source.

## 6. Risks and assumptions

- Existing symbol and file names in this spec were checked in source. New names (for example `MobileThumbBar`, `WebFrameTab`, `MobileGuide`, `GuidePrefs`, `scripts/mobile-ui-check.mjs`) are proposed contracts. The implementer must create them with these names or update every reference in one change.
- The web app has no unit-test runner. Web behavior is verified with `tsc` plus a focused Playwright script that runs against the Vite dev preview host.
- Android UI behavior is verified with Robolectric unit tests where logic is pure or ViewModel-based, plus real emulator taps and bounds checks. Emulator boot and board backup/restore follow the existing project setup.
- Changing sheet defaults affects `SheetMetricsTest` and web snap behavior. Update those checks in the same task.
- Moving frame controls out of Layers must not remove artboard switching or artboard sheet access. Each Frame task includes a regression check for that path.
