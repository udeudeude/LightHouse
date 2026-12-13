# H01–H03: physical historical-iPad acceptance protocol (UNTESTED)

**Devices required independently:** A. iPad 2 with **iOS 9.3.5**, actual Mobile Safari; B. iPad mini 2 with **iOS 12**, actual Mobile Safari. **Neither has been tested as of December 13, 2026.** A desktop WebKit check, emulator, modern iOS build, local MQTT relay fixture or user agent emulation is not a substitute.

## Evidence sheet for each device/run

Record date, full device model and identifier, system build, Safari version if reported, network type, battery level, orientation, page URL, cache-bypassed exact public `dilapidated/revision.txt` SHA, whether `board.html` fully loads, device-local calibration, and a before/after exported board. Annotate **PASS / FAIL / BLOCKED / UNTESTED** for every step. Keep a screenshot or short video for failures, and note exact actions, elapsed seconds, diagnostic counters and unexpected Safari reloads. Use a **known-good backup board**; never test destructive operations on irreplaceable data.

### H00 prerequisite: basic startup, before every other test (both devices)

1. Open [public Dilapidated board](https://udeudeude.github.io/LightHouse/dilapidated/board.html) after a clean reload and record exact published revision. Check ES5 script startup, legible menu, Canvas first frame, reachable close and tap/drag; note any blank screen, missing fonts, JavaScript error or Safari crash. If H00 fails, record H01–H03 as **BLOCKED**, not PASS or code failures in a nonexistent rendered app.
2. Reload and close/reopen Safari twice; confirm no unexpected loss of the saved test board. Keep modern Lighthouse and Abandoned Lighthouse distinct.

### H01 physical geometry, lighting and display (both devices, portrait and landscape)

1. Calibrate against a real ruler using the **50 mm line**, independently cross-check the **25.4 mm square** and **25 mm reference**. Record measured lengths and calibration value, not only an onscreen screenshot. Pass if all are within **±1 mm** of physical references, otherwise note the discrepancy and retry calibration.
2. Add Small, Medium and Large upright pyramids, tipped/wall-lit pyramids, wedge and block, rotation and nested overlap. Compare silhouette and lighting order to known modern reference scenes, with ambient light and brightness recorded. Test sharp/rounded tip choice. No missing triangles, excessive flicker or conspicuous inverted lighting.
3. Rotate the tablet three times portrait/landscape; the calibration UI and toolbar must remain reachable and **board coordinates, orientation and Undo history remain unchanged**. Export before/after. Test fullscreen/brightness guidance as actual Safari permits, without claiming it can control system brightness.
4. Repeat in low and bright ambient lighting and with an underlay; document legibility and actual touchscreen clipping.

### H02 genuine interaction and persistence (both devices)

1. On an exported backup, perform actual one-finger select/move/tip/stand, double-tap creation and size cycling; use two fingers for pan, translate and rotate. Verify stable contact ownership when one finger lifts before the other. Exercise snap-to-underlay, nearest 12 mm nested structure and collision push. Save/export and compare piece IDs, poses, sizes, rotations, grouping, Undo/Redo history and accidental creations.
2. Drag one Zendo marking stone, introduce a second finger on the board or another stone, release in both orders. The canceled drag must leave **exactly unchanged saved coordinates and no Undo step**. Test a valid single-finger drag, long press and double-tap afterward; synthetic compatibility mouse events must not double-commit.
3. Aim Side Guns with finger A; touch somewhere else with finger B then release in both orders. No unintended shot, ammunition decrement or altered aim. A deliberate single-finger release must fire **once**. Repeat on background/foreground and rotation/cancellation.
4. Test New, named Save/Open, duplicate/rename/delete, export and file import, a malformed import and an interrupted save. Confirm recoverable previous autosave, lossless damaged-data download where offered, and no corruption of the preceding valid board. Test private browsing separately and explicitly state any Safari file-picker/download limitation.
5. Change each of the ten languages; verify visible glyphs, menu scrolling, translated status and essential help, focus/close, 320-width-equivalent behavior where available, and reload persistence. Record missing glyphs separately from incorrect translations.

### H03 real Remote, privacy and endurance (both devices)

1. Pair actual historical Safari Dilapidated **Table Display** with a current modern Lighthouse **Controller** over a real reachable MQTT-over-WebSocket encrypted relay; then reverse roles if Web Crypto exists. Record both versions, broker route, role and pairing status. If SubtleCrypto or required WebSocket features are absent, report **BLOCKED** with exact error; do **not** claim compatibility or substitute WebRTC.
2. Before receiving authoritative Display seed, Controller must not edit. After seed, create two quick edits to one piece; verify no lost edit or ghost Undo. With a controlled relay/proxy, reorder two authenticated acknowledgements/proposals and induce reconnect/reseed; compare full exported element IDs, pose/group/illumination and Remote safety state. Avoid arbitrary Wi-Fi drops as proof of deterministic packet order.
3. Attempt controller competition and role swap; old peer must fail closed without a silent takeover. Keep pairing secret out of persistent storage/export; Zendo secret Master rule must never leak to peer Display or log. Test Display input lock, hide/show pyramids and spatial Red Sweep / Ripple runtime while retaining original board state.
4. Disconnect Wi-Fi, background Safari, rotate, reconnect with a fresh authoritative seed, and repeat three times. Verify no stale encrypted packets modify the new session. If a crypto operation hangs, measure active-JavaScript timeout separately from suspended Safari timers.
5. Run **10 minutes** with **50 visible pieces**, alternating persistent edits and active toys including Timer, Red Sweep, Dice Bubble and Zendo. Record elapsed time, frame cadence if Diagnostics provides it, Safari crashes/reloads, memory evidence when available, and battery change. Finish by exporting before/after, verify no unintended board differences and allow at least one idle minute to confirm animation stops redraw.
6. Run the same ten-minute session **without Remote** to separate local rendering limits from network/crypto limits.

### Gate and reporting

**Old-iPad compatibility requires H00 + H01 + H02 + H03 on each device, with recorded evidence.** A device unable to meet H03 because it lacks Web Crypto may still have locally usable board functionality, but must be labeled **local-only, Remote unsupported**, not fully accepted. Failures should generate a precise regression issue and a reproduction before new software work is authorized. Physical H01–H03 remain **UNTESTED until these are actually performed**, regardless of List 1's 10/10 software state.
