# Dilapidated Lighthouse: finite development checklist

**Purpose.** Deliver a smaller, older-Safari-friendly Lighthouse, not a renamed copy of Abandoned Lighthouse. Preserve the modern app at `/LightHouse/`, Abandoned Lighthouse at `/LightHouse/legacy/`, and the HTML-renderer experiment at `/LightHouse/html-experiment/`.

**Completion rule.** A checkbox requires committed code, appropriate automated tests, deployment verification, and explicitly recorded limitations. Passing modern-browser automation **does not prove** iPad 2 or older Safari support. At the end of all feasible List 1 work, prepare List 2, report the completed work and the physical hardware tests, and turn off the hourly task pending review.

## List 1 status, December 7, 2026

- [x] **1. Integrate existing changes.** [#81](https://github.com/udeudeude/LightHouse/pull/81) and [#83](https://github.com/udeudeude/LightHouse/pull/83) merged after checks; superseded [#82](https://github.com/udeudeude/LightHouse/pull/82) closed after its interaction fixes were incorporated into #83.
- [x] **2. Reliable live deployment.** GitHub Pages build now packages both pages, tests the playable board in Chromium and WebKit, and probes public URLs after deployment. Earlier successful live deployment is [run 47944253280](https://github.com/udeudeude/LightHouse/actions/runs/47944253280); subsequent runs must keep passing.
- [ ] **3. Exact physical model.** Original physical dimensions ported from `lib/domain/pyramid_geometry.dart` (bases 14.2875/19.84375/25.4 mm, flat lengths 25.4/34.925/44.45 mm, wall bands 3.175 mm). Wedge, block, and rounded-tip rendering exists; physical screen calibration and additional geometry comparisons are pending.
- [ ] **4. Interaction parity.** Selection, double-tap add/resize, drag, basic rotations, nesting, stacking flags, snapping and collision pushing, cancellation rollback, touch pan, and desktop Shift-drag exist. Persistent 15/30/45/90-degree rotation snapping at completed mouse and two-finger gestures and optional combined two-finger move+rotate now have undo and data-fidelity tests. Modern simultaneous two-finger move-plus-rotate and atomic Undo have been merged via [#91](https://github.com/udeudeude/LightHouse/pull/91), after successful checks. Directional-tip and encirclement gestures, collision fidelity, and hardware gesture reliability checks remain outstanding.
- [ ] **5. Board management and compatibility.** Autosave, named boards, Undo/Redo, New, JSON import/export, metadata preservation and oversize-document rejection exist. Previous autosave restoration was implemented in #87 and integrated onto main in the recovery/toys integration. File-based JSON import now uses an older-Safari-compatible FileReader with a one-megabyte limit, atomic rollback on failure, visible error messages and Undo, with deterministic tests. Physical older-iPad file-picker behavior, migration edge cases and robust malformed-document recovery still need work.
- [ ] **6. Underlays and interface.** All 22 modern underlays are represented after [#86](https://github.com/udeudeude/LightHouse/pull/86) merged with passing checks. Game-specific snap points and drawings exist, but interface refinement, responsive menu navigation, and pixel-level visual comparison remain necessary.
- [ ] **7. Toys and Zendo.** Light Lottery, Turn Timer, Red Sweep and Entropy Delete merged in [#89](https://github.com/udeudeude/LightHouse/pull/89). Dice Bubble merged in [#92](https://github.com/udeudeude/LightHouse/pull/92), with twelve die categories, one to three dice, draggable palette and saved preferences; its display is two-dimensional, not modern three-dimensional physics. Zendo Stones is being ported as a separate ES5 script with native board-file `tableData.zendo` snapshots, white/black/green stones, drag, double-tap and explicit deletion, Undo, and normalized coordinates. Additional toys and physical device verification remain outstanding.
- [ ] **8. Remaining modern features.** Instructions, settings, Remote sessions, display effects and remaining full-app behavior not yet ported.
- [ ] **9. Older-device performance.** Grid drawing is viewport-bounded. Measurements on genuine older Safari and older iPads still pending; modern WebKit is not an adequate substitute.
- [ ] **10. Verification and documentation.** Automated JavaScript data/geometry/timer tests and Chromium/WebKit board interactions run during publishing; browser smoke now includes the new toy controls, native FileReader import, damaged-file preservation, and, on the current development branch, Dice Bubble loading, rolling and storage isolation. A separate Node test exercises 12 dice, persistence, limits, dragging, invalid preferences and timer cleanup. Deployment probes are enabled. The physical acceptance protocol is recorded in [ACCEPTANCE.md](ACCEPTANCE.md), but target-hardware verification remains pending.

## Immediate work sequence

1. Validate and merge the parity milestone, and retire superseded #82 after verifying its behavior.
2. Enforce site publication tests for `dilapidated/index.html` and `board.html`.
3. All 22 named modern underlays were ported in #84 through #86. Continue calibrating physical position snapping, visual fidelity, and board-specific interactions on actual screen dimensions. No game underlay is considered hardware-verified.
4. Validate and merge the core-timed-toys milestone, then integrate and verify Zendo Stones, followed by remaining controls, Remote and gestures from the modern Flutter source. Old-Safari FileReader import has already been implemented and regression-tested.
5. Profile browser behavior, then prepare an older-iPad test matrix and next-phase backlog.

## Current session, December 7 (22:18 Eastern)

- Merged [#91](https://github.com/udeudeude/LightHouse/pull/91) after successful automated integration and browser checks; combined touch transformations are now on main.
- Implemented old-Safari-compatible Dice Bubble with its own asset and independent persistent state. Added deterministic tests, dual-browser interaction checks, and publication validation; **still awaiting integration checks on the new pull request**.
- Do not mark tasks 7 or 10 complete from this implementation alone. Older Safari and physical iPad behavior remain untested.

## Hardware acceptance, when requested

On the actual older iPad(s), load both diagnostic and playable URLs on Wi-Fi; capture operating-system and browser version, startup success or error, screen dimensions and calibration check. Add and manipulate all three pyramid sizes; change orientation, stack and nest, switch underlays, save and reload, export and reimport a board. Check that modern and Abandoned Lighthouse remain unaffected, and record responsiveness and unexpected reloads. Do not infer hardware success from GitHub Actions.

## Zendo Stones workstream, December 7

- [ ] Integration branch introduces a standalone old-Safari-compatible Zendo overlay with three colored marking stones, pointer and touch movement with cancellation rollback, normalized coordinates, stable IDs and modern `tableData.zendo` snapshots. It ties changes to the board's autosave and Undo history, and preserves visibility in `activeToys`. JavaScript event tests and dual-browser smoke tests are wired into the CI and publishing workflows. Merge only after checks pass and public deployment is verified.
- [ ] The follow-up rule-picker branch ports all 122 source rule cards with original ordering and source difficulty metadata; classic/Zendo 2.0 eligibility, difficulty filters, random selection, reveal/hide, and modern `tableData` fields. Pending checks and merge. Actual iPad touch acceptance and snapshot migration edge cases still require testing.

## Zendo integration, December 8

- [x] Merge #94 precise piece-selection geometry into main after all browser checks passed.
- [ ] Integrate Zendo Stones and 122 Zendo rule cards together with modern #94 footprint selection. Previous branches #93 and #95 required integration because they diverged from main. Fix the confirmed browser failure: the Zendo palette sat underneath the toolbar. The integrated branch places the palette at the bottom-right, with an unobstructed-controls browser assertion. Await fresh checks and live publishing before marking these complete.
- [ ] Physical acceptance on genuine older iPads remains outstanding; modern WebKit and Chromium are not substitutes.

## Physical calibration workstream, December 8

- [ ] Introduce a 50 mm ruler and 25.4 mm Large pyramid square alongside a fine 2–8 logical-pixel/mm slider and numeric entry. Store manual calibration in its own per-device key so imported or reopened legacy board settings cannot overwrite the measured physical scale. Test persistence, reference width, and reload on both browser engines. Implemented in the calibration branch; mark merged only once integration and publish checks pass.
- [ ] Measure against a real ruler and actual Icehouse pyramids on target iPads in portrait and landscape. Code-level 50 mm equality alone does not establish actual display calibration.

## Encirclement gesture, December 8

- [ ] Add empty-surface one-finger closed-loop recognition with the same minimum winding, path length, closure and radius criteria used by modern Lighthouse. On a completed loop, toggle the encircled upright shape between full and outline, with a single-step Undo. Reject open swipes, cap stroke samples to 128 for older Safari, and do not interfere with dragging pieces. Code and deterministic regression checks are on the gesture branch; actual physical touch acceptance and publishing remain pending.
