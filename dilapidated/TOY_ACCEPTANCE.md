# List 1 item 7: independent modern-to-Dilapidated toy acceptance

**As of December 13, 2026:** The original List 1 remains **7/10**; item 7 (18 toy types) is **OPEN**. This is an acceptance inventory, not a list of finished features. Modern Lighthouse is authoritative. Abandoned Lighthouse is deliberately reduced and is not the software-under-test. Historical iPad H01-H03 remain entirely unperformed.

## Evidence hierarchy

1. **Modern source:** `lib/ui/board_screen.dart` (`_ToyKind`, toy clocks, proposals and painting), `lib/ui/toy_overlay.dart`, `lib/ui/dice_bubble.dart`, and the relevant modern application/board controllers. A source label matching an old control proves only inventory parity.
2. **Deterministic behavior:** `scripts/test_dilapidated.cjs`, `scripts/test_dice_bubble.cjs`, `scripts/test_dice_geometry.cjs`, `scripts/test_zendo_*.cjs`. These use controlled time and geometry, **not** an independent modern painter.
3. **Real Chromium and WebKit:** `scripts/browser-smoke/dilapidated.cjs`. #245 merged a 16-toy local, stop, read-only Remote and Canvas matrix (72 captures across engines) plus existing detailed Dice Bubble/Zendo acceptance. Full-source raster parity remains incomplete.
4. **Exact-head builds and publication:** Check JavaScript/Flutter, Chromium/WebKit, Android and iOS against the same pull-request head, then merge and verify the **public** Pages revision. No passing check can substitute for source-comparative software acceptance or physical-device evidence.

## Eighteen-type status and exact remaining tests

The following 18 rows must **all** pass independent source-comparative interaction, timing, cancellation, persistence and Remote/visibility evaluation (or an explicit justified inapplicability) before closing item 7. `BROWSER` means browser evidence exists; it does **not** mean full modern parity has been accepted.

| Modern toy | Existing verified or in-progress acceptance | Remaining decisive comparison |
| --- | --- | --- |
| Light Lottery | **BROWSER:** 120-ms lead-in, changing candidates, darkness, 20-ray burst, restoration and concurrent randomizer exclusion (#241 and existing browser scenes). | Matched Flutter-vs-Canvas winner frames at controlled clock and partial cancellation. |
| Entropy Delete | **IN #246:** 30-second deadline, 1.08–1.125-second fade, deletion, Undo, mid-fade cancellation, paired-Remote prohibition, actual browser pixels/screenshots. Previously Node-only complete lifecycle. | Confirm #246 exact-head and produced screenshots; compare Flutter source fade and persistence semantics. There is deliberately no visual Remote Entropy frame. |
| Turn Timer | **BROWSER:** configurable logarithmic dial, physical perimeter and expiry (#215/#220). | Matched source perimeter pixels at start, middle and stop with source-clock control. |
| Red Sweep | **BROWSER:** physical red line, intersecting-footprint dimming, timer cleanup and persisted activation (#216/#220). | Matched source line phases and Remote effect precedence with other simultaneous lighting toys. |
| Ghost Paths | **BROWSER:** real mouse movement, stationary sample, 2.4-mm sampling, two-finger pan, privacy/visibility, Remote trails and Stop cleanup (browser suite). | Matched source `ToyOverlayPainter` raster for trails after gesture and exact continuation after reconnection; maintain 84-point bound. |
| Random Event Zone | **BROWSER:** source-shaped ring, moving black gap, 12-second duration, 650-ms dismissal and Remote pixels (#220/#244). | Matched Flutter painter mid-event and dismissal PNGs at physical coordinates. |
| Breathing | **BROWSER:** small/medium/large cycles (2.5/3.6/5 s), independent brightness, pause/resume, Remote overlays and persistence. | Matched Flutter intensity across known ids and phases, including Flutter id-hash-dependent phase and simultaneous toys. |
| Nest Cycle | **BROWSER; #246 pending:** three nested physical sizes at 580-ms intervals, non-nested exclusion, pause/stop and read-only Remote. #246 corrects late-joining modern sender-clock phase and modern `effectOpacities` precedence; verifies source-clock 1.2s→1.8s pixels/screenshots with no new wire frame. | Verify #246 exact-head screenshots and real modern source snapshots for concurrent independent lighting. |
| Radar | **BROWSER:** thirteen phosphor rays, rotating angle, piece dimming and Remote frames. | Raster comparisons against `ToyOverlayPainter` at controlled angle and over multiple updates. |
| Dice Bubble | **BROWSER and independent suites:** both windows, 3D D4/D6/D8/D10/D12/D20 and custom faces, touch ownership, 1.18-second animated roll, portable selection and read-only Remote (#217–#225/#242). | Cross-edition source snapshots of simultaneously changing die faces and hardware touch still separate H02. |
| Side Guns | **BROWSER:** launchers, ammunition, aim zones, projectiles, collision deletion and actual Remote projectile pixels (#243/#244). | Source-painted projectile/impact reference, actual cancellation and Undo after collision. |
| Corner Ricochet | **BROWSER:** four launchers, moving/bouncing projectiles, impact strokes, Remote read-only pixels and visual captures (#243/#244). | Match source image at representative ricochet and escape phases; preserve board/Undo. |
| Hot Potato | **BROWSER/Node:** 30 accelerating nearest-neighbor hops, final hold, read-only remote choice and cancellation. | Match Flutter winner/neighbor choices on deterministic seed and synchronized clock. |
| Constellation Draw | **BROWSER/Node:** transient path through live pieces, start/stop, read-only Remote and source-geometry assertions. | Compare Flutter source line/path pixels through relocation and deletion. |
| Heartbeat | **BROWSER:** pulsing piece opacity and independently selected odd-piece phase after 4 seconds. | Modern phase/choice fidelity and source images for both pre/post separation. |
| Triangle Bounce | **BROWSER:** triangular physical footprint and traveling light band, stop and Remote phase. | Modern source silhouette/band shape and clock/phase comparisons. |
| Square Chase | **BROWSER:** hollow wall-band chase and transient Remote phases, stop/restoration. | Source-painted band order and nested overlay interaction at several phases. |
| Zendo Stones | **SOFTWARE ACCEPTED** (#211–#213): both variants, 122-rule catalog, genuine drag/long-press, Master secrecy and exact-head Chromium/WebKit/Pages checks. | No additional item 7 software gate; device touch remains H02/H03. |

## Outstanding item 7 gate

A matrix's existence, a passing build, and isolated regressions do not establish total 18-toy parity. The decisive remainder is a **single source-reference visual/lifecycle sweep** of the still-unaccepted cases above, with evidence for actual Flutter frames and real browser pixels in both engines, plus simultaneous-toy/Remote precedence and cancellation. Prefer one source-derived reference atlas and a consolidated comparison to another collection of isolated polish pull requests.

Once that is actually accepted, proceed to List 1 **item 8**: paired modern Flutter/Dilapidated encrypted relay handshake, seeds, ordered proposals/acknowledgements, rights and role transitions, reconnect, Master-only secrets, spatial toy frames, and a documented direct versus relay feasibility decision. Then **item 10**: final end-to-end tests, M09 all-ten-language navigation/status/help, prioritized List 2, and a precise H01–H03 physical protocol for iPad 2 (iOS 9.3.5) and iPad mini 2 (iOS 12), with no hardware claims until devices are actually used.
