# Dilapidated Lighthouse: finite development checklist

**Purpose.** Deliver a smaller, older-Safari-friendly Lighthouse, not a renamed copy of Abandoned Lighthouse. Preserve the modern app at `/LightHouse/`, Abandoned Lighthouse at `/LightHouse/legacy/`, and the HTML-renderer experiment at `/LightHouse/html-experiment/`.

**Completion rule.** A checkbox requires committed code, appropriate automated tests, deployment verification, and explicitly recorded limitations. Passing modern-browser automation **does not prove** iPad 2 or older Safari support. At the end of all feasible List 1 work, prepare List 2, report the completed work and the physical hardware tests, and turn off the hourly task pending review.

## List 1 status, December 8, 2026

- [x] **1. Integrate existing changes.** [#81](https://github.com/udeudeude/LightHouse/pull/81) and [#83](https://github.com/udeudeude/LightHouse/pull/83) merged after checks; superseded [#82](https://github.com/udeudeude/LightHouse/pull/82) closed after its interaction fixes were incorporated into #83.
- [x] **2. Reliable live deployment.** GitHub Pages build now packages both pages, tests the playable board in Chromium and WebKit, and probes public URLs after deployment. Earlier successful live deployment is [run 47944253280](https://github.com/udeudeude/LightHouse/actions/runs/47944253280); subsequent runs must keep passing.
- [ ] **3. Exact physical model.** Original physical dimensions ported from `lib/domain/pyramid_geometry.dart` (bases 14.2875/19.84375/25.4 mm, flat lengths 25.4/34.925/44.45 mm, wall bands 3.175 mm). Wedge, block, and rounded-tip rendering exists. A 50 mm ruler, fine calibration slider and device-scoped scale persistence were merged in [#97](https://github.com/udeudeude/LightHouse/pull/97) after browser checks. Physical measurement on actual displays and further geometry comparisons remain pending.
- [ ] **4. Interaction parity.** Selection, double-tap add/resize, drag, basic rotations, nesting, stacking flags, snapping and collision pushing, cancellation rollback, touch pan, and desktop Shift-drag exist. Persistent 15/30/45/90-degree rotation snapping at completed mouse and two-finger gestures and optional combined two-finger move+rotate now have undo and data-fidelity tests. Modern simultaneous two-finger move-plus-rotate and atomic Undo have been merged via [#91](https://github.com/udeudeude/LightHouse/pull/91), after successful checks. One-finger encirclement [#98](https://github.com/udeudeude/LightHouse/pull/98) and directional tipping [#99](https://github.com/udeudeude/LightHouse/pull/99) were merged after passing automated checks. Mixed-size pushing and natural wall-only nesting merged via [#100](https://github.com/udeudeude/LightHouse/pull/100) after integration and platform checks passed; physical gesture reliability and edge-case contacts remain outstanding.
- [ ] **5. Board management and compatibility.** Autosave, named boards, Undo/Redo, New, JSON import/export, metadata preservation and oversize-document rejection exist. Previous autosave restoration was implemented in #87 and integrated onto main in the recovery/toys integration. File-based JSON import now uses an older-Safari-compatible FileReader with a one-megabyte limit, atomic rollback on failure, visible error messages and Undo, with deterministic tests. Recovery now detects unreadable startup autosaves without silently overwriting them, offers previous-autosave restoration or an archival escape hatch, and reports storage write failures on the board. Failure-injection tests are part of the autosave-recovery pull request; physical older-iPad file-picker behavior and additional migration cases still need work.
- [ ] **6. Underlays and interface.** All 22 modern underlays are represented after [#86](https://github.com/udeudeude/LightHouse/pull/86) merged with passing checks. Game-specific snap points and drawings exist, but interface refinement, responsive menu navigation, and pixel-level visual comparison remain necessary.
- [ ] **7. Toys and Zendo.** Light Lottery, Turn Timer, Red Sweep and Entropy Delete merged in [#89](https://github.com/udeudeude/LightHouse/pull/89). Dice Bubble merged in [#92](https://github.com/udeudeude/LightHouse/pull/92), with twelve die categories, one to three dice, draggable palette and saved preferences; its display is two-dimensional, not modern three-dimensional physics. Zendo Stones (white/black/green markers, drag, Undo and board-file persistence) and the complete 122-card secret-rule library with difficulty filtering merged in [#96](https://github.com/udeudeude/LightHouse/pull/96) after integration tests and staged Chromium/WebKit publishing passed. Additional toys, Zendo edge cases, visual fidelity and physical device verification remain outstanding.
- [ ] **8. Remaining modern features.** Instructions, settings, Remote sessions, display effects and remaining full-app behavior not yet ported.
- [ ] **9. Older-device performance.** Grid drawing is viewport-bounded. Measurements on genuine older Safari and older iPads still pending; modern WebKit is not an adequate substitute.
- [ ] **10. Verification and documentation.** Automated JavaScript data/geometry/timer tests and Chromium/WebKit board interactions run during publishing; browser smoke now includes Dice Bubble loading, rolling and storage isolation, Zendo markers and rules, native FileReader import, damaged-file preservation, and physical calibration checks. A separate Node test exercises 12 dice, persistence, limits, dragging, invalid preferences and timer cleanup. Deployment probes are enabled. The physical acceptance protocol is recorded in [ACCEPTANCE.md](ACCEPTANCE.md), but target-hardware verification remains pending.

## Named-board directory integrity, December 8

- [x] Merged [#108](https://github.com/udeudeude/LightHouse/pull/108) at `f87bd05`: saving, opening or deleting named boards no longer silently replaces a corrupt catalogue with an empty one. A read-only raw copy control and an explicitly confirmed archive-and-reset path preserve damaged bytes. Existing archived damage cannot be overwritten by a different damaged directory; a failed reset can be retried safely with the same archived bytes. Individual broken named-board snapshots are rejected without changing the playable board.
- [x] Verification: deterministic tests cover malformed JSON, invalid entries, read-only copying, archive quota failures, partial archive/reset failures, repeat corruption and individual broken boards. [CI](https://github.com/udeudeude/LightHouse/actions/runs/48059716585), [staged publishing and Chromium/WebKit interactions](https://github.com/udeudeude/LightHouse/actions/runs/48059716132), [Android](https://github.com/udeudeude/LightHouse/actions/runs/48059716187) and [iOS](https://github.com/udeudeude/LightHouse/actions/runs/48059716346) completed successfully. Both modern Lighthouse and Abandoned Lighthouse were unchanged.
- [ ] Verify the main-branch public deployment containing #108 and complete real older-Safari device acceptance. The archive remains only in device-local storage until copied elsewhere. Do not infer compatibility from modern WebKit tests.

## Immediate work sequence

1. Validate and merge the parity milestone, and retire superseded #82 after verifying its behavior.
2. Enforce site publication tests for `dilapidated/index.html` and `board.html`.
3. All 22 named modern underlays were ported in #84 through #86. Continue calibrating physical position snapping, visual fidelity, and board-specific interactions on actual screen dimensions. No game underlay is considered hardware-verified.
4. Validate and merge the core-timed-toys milestone, then integrate and verify Zendo Stones, followed by remaining controls, Remote and gestures from the modern Flutter source. Old-Safari FileReader import has already been implemented and regression-tested.
5. Profile browser behavior, then prepare an older-iPad test matrix and next-phase backlog.

## Recent integration, December 8

- [x] [#94](https://github.com/udeudeude/LightHouse/pull/94): precise rotated-polygon selection, merged after passing browser checks.
- [x] [#96](https://github.com/udeudeude/LightHouse/pull/96): Zendo Stones and 122 secret-rule cards, merged after staged Chromium/WebKit browser checks passed. The formerly overlapping toolbar was repaired. Superseded #93 and #95 were closed.
- [x] [#97](https://github.com/udeudeude/LightHouse/pull/97): device-scoped physical calibration and ruler, merged after browser checks passed.
- [x] [#98](https://github.com/udeudeude/LightHouse/pull/98): one-finger encirclement, merged after final browser and integration checks; older-iPad acceptance still pending. Hardware acceptance and final full parity remain outstanding.

## Hardware acceptance, when requested

On the actual older iPad(s), load both diagnostic and playable URLs on Wi-Fi; capture operating-system and browser version, startup success or error, screen dimensions and calibration check. Add and manipulate all three pyramid sizes; change orientation, stack and nest, switch underlays, save and reload, export and reimport a board. Check that modern and Abandoned Lighthouse remain unaffected, and record responsiveness and unexpected reloads. Do not infer hardware success from GitHub Actions.

## Zendo Stones workstream, December 7

- [x] Merged #96 includes a standalone old-Safari-compatible Zendo overlay with three colored marking stones, pointer and touch movement with cancellation rollback, normalized coordinates, stable IDs and modern `tableData.zendo` snapshots. It ties changes to the board's autosave and Undo history, and preserves visibility in `activeToys`. JavaScript event tests and dual-browser smoke tests are wired into the CI and publishing workflows. Staged tests and browser publishing passed; current main's public deployment must also be checked.
- [x] Merged #96 rule picker ports all 122 source rule cards with original ordering and source difficulty metadata; classic/Zendo 2.0 eligibility, difficulty filters, random selection, reveal/hide, and modern `tableData` fields. Passed staged browser checks and merged; actual iPad touch acceptance and snapshot migration edge cases still require testing.

## Zendo integration, December 8

- [x] Merge #94 precise piece-selection geometry into main after all browser checks passed.
- [x] Integrated Zendo Stones and 122 Zendo rule cards together with modern #94 footprint selection in #96. Previous branches #93 and #95 required integration because they diverged from main. Fix the confirmed browser failure: the Zendo palette sat underneath the toolbar. The integrated branch places the palette at the bottom-right, with an unobstructed-controls browser assertion. Integration and staged Chromium/WebKit checks passed. The main-site publishing check is separately tracked.
- [ ] Physical acceptance on genuine older iPads remains outstanding; modern WebKit and Chromium are not substitutes.

## Physical calibration workstream, December 8

- [x] Merged in #97 after staged browser checks: introduce a 50 mm ruler and 25.4 mm Large pyramid square alongside a fine 2–8 logical-pixel/mm slider and numeric entry. Store manual calibration in its own per-device key so imported or reopened legacy board settings cannot overwrite the measured physical scale. Test persistence, reference width, and reload on both browser engines. Code is on main; actual physical ruler calibration is still required.
- [ ] Measure against a real ruler and actual Icehouse pyramids on target iPads in portrait and landscape. Code-level 50 mm equality alone does not establish actual display calibration.

## Encirclement gesture, December 8

- [x] Added one-finger closed-loop illumination via [#98](https://github.com/udeudeude/LightHouse/pull/98), after successful browser and integration checks, with rejection of open swipes, 128-sample cap and single-step Undo. Physical touch acceptance on old Safari remains pending.

## Directional tipping workstream, December 8

- [x] Merge [#98](https://github.com/udeudeude/LightHouse/pull/98), the encirclement illumination gesture, after all checks passed. Live deployment still follows the main-branch publication workflow.
- [x] Implement and integrate directional tip/stand swipes in a deliberate one-finger gesture mode via [#99](https://github.com/udeudeude/LightHouse/pull/99), after the final CI, Android, iOS and staged web checks passed. Exact-footprint exit, wedge face selection, group detachment and atomic Undo are covered by deterministic and browser regression tests; physical target-iPad acceptance remains outstanding.
- [ ] Evaluate whether the explicit mode should give way to modern single-finger line gestures while preserving intuitive one-finger piece movement on older touchscreens. Do not claim native gesture parity yet.

## Mixed-size contact and natural nests, December 8

- [x] [#100](https://github.com/udeudeude/LightHouse/pull/100) merged after CI, Android, iOS and staging web checks all passed. Different-size upright wall-only pyramids form natural nests; other combinations push. Collision and Undo tests passed. Target-device tests still required.
- [x] Continuous pushing during a drag is implemented and covered by deterministic intermediate-motion tests in #100. Physical old-iPad verification is not complete. The pushing toggle remains separate from automatic nesting.
- [ ] Check interactions for multiple simultaneous contacts, edge grazing, flat-piece groups and mobile Safari over a ten-minute play session. Browser simulation does not establish hardware parity.

## Durable autosave recovery and storage errors, December 8

- [x] [#101](https://github.com/udeudeude/LightHouse/pull/101) merged after successful CI, staged browser tests, Android and iOS builds. On startup, an unreadable local autosave is preserved without an automatic overwrite; a blocking recovery panel offers restoration of the preceding board, copying the damaged data, or archiving the damaged bytes before beginning a blank board. Archival failure does not destroy the original. Existing namespaced storage keys and modern/legacy editions are unchanged.
- [x] Primary autosave write errors now produce a persistent visible warning; failures to write the *optional* previous-autosave backup do not prevent saving the current board and are separately disclosed. Node failure-injection coverage checks corrupted JSON, unusable backup, failed archiving, primary storage quota, backup quota, and read denial. CI and staged Chromium/WebKit checks passed in [run 48018810971](https://github.com/udeudeude/LightHouse/actions/runs/48018810971); the subsequent public main-branch publication is tracked separately.
- [ ] Confirm recovery controls on genuine older Safari, including text selection from the copy prompt, localStorage quota behavior, and automatic restoration after a browser crash. No hardware compatibility claim without this evidence.

## Modern structure import integrity, December 8

- [x] Merged [#102](https://github.com/udeudeude/LightHouse/pull/102) after CI, Android, iOS and staged web checks. Import validation rejects duplicate or invalid element identifiers, malformed structures, repeated or missing structure members, unknown structure kinds and overlapping membership, rather than silently losing or reassigning pieces. A valid two-member structure must round-trip and Undo atomically. Deterministic data-integrity tests passed; physical older-Safari acceptance remains pending.
- [ ] Continue testing older board versions and rare malformed metadata, including genuine exported files. This safeguard intentionally rejects ambiguous documents rather than guessing how to repair them.

## Narrow-screen toolbar and menu, December 8

- [x] Merged in [#103](https://github.com/udeudeude/LightHouse/pull/103) after automated checks. The standalone board's fixed single-line toolbar previously clipped Undo/Redo at phone-width viewports. A compact flex layout now preserves accessible menu, Undo and Redo controls at 320 CSS pixels, clips only the long descriptive title, and bounds the scrollable settings panel beneath the toolbar. A Chromium/WebKit browser regression checks nonoverlapping touch targets, panel containment and expanded-menu accessibility state. Full staged publishing and genuine older-Safari hardware acceptance remain pending.

## Viewport visibility and diagnostic counters, December 8

- [x] Merged in [#104](https://github.com/udeudeude/LightHouse/pull/104) after automated checks. Conservative bounding-radius culling for shapes outside the playable canvas, without deleting or changing their saved data. Flat rotated wedges use the full diagonal, not only the base width; Node regression tests check an offscreen wedge is skipped while a partly visible one is drawn. CI and live deployment remain to be verified.
- [x] Merged in [#104](https://github.com/udeudeude/LightHouse/pull/104). A user-triggered, on-board diagnostics report shows browser version, screen size, device ratio, calibration, counts of visible and skipped pieces and per-paint timings. It is not uploaded and uses bounded counters rather than retaining frame histories. Actual old-iPad paint timings and ten-minute stability are unmeasured.

## Gesture boundaries and memory cap, December 8

- [x] Merged in [#105](https://github.com/udeudeude/LightHouse/pull/105) after successful CI, Android, iOS and staged web checks. This prevents the second finger from losing the original snapshot of an ongoing one-finger drag, including combined translation and rotation. Gesture cancellation and browser focus loss restore the pre-gesture board, preventing phantom commits. A deterministic test exercises one-to-two-finger Undo and cancellation.
- [x] Merged in [#105](https://github.com/udeudeude/LightHouse/pull/105). All drag, pan and rotation histories now pass through one bounded 50-step Undo recorder; the previous touch/mouse paths could append indefinitely during prolonged play. A 60-drag regression asserts the 51st Undo cannot reach evicted history. CI and staged browser checks passed before merging; target-iPad acceptance remains pending.


## Keyboard interactions and group integrity, December 8

- [x] Merged in [#106](https://github.com/udeudeude/LightHouse/pull/106) after [CI](https://github.com/udeudeude/LightHouse/actions/runs/48048841299), [staged Chromium/WebKit publishing](https://github.com/udeudeude/LightHouse/actions/runs/48048841425), [Android](https://github.com/udeudeude/LightHouse/actions/runs/48048841531), and [iOS](https://github.com/udeudeude/LightHouse/actions/runs/48048841461) checks passed. A built-in, closeable help dialog explaining touch gestures, calibration, data safety, and keyboard shortcuts. Implement Escape to cancel a live pointer gesture or dismiss a panel; question mark/F1 for help; Control/Command-Z and redo; millimeter-exact arrow nudges (Shift for 5 mm); 15-degree or configured rotation nudges; and Delete. Never capture shortcuts in text-entry controls or while the damaged-autosave recovery dialog is blocking.
- [x] Merged in [#106](https://github.com/udeudeude/LightHouse/pull/106), with Node tests and staged browser interactions passing. Preserve one-step Undo and group movement for keyboard nudges. Fix manual detachment, button deletion and double-tap deletion so two-member nests/stacks do not retain orphaned group identifiers. Manual regrouping must detach members from their previous groups before reassignment. Add deterministic Node smoke regression tests. Staged browser integration passed; public deployment after #106 and actual physical older-iPad acceptance remain pending.
- [ ] Compare keyboard navigation with modern Lighthouse, test genuine attached keyboards and Safari key events, and still pursue Remote multiplayer as a separate, unimplemented major feature. Keyboard assistance is an incremental improvement, not a substitute for touch or Remote parity.

**Evidence discipline:** #105, #106 and #108 are merged. The main deployment containing #106 passed on [December 8, run 48058954426](https://github.com/udeudeude/LightHouse/actions/runs/48058954426) at commit `a1c54fe`; GitHub Pages probes retrieved the playable Dilapidated board and separate toy assets. The later #108 public publication still needs checking. Genuine older-iPad tests of physical calibration, gestures, import, recovery and ten-minute longevity remain unperformed. Remote and other substantial feasible parity work remain open; do not start List 2 or pause hourly work yet.

- [x] **Public publication after #106.** The main-branch GitHub Pages job deployed commit `a1c54fe` successfully and its HTTP probes passed for the Dilapidated entry page, playable board, Dice Bubble and Zendo assets. Modern/legacy packaging also passed.
- [x] **Public publication after #108.** Subsequent main-branch [#109 deployment](https://github.com/udeudeude/LightHouse/actions/runs/48068116653) and [#110 deployment](https://github.com/udeudeude/LightHouse/actions/runs/48080224219) passed site packaging, playable-board and asset probes. Actual physical Safari data-recovery acceptance remains untested.

## Complex contact and nesting workstream, December 8

- [x] **Merged #110, publicly deployed:** Correct false-positive natural nesting: a differently sized outline-only pair must not pass through one another when either existing group contains a duplicate pyramid size, a solid element, a flat element or a non-pyramid. Nest eligibility now examines the full candidate structures.
- [x] **Automated checks passed on #110; physical acceptance pending:** Push already-grouped pyramids as rigid units, resolving overlaps against every member of the source and target structure rather than just the first encountered member. Bound iterative collision relaxation to protect older browsers from unbounded work. Deterministic regression tests cover duplicate-size incompatibility, invalid mixed-solid structures, valid three-size natural nests, chain propagation, and one-step Undo. [#110](https://github.com/udeudeude/LightHouse/pull/110) merged at `0ce7927` after [CI](https://github.com/udeudeude/LightHouse/actions/runs/48069316523), [staged browser checks](https://github.com/udeudeude/LightHouse/actions/runs/48069316588), and Android/iOS builds passed. The separate [main-branch publication and playable-board probes](https://github.com/udeudeude/LightHouse/actions/runs/48080224219) passed.
- [ ] On a genuine older iPad, first export the board, then create a Medium + Large wall-only nest and drag another Medium against it with pushing on. Both members of the old nest should move together, not merge with the new Medium or overlap it. Repeat with a Small to form a valid three-size nest, with one solid member to force pushing, and with a row of three solid pieces for chain propagation. Check Undo and Redo and compare visible contact against modern Lighthouse.

## Older Safari diagnostics and toy-group integrity, December 8

- [ ] **#111 automated JavaScript and staged browser checks passed; integration pending.** Board diagnostics now retain a bounded 120-paint sample and show recent 95th-percentile paint latency, cumulative paints over 33 and 100 milliseconds, optional JavaScript heap information, and total uncaught runtime error/rejection count with only the eight most recent messages. No board contents, pairing codes or stack traces are collected. An automated test simulates 130 slow paints, 12 script errors and one rejected promise.
- [ ] **#111 Entropy Delete tests passed in [CI run 48080935911](https://github.com/udeudeude/LightHouse/actions/runs/48080935911); integration pending.** When a timed deletion removes a member of a two-piece nest or stack, any orphan group identifier is cleared. One-step Undo restores both the deleted element and its original structure. A deterministic regression test exercises deletion and Undo.
- [ ] **#111 public deployment and physical acceptance pending.** #110 passed [main-site deployment](https://github.com/udeudeude/LightHouse/actions/runs/48080224219); #111 passed [staged Chromium/WebKit publishing](https://github.com/udeudeude/LightHouse/actions/runs/48080935806) and Android build, but its iOS run was cancelled and a retry has been requested. Actual old Safari performance, heap-report availability, exception capture and ten-minute stability must be recorded using [ACCEPTANCE.md](ACCEPTANCE.md).

## Background Safari toy lifecycle, December 8

- [ ] **Implemented on the background-toy pull-request branch, integration and publishing pending.** When Safari hides the tab or places it in the back-forward cache, suspend all toy intervals; on resuming, shift the Light Lottery, Turn Timer, Red Sweep, Entropy Delete and deletion-animation deadlines by elapsed hidden time. This prevents unexpected background Entropy Delete removals and unnecessary canvas/DOM work. A deterministic regression simulates a 65-second hidden interval, duplicate visibility/pagehide events, timer resumption, eventual deletion and a 120-second back-forward-cache suspension.
- [x] Dedicated JavaScript toy and gesture tests passed in [#112 CI run 48092968293](https://github.com/udeudeude/LightHouse/actions/runs/48092968293) (dilapidated-board job); full staging, platform builds and public deployment remain pending. On real older iPads, test Home-button/backgrounding, Safari tab switching and browser back navigation during active toys. Simulator/WebKit automation cannot establish actual memory or battery behavior.


## Remote interoperability foundation, December 8

- [ ] **Remote remains unimplemented in the Dilapidated user interface.** The standalone ES5-compatible `remote-wire.js` derives the same 256-bit key and relay room as modern Lighthouse from a six-character code using 100,000 PBKDF2-SHA256 iterations, and translates Web Crypto AES-GCM packets into the modern `nonce + authentication tag + ciphertext` layout. Unsupported browsers are explicitly rejected, with no insecure fallback.
- [ ] **Encrypted network transport added, integration still pending.** The new `remote-relay.js` implements MQTT 3.1.1 over the modern secure WebSocket broker, encrypted packet-only publishing, QoS1 subscription/acknowledgment, keepalive and bounded packet parsing. Independent tests `scripts/test_dilapidated_remote_wire.cjs` and `scripts/test_dilapidated_remote_relay.cjs` check both directions against Node cryptography and simulate MQTT packet exchange, tampering, incorrect codes and disconnect cleanup. Both run in CI. Pending latest-head check results, broker-side verification and physical older-Safari acceptance.
- [ ] **Still missing:** user-facing pairing and status, peer presence, automatic reconnect, board state/seed/proposal synchronization, controller rendering, toys/runtime messages, direct connections, multiple Controllers, and actual multi-device verification. The transport has not been connected to the playable board. Do not describe Dilapidated Remote as operational.
