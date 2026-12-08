# Dilapidated Lighthouse: physical older-device acceptance

**Status: NOT TESTED on target older iPads.** Browser automation in current Chromium and WebKit does not establish compatibility with Safari 9, 12 or 15. Record the actual device model, iOS version, Safari version, orientation and date for each run; do not interpret missing evidence as a pass.

## Smoke tests

1. Open `https://udeudeude.github.io/LightHouse/dilapidated/` and note Canvas, Web Storage and JavaScript support. Then open `https://udeudeude.github.io/LightHouse/dilapidated/board.html`. Ensure each loads, remains responsive, and produces no blank screen or abrupt reload.
2. Adjust the 50 mm white ruler line against a physical ruler using the fine calibration slider, then place a real Large upright pyramid on its 25.4 mm white footprint. Reload and reopen a different saved board to confirm the measured calibration persists. Check all three sizes in portrait and landscape; write down manually chosen pixels per millimeter.
3. Trace a complete one-finger circle around an upright pyramid, starting and ending on empty board space; it should toggle full/outline illumination, and Undo must restore the original state. A straight open swipe should not toggle anything. Then add three pyramids and one each of Wedge and Block. Drag, tap, double-tap, rotate, and change light. Choose **One-finger: tip / stand**; swipe from inside an upright piece across its edge and check its sideways resting position. Swipe the flat piece across its short base edge to stand it. Try all four directions and both wedge resting faces; Undo after each. Switch back to **One-finger: move** before testing normal dragging. For natural nesting, move a wall-only Small upright pyramid over a wall-only Large; both should align without manual nesting, and Undo should separate them. With pushing enabled, move a solid Small into a solid Large, then into a wall-only Large: the Large should visibly move during the drag rather than overlap. Wedges and flat pieces must also push instead of nesting. Undo and Redo both moves. Finally detach, enable snapping, and verify no gestures are lost to browser scrolling.
4. Change underlays, especially Infinite Hex, Martian Chess, The Wheel, Sandships, Martian Backgammon, and World War 5. Confirm legible drawings and piece snapping. Compare the same board in modern Lighthouse, without assuming the old version is visually identical.
5. Name and save a board; refresh; open it; Undo/Redo; create a new board and restore previous autosave. Export JSON, reopen it with the file picker if available, or use the paste-JSON fallback. Confirm the original board stays intact after intentionally importing malformed JSON.
   To test storage recovery safely, first export the board. In Safari developer tools or on a disposable test profile, replace only the `dilapidated-lighthouse-v1` localStorage value with malformed JSON and refresh. Confirm the recovery panel appears and the bad value remains untouched. Restore the previous autosave; separately try copying the damaged data and archiving it before starting empty. Simulate denied storage writes if developer tools permit, and confirm the visible unsaved-changes warning. Do **not** corrupt a user's only saved board to run this test.
6. Enable Zendo Stones. Add white, black and green stones; drag and double-tap to remove; Undo movement and deletion; refresh; export and reimport the board. Inspect relative positions in portrait and landscape. Repeat with a modern Lighthouse board that already contains Zendo stones. Open rule cards, select one from each difficulty and compare modern Lighthouse's matching rules. Switch to Zendo 2.0 and verify that size/pip-dependent rules are excluded. Hide a secret rule, refresh and verify its saved state.
7. Open Dice Bubble and test standard, D20, Fate and Treehouse dice. Add up to three dice, roll, remove one, move the floating palette with a finger, close and reopen it, and reload the page to confirm preferences persist without changing pyramid positions. Run Light Lottery on several pieces; check that the winner highlights and nothing is deleted. Run the adjustable Turn Timer, Red Sweep, and Entropy Delete; wait at least 35 seconds and confirm exactly one piece is removed with an undoable action. Stop each toy and confirm the device is no longer animating.
8. Open **Board performance diagnostics** in the menu on a populated board. Copy the report with **Copy diagnostics** and record the device model, screen orientation, number of pieces, visible/offscreen counts, slowest and mean paint times. Pan a crowded board so most pieces are offscreen, check those pieces are not lost on saving or exporting, and recheck timings. Keep a populated board open for ten minutes in each orientation. Watch for stalls, overheating, unexpected reloads or data loss. Repeat with 50 footprints if ordinary play succeeds.
9. Open the existing modern/ and Abandoned Lighthouse URLs after using Dilapidated. Confirm separate board saves and no change in behavior.

## Per-device record

- Device model / iOS / Safari: **not measured**
- Date, screen orientation and pixels per millimeter: **not measured**
- Diagnostics and startup: **not tested**
- Physical dimensions and gestures: **not tested**
- Underlays and toys: **not tested**
- Save, recovery, export and import: **not tested**
- Ten-minute stability: **not tested**
- Failures, screen recordings, screenshots: **none yet collected**

Do not mark List 1's physical compatibility complete until this test matrix is run on genuine target hardware.
