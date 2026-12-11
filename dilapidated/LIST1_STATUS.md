# Dilapidated Lighthouse: canonical List 1 status

**Reviewed:** December 11, 2026, against the live GitHub repository rather than earlier handoffs. Software, deployed code and physical hardware results are separate. The feature and appearance evidence register is [PARITY.md](PARITY.md). Modern Lighthouse and Abandoned Lighthouse remain unchanged.

**Current main:** [#199 merged at `89a851fc`](https://github.com/udeudeude/LightHouse/commit/89a851fc6dc97ec657add8460019159c014da66a) after all exact-head JavaScript/Flutter, Chromium/WebKit, Android and iOS checks passed; production [Pages run 48877216391](https://github.com/udeudeude/LightHouse/actions/runs/48877216391) passed public board, asset and exact revision probes. #198's earlier navigable menu was also merged and its [Pages publication 48868357594](https://github.com/udeudeude/LightHouse/actions/runs/48868357594) succeeded. The preceding [#197 Remote frame integrity merge `48ffa8fa`](https://github.com/udeudeude/LightHouse/commit/48ffa8faf79f288d8f537ae8f543d3f0e9a2454c) has [successful production publishing verification](https://github.com/udeudeude/LightHouse/actions/runs/48866918249).

**Visible parity now merged:** [#198 navigable menu](https://github.com/udeudeude/LightHouse/pull/198) and [#199 Display parity](https://github.com/udeudeude/LightHouse/pull/199), including real Canvas sharp-tip geometry, portable preferences, Undo/Redo and truthful Safari guidance. Chromium/WebKit browser tests and production revision probes passed. M01/M08 still need independent qualitative visual judgment and hardware H01.

**Current material candidates:** [#200 modern Dice Bubble Remote interoperability](https://github.com/udeudeude/LightHouse/pull/200) and [#201 searchable saved-board browser](https://github.com/udeudeude/LightHouse/pull/201). These branches need exact-head green checks, merge and publishing; neither has been counted closed.

**Material-gap register:** [PARITY.md](PARITY.md) still has 10 material software gaps (M01–M10) pending full acceptance evidence and three separate physical hardware gates (H01–H03). #198/#199 software is published, while #200/#201 remain proposed.

| List 1 | Software status, evidence and remaining condition |
| --- | --- |
| 1. Integrate #81/#82 | **Resolved.** [#81](https://github.com/udeudeude/LightHouse/pull/81) merged at `3137f40`. [#82](https://github.com/udeudeude/LightHouse/pull/82) was closed unmerged; its milestone was superseded by merged [#83](https://github.com/udeudeude/LightHouse/pull/83) at `1250d69`. Do not claim #82 itself merged. |
| 2. Playable deployed board | **Verified through #195 main `3fc7a416`.** [Publishing run 48835665700](https://github.com/udeudeude/LightHouse/actions/runs/48835665700) passed HTML compatibility, main build, browser checks, deployment and cache-bypassed public board, assets and exact revision probe. Recheck each subsequent published revision. |
| 3. Pyramid physical geometry, illumination, orientation, calibration | **Partial.** Software parity and [#185 calibration transfer](https://github.com/udeudeude/LightHouse/pull/185) exist. Physical ruler, real illuminated pieces, old iPad viewport and orientation comparisons remain **untested**. |
| 4. Interactions: move, rotate, tip, size, structures, snapping, pushing, cancellation | **Partial.** Deterministic gestures, Zendo cancellation [#189](https://github.com/udeudeude/LightHouse/pull/189), merged Side Guns touch ownership [#190](https://github.com/udeudeude/LightHouse/pull/190) and collision regressions exist. Merged [#191](https://github.com/udeudeude/LightHouse/pull/191) implements transactional Dice Bubble drag rollback on interruption. Merged [#195](https://github.com/udeudeude/LightHouse/pull/195) adds stable touch identifier ownership and third-finger/finger-replacement cancellation, with successful exact-head deterministic and Chromium/WebKit checks. Genuine physical two-finger behavior, accuracy and latency on historical Safari remain unverified. |
| 5. New, Undo/Redo, autosave, recovery, named boards, import/export | **Software present, acceptance incomplete.** Named boards came through #81. Recovery, coherent Undo and schema-import tests exist. Merged [#193](https://github.com/udeudeude/LightHouse/pull/193) adds cross-tab autosave collision detection, missed-storage-event defense, previous-board backup preservation, and deliberate loading to reconcile, with exact-head checks passing. **Merged [#194](https://github.com/udeudeude/LightHouse/pull/194)** guards named-board Save/Delete/Archive from interleaved Safari tab edits, with exact-head checks passed. Main publication, physical multi-tab tests, quota errors, browser termination, and corrupt/imported round trips remain required. Both cross-tab guards use non-atomic read-before-write checks, not a cross-process lock. Detection is non-atomic across truly simultaneous writes. |
| 6. Underlays, lighting, menus, responsive layout | **Partial.** Many underlays and rendering controls exist. Do not certify visual/interaction parity without modern-vs-lightweight screenshots, checked hit targets and actual device rotation tests. |
| 7. Light Lottery, Dice Bubble, Turn Timer, Red Sweep, Zendo and other toys | **Substantial software coverage, not closed.** Dedicated Zendo, dice and board regressions exist. Merged [#191](https://github.com/udeudeude/LightHouse/pull/191) adds transactional Dice Bubble cancellation with deterministic and actual Chromium/WebKit regression coverage. Test live timing/animation, pause/resume, actual display brightness and battery/memory impact. |
| 8. Settings, instructions, Remote and modern features | **Partial.** Paired Relay, privacy, bounded messaging, calibration and Ripples improved through [#188](https://github.com/udeudeude/LightHouse/pull/188). Advanced role changes, direct transport, cross-version field parity and physical peer interoperability remain outstanding. |
| 9. Older Safari diagnostics, memory/performance | **Tools implemented, hardware gate open.** [#181](https://github.com/udeudeude/LightHouse/pull/181) added diagnostics. Cryptography timeouts/backpressure, suspended timers and bounded loops are software-tested. #196 and #197 have merged their Safari Remote FileReader recovery and frame-integrity tests. A real older-Safari **ten-minute soak**, recovery, memory and battery observations are not recorded. |
| 10. Automated tests, deployed verification, documentation | **Ongoing.** Node/Flutter, historical HTML, Chromium/WebKit, Android and iOS checks run on PR heads. Main Pages publishing checks are separate. Neither headless WebKit nor successful mobile builds certify an old iPad. See [ACCEPTANCE.md](ACCEPTANCE.md) for repeatable physical procedures. |

## Current next actions

1. #197, #198 and #199 published successfully, latest #199 exact public revision `89a851fc` in Pages run 48877216391.
2. Complete #200 Dice Bubble Remote cross-edition display and #201 searchable saved-board library tests, merge them only after exact-head checks and verify each new public revision.
3. Continue closing the 10 specifically identified parity gaps on main, prioritizing substantive display, underlay and toy deficiencies. Don't substitute additional defensive fixes for user-visible completion.
4. Perform [physical acceptance](ACCEPTANCE.md) on actual iPad 2 (iOS 9.3.5) and iPad mini 2 (iOS 12) only after the software is ready. Report individual evidence rather than calling simulator results hardware acceptance.
5. Create List 2 and disable hourly work **only after independently actionable software gaps have been resolved with verification evidence**. Hardware-only checks remain assigned to physical acceptance.

## Display software-parity implementation (unmerged)

Branch `feature/dilapidated-display-parity` implements M08's actual sharp/rounded triangular Canvas apex toggle, stores modern-compatible `tableData.sharpTriangleTips` in exported boards, and exposes truthful Safari brightness, orientation and full-screen guidance. Deterministic rendering/Undo tests and Chromium/WebKit Display-menu tests are added. M08 remains OPEN until the change is tested, merged, published, and visually reviewed; H01 requires real-device observation.

## Modern Dice Bubble Remote interoperability (unmerged)

Branch `feature/dilapidated-modern-dice-remote` addresses the concrete M06 failure where the older Table Display cannot show modern Controller Dice Bubble rolls. It accepts modern `wireDie` snapshots with both optional bubbles, renders each visible result read-only, and adds bounded validation and browser/Node tests. Existing lightweight-to-lightweight dice projection remains unchanged. Full toy animation parity and physical old-iPad observation remain open; no parity gap is closed by this unmerged branch.

Status conventions: **resolved** means merged and evidenced; **previously verified** is not proof of the latest deployment; **partial** is neither complete nor certified; **pending hardware** cannot be checked off by simulation.


## Saved-board file workflow candidate (PR #201, not yet shipped)

A searchable local saved-board list now offers direct Open, Save Over, Rename, Duplicate and Delete without typing the board name every time. It retains a prompt fallback for older flows and existing save-collision protection. Test coverage is added for name escaping, filtering, deletion preservation and the Chromium/WebKit list interaction. This improves the M04 user experience but **M04 is not closed**: publication, quota and comprehensive recovery/import/export acceptance remain outstanding. No modern or Abandoned Lighthouse files changed.

## Underlay snapping parity (#202, proposed)

A source comparison found that modern Lighthouse snaps translated pieces to the nearest underlay target without a 10 mm threshold, clamps pieces dragged beyond finite grids to the nearest edge location, and offsets flat Wheel pieces so their centroid aligns to the target. Branch `feature/dilapidated-underlay-snap-parity` implements and tests those behaviors. This is not merged, deployed or verified on physical older iPads. M05 remains open for visual rendering acceptance.
