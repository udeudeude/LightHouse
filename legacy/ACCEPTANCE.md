# Abandoned Lighthouse: two-finger hardware acceptance

This standalone lightweight edition targets older Safari. The new default gesture is **two fingers on a pyramid to translate and rotate simultaneously**. Two fingers on empty board space still pan. The menu button cycles between move + rotate, pan board, and rotate only. **One finger tips/stands pieces, not moves them; two fingers are required to move footprints on touch devices.**

## Required physical tests (not yet performed)

Test on both actual models separately: **iPad 2 / iOS 9.3.5** and **iPad mini 2 / iOS 12**, in portrait and landscape. Open https://udeudeude.github.io/LightHouse/legacy/ with cache cleared; record the main-branch commit being served from Pages, as well as hardware, system version, screen orientation, and physical ruler measurements. Test with an expendable board, and export a backup before beginning.

Use an actual iPad 2 running iOS 9.3.5 and, if available, an iPad mini 2 running iOS 12. Record model, operating-system build, Safari version, orientation, battery state, free memory if observable, and whether the browser remains responsive. Do not claim compatibility from desktop WebKit alone.

1. Open the published **Abandoned Lighthouse** entry, choose New, and add a small pyramid. Put two fingers on it; translate it about 20 mm and rotate about 90 degrees **without changing gesture modes**. Confirm both changes on-screen, the physical ruler position, and a single Undo/Redo.
2. With differently sized **wall-only** upright pyramids overlapping, move one into contact and confirm automatic nesting aligns their centers and headings; the resulting nest moves/rotates rigidly with a single Undo. Solid or equal-sized overlapping footprints must **push**, not auto-nest. Confirm pushing across sizes, including a nested structure pushing another rigid structure. Remove and resize a nest member, then verify no dangling group metadata or unexpected movement.
3. Touch two empty locations with two fingers and pan the board. Pyramids must retain their relative physical locations. Undo should restore the viewport.
4. Choose **Two-finger: pan board** and touch a pyramid. This explicitly pans, rather than rotates the piece. Choose **Two-finger: rotate only**; drag the midpoint while rotating and confirm that the piece center stays fixed. Return to the default mode.
5. Begin moving or rotating, then force a real touch interruption (incoming system gesture, Safari losing focus, or orientation interruption). The gesture must roll back to the last committed board, with no ghost size-change from the next tap.
6. Double-tap blank board to add Small. Double-tap the same footprint repeatedly to cycle Medium, Large, Delete, with one Undo after each operation. Tap two *different* close footprints within 400 ms and confirm neither resizes. Drag outward from an upright square with **one finger**: it should tip about the footprint hinge in the chosen cardinal direction. Drag across the wide base of a flat triangle to stand it at the original hinge. A small in-footprint motion must not change pose. Two fingers translate/rotate; touching a new third finger, replacing a lifted finger, backgrounding Safari and subsequent compatibility mouse events must not cause phantom changes. Desktop mouse movement remains independent.
7. Rotate the tablet twice; export the board, reload, and verify shape sizes, positions, headings, nested group metadata, and saved changes. Compare against the pre-change Abandoned edition where possible.
8. Observe 10 minutes of repeated fast transforms and panning with about 30 pieces. Note hangs, crashes, visual tearing, delayed response and any unusual battery drain.

## Automated evidence and limits

The repository's `scripts/test_abandoned.cjs` exercises ES5 syntax, synthetic identified touch streams, one-finger hinge tipping/standing, shape-based selection, double-tap identity, automatic hollow nesting, cross-size pushing, simultaneous transforms, group motion, modes, Undo/Redo, canceled gestures, pan and mouse fallback. `scripts/browser-smoke/abandoned.cjs` dispatches touch-shaped browser events in Chromium and modern WebKit as a distinct, stricter gate. **Neither test simulates an original iPad 2 digitizer, old Safari memory behavior, or the operating system's touch arbitration.**

Modern Lighthouse and Dilapidated Lighthouse are unchanged by the gesture implementation. Maintain Abandoned Lighthouse's minimal standalone footprint; if physical testing exposes overload, reduce feature complexity rather than adding heavy dependencies.
