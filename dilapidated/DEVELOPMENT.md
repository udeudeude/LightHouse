# Dilapidated Lighthouse: finite development checklist

**Purpose.** Deliver a smaller, older-Safari-friendly Lighthouse, not a renamed copy of Abandoned Lighthouse. Preserve the modern app at `/LightHouse/`, Abandoned Lighthouse at `/LightHouse/legacy/`, and the HTML-renderer experiment at `/LightHouse/html-experiment/`.

**Completion rule.** A checkbox requires committed code, appropriate automated tests, deployment verification, and explicitly recorded limitations. Passing modern-browser automation **does not prove** iPad 2 or older Safari support. At the end of all feasible List 1 work, prepare List 2, report the completed work and the physical hardware tests, and turn off the hourly task pending review.

## List 1 status, December 7, 2026

- [x] **1. Integrate existing changes.** [#81](https://github.com/udeudeude/LightHouse/pull/81) merged; conflicting [#82](https://github.com/udeudeude/LightHouse/pull/82) closed after its fixes were integrated and tested in merged [#83](https://github.com/udeudeude/LightHouse/pull/83).
- [x] **2. Reliable live deployment.** [#80](https://github.com/udeudeude/LightHouse/pull/80) staged `board.html`; [successful main-branch Pages run](https://github.com/udeudeude/LightHouse/actions/runs/47944253280) passed both staged-file validation and the **public HTTP `curl` check** for `/LightHouse/dilapidated/` and `/LightHouse/dilapidated/board.html` after deployment. This confirms the published playable page responded, **not** compatibility with old iPad Safari. Later changes require the same published checks.
- [ ] **3. Exact physical model.** Source baseline: `lib/domain/pyramid_geometry.dart`, with widths 14.2875/19.84375/25.4 millimeters, flat lengths 25.4/34.925/44.45, wall bands 3.175. Base dimensions exist in Dilapidated. This milestone adds wedge and block footprints, but further geometry, illumination and automatic/manual screen calibration comparisons are needed.
- [ ] **4. Interaction parity.** Basic add/select/drag, tap/double-tap, tip toggle, rotations, snap and collision pushing, group nesting and undo exist. This milestone adds Shift-drag rotation, cancellation rollback, corrected undo for two-finger pan, wedge/block editing, and modern structure-kind preservation. Still need real gesture parity, stack creation flow, other input methods, reliability/performance tests.
- [ ] **5. Board management and compatibility.** Basic autosave, Undo/Redo, New, named saves (#81), export and import exist. This milestone preserves more board metadata, grouping, shapes, and layout data. Still need backup recovery, reliable importing of malformed files, multi-board safeguards and matching modern workflows.
- [ ] **6. Underlays and interface.** Existing grids, half Martian Chess, infinite hex and checker overlays in milestone. Merged [#84](https://github.com/udeudeude/LightHouse/pull/84) ports four distinct designs from Flutter's `board_painter.dart`: **Volcano 5x5, Lunar Invaders one moon, Lunar Invaders two moons, and Petal Battle**. This follow-up ports **Launchpad 23, Twin Win, Looney Ludo single board, and Looney Ludo four-board start** with physical snap points and import/export tests. Older device verification remains outstanding. Source defines **23** BoardUnderlay values including `none` (22 visible); further game boards and interface refinement are still outstanding.
- [ ] **7. Toys and Zendo.** Light Lottery, Dice Bubble, Turn Timer, Red Sweep, Zendo Stones and remaining toys not yet ported.
- [ ] **8. Remaining modern features.** Instructions, settings, Remote sessions, special effects and other full-app behavior not yet fully ported.
- [ ] **9. Older-device performance.** Viewport-bounded grid drawing included in milestone; memory and rendering measurements on older Safari and real device still pending.
- [ ] **10. Verification and documentation.** Automated JavaScript simulation added to milestone. Follow-up adds **real Chromium and WebKit browser tests** for adding a piece, switching to a new game board, dragging, undoing, and saving across reloads. Browser tests will gate the GitHub Pages build, and deployment checks will separately probe the live pages. Older Safari on physical iPads still requires hardware validation.

## Immediate work sequence

1. Validate and merge the parity milestone, and retire superseded #82 after verifying its behavior.
2. Enforce site publication tests for `dilapidated/index.html` and `board.html`.
3. Continue systematically reproducing the 22 modern underlays. Eight specialized game designs (Volcano, two Lunar Invaders layouts, Petal Battle, Launchpad 23, Twin Win, and two Looney Ludo layouts) have structural geometry and physical snap points; preserve unsupported choices with conspicuous warnings instead of placeholders. No game underlay is considered hardware-verified.
4. Port the remaining controls, saved-state handling, toys and Zendo from the modern Flutter source.
5. Profile browser behavior, then prepare an older-iPad test matrix and next-phase backlog.

## Hardware acceptance, when requested

On the actual older iPad(s), load both diagnostic and playable URLs on Wi-Fi; capture operating-system and browser version, startup success or error, screen dimensions and calibration check. Add and manipulate all three pyramid sizes; change orientation, stack and nest, switch underlays, save and reload, export and reimport a board. Check that modern and Abandoned Lighthouse remain unaffected, and record responsiveness and unexpected reloads. Do not infer hardware success from GitHub Actions.
