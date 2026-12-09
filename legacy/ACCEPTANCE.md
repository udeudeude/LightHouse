# Abandoned Lighthouse: two-finger hardware acceptance

This standalone lightweight edition targets older Safari. The new default gesture is **two fingers on a pyramid to translate and rotate simultaneously**. Two fingers on empty board space still pan. The menu button cycles between move + rotate, pan board, and rotate only.

## Required physical tests

Use an actual iPad 2 running iOS 9.3.5 and, if available, an iPad mini 2 running iOS 12. Record model, operating-system build, Safari version, orientation, battery state, free memory if observable, and whether the browser remains responsive. Do not claim compatibility from desktop WebKit alone.

1. Open the published **Abandoned Lighthouse** entry, choose New, and add a small pyramid. Put two fingers on it; translate it about 20 mm and rotate about 90 degrees **without changing gesture modes**. Confirm both changes on-screen, the physical ruler position, and a single Undo/Redo.
2. Repeat with small and medium upright pyramids nested. Both should rotate and translate as a unit; Undo should restore both.
3. Touch two empty locations with two fingers and pan the board. Pyramids must retain their relative physical locations. Undo should restore the viewport.
4. Choose **Two-finger: pan board** and touch a pyramid. This explicitly pans, rather than rotates the piece. Choose **Two-finger: rotate only**; drag the midpoint while rotating and confirm that the piece center stays fixed. Return to the default mode.
5. Begin moving or rotating, then force a real touch interruption (incoming system gesture, Safari losing focus, or orientation interruption). The gesture must roll back to the last committed board, with no ghost size-change from the next tap.
6. Double-tap to add and cycle size, one-finger drag, mouse pointer (on a computer), snapping and pushing. Verify that all existing controls still work.
7. Rotate the tablet twice; export the board, reload, and verify shape sizes, positions, headings, nested group metadata, and saved changes. Compare against the pre-change Abandoned edition where possible.
8. Observe 10 minutes of repeated fast transforms and panning with about 30 pieces. Note hangs, crashes, visual tearing, delayed response and any unusual battery drain.

## Automated evidence and limits

The repository's `scripts/test_abandoned.cjs` exercises ES5 syntax, simulated touch streams, simultaneous transforms, nested group motion, modes, Undo/Redo, canceled gestures, pan and mouse fallback. `scripts/browser-smoke/abandoned.cjs` dispatches touch-shaped browser events in Chromium and modern WebKit as a distinct, stricter gate. **Neither test simulates an original iPad 2 digitizer, old Safari memory behavior, or the operating system's touch arbitration.**

Modern Lighthouse and Dilapidated Lighthouse are unchanged by the gesture implementation. Maintain Abandoned Lighthouse's minimal standalone footprint; if physical testing exposes overload, reduce feature complexity rather than adding heavy dependencies.
