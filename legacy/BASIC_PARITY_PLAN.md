# Abandoned Lighthouse: maximum functional parity on old Apple devices

## Product decision
Abandoned is not a deliberately reduced design. Its objective is to reproduce the basic modern Lighthouse tabletop interaction vocabulary on the oldest workable Safari, with the richest optional features each device can support. Modern Lighthouse remains the behavioral reference; Dilapidated Lighthouse is the preferred source of proven ES5 Canvas algorithms.

## Architecture decision
Do not immediately replace legacy/index.html with the complete Dilapidated board: that would also import a much larger script, startup workload and feature surface before either target device has been tested. First migrate tested, self-contained interaction/geometry functions and compare results. If actual iPad 2 and iPad mini 2 tests demonstrate that Dilapidated itself loads, responds promptly and stays within memory limits, consider making it the sole old-device edition rather than maintaining two engines. Measure startup, 30-piece gesture latency, 10-minute reliability, storage and orientation before choosing.

## Basic-board acceptance inventory
1. Double tap blank space creates Small; same footprint cycles Medium, Large, delete. **Implemented, browser regression accepted in #251.**
2. One-finger directional tip/stand and two-finger translate/rotate, interruption rollback. **Implemented, browser regression accepted in #251; old hardware untested.**
3. Accurate rotated footprint hit testing, rigid nesting, polygon pushing and Undo. **Implemented and browser-tested in #251; old hardware untested.**
4. Enclose an upright footprint with a loose one-finger loop from empty board to toggle full/wall-only illumination. **In progress in #253; require Chromium/WebKit positive/negative tests, Undo, and screenshot review.**
5. Default collision pushing should match modern behavior; audit whether enabling it by default breaks old devices or the deliberate manual legacy mouse mode. **Open.**
6. Modern-equivalent illuminated wedge geometry, wall-only occlusion and calibrated physical dimensions. **Partial.** Compare against Dilapidated's source-raster scenes, not merely visually plausible white shapes.
7. Source-equivalent automatic structure snapping including ambiguous neighbors and nest membership. **Partial.** Existing legacy autoNest is not independently equivalent to Dilapidated's full algorithm.
8. Ruler and 25 mm / 25.4 mm references, correct first-launch calibration and orientation persistence. **Partial; physical measurements untested.**
9. Lossless board portability, recoverable backups and named board management. **Partial; legacy imports/exports a subset of modern metadata.**

## Acceptance gate
For each transplanted feature: independently inspect modern and Dilapidated source, add Node tests for positive and negative cases, run Chromium and WebKit touch interactions, inspect actual Canvas screenshots, merge only passing exact-head changes and verify public deployed SHA. Keep physical iPad 2/iOS 9.3.5 and iPad mini 2/iOS 12 evidence separate. Avoid toys, menus and decorative additions until items 4-9 have a credible tested baseline.
