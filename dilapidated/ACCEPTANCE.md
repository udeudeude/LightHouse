## Side Guns independent touch ownership (pending real older Safari)

1. Record older iPad model, system and Safari version, calibration and exact deployed revision. Activate Side Guns on an otherwise empty board. Aim one gun with finger A; while maintaining contact, put finger B on blank board space or a different gun. Lift A and B in both orders. No ammunition must be spent, no projectile created, and the aim should return to its original angle. Repeat after moving A to adjust aim.
2. Start an aim with finger A and release another finger B first, without lifting A. Verify neither B's movement nor its release redirects the aim or dispatches a shot. Repeat with B touching inside the gun's target. Cancel an aim using Safari backgrounding, viewport rotation and an incoming Remote editing lock; no late release may fire.
3. Perform a valid one-finger aim-and-release and verify **exactly one** shot and one ammunition decrement. Look for a second projectile from Safari's synthetic mouse events. After that gesture, test an intentional desktop-style mouse aim separately. Compare saved ammunition and impact/Undo behavior with modern Lighthouse.
4. Repeat with rapid successive gestures and an unloaded gun. Verify touch cancellation cannot restore spent ammunition, resuscitate a removed gun, affect another gun's angle, or modify saved pyramid geometry. Export before and after; record exactly which steps passed. Simulated desktop WebKit does not certify this hardware gate.

---

## Zendo touch identity and interruption acceptance (pending physical hardware)

1. On the oldest target iPad and Safari version, add two Zendo stones. Start dragging the first with finger A; place finger B on the second stone or board. Both stones must retain their original locations without a save or Undo entry, even after finger A or B is released in either order.
2. Drag with one finger and cancel via Safari app switch/background, tab switch, device rotation and page reload. After returning, the stone must be at its original coordinate; saved board data must be unchanged. A normal one-finger drag must still finish and persist.
3. Immediately after a touch, check that Safari's emulated mouse events do not cause a second move, selection or accidental double-tap deletion. Confirm intentional double-tap removal still works.
4. Repeat a partially completed drag while hiding the Zendo overlay, importing a saved board, and revoking Remote Controller editing permission. No canceled movement may persist. Record device model, system version, exact published revision and before/after exports. Desktop WebKit tests are not physical verification.

---

## Remote Ripple normal/dim and individual removal acceptance (pending physical devices)

1. On an actual older Safari tablet, pair modern Lighthouse Controller with Dilapidated Table Display. Record both software revisions, exact device/system/Safari versions, and measured calibration. Also test Dilapidated Controller with modern Display if available.
2. Place two separate pyramids. Select one on Controller. **Normal ripple** must be modern wire level **2**, giving a brighter, thicker white perimeter with **16 mm** expansion over **2.25 seconds** (initial opacity **0.78**, stroke **1.6 logical pixels**). **Dim ripple** is level **1**, **10.4 mm** expansion, opacity **0.42**, stroke **1 logical pixel**. Validate the actual labeled buttons, not only manually injected packets.
3. Give both pyramids ripples, select the first and press **Remove selected ripple**. Only the first marker stops; **Clear table ripples** removes both. Verify hidden Table pyramids do not reveal markers and re-showing preserves markers not explicitly removed.
4. Disconnect and re-pair, verifying remote controls stay disabled until a valid authoritative seed. Repeat while animations run and after device rotation; test ten minutes of continuous usage. Export boards before/after to prove markers do not change persistent board state or Undo history.

---

## Delayed Controller acknowledgement acceptance (pending genuine devices)

1. Pair an up-to-date modern Lighthouse Table Display and Dilapidated Controller using two real devices, including the oldest target Safari tablet; record exact app revision, device model, system version and screen calibration. Export both initial boards.
2. Make two quickly successive Controller edits to the same pyramid (move, then rotate or change size), while artificially delaying the Display acknowledgement of the first edit. The second edit must survive. Once delivery settles, compare exported element identifiers, position, angle, illumination, groups and the Display's authoritative state; no phantom Undo step or silently overwritten move is acceptable.
3. Deliver an old authenticated Display `state` echo after the newer proposal, followed by a genuinely new Display update after convergence. The former must not roll the Controller back; the latter must be accepted. Confirm Undo/Redo and saved board integrity. A controlled relay fixture or network proxy is needed to reproduce the exact ordering; arbitrary Wi-Fi drops are not a deterministic substitute.
4. Repeat after disconnect/reseed, browser backgrounding and orientation change; verify the history is cleared for a new peer and controls remain locked before the seed. Check responsiveness and diagnostic memory over ten minutes. Browser simulation does not establish historical Safari or live modern-peer compatibility.

---

## Animated Remote Ripple physical acceptance (pending)

1. On an actual older Safari iPad running Dilapidated Table Display with a modern Lighthouse Controller, record both published revisions, exact device/system/Safari versions, calibration and exported board. Arrange upright, flat, rotated and nested pyramids, wedges and blocks. A normal Ripple must expand along each **actual rotated footprint**, not a circle, by 16 mm every 2.25 seconds, with a fading white 1.6-logical-pixel stroke.
2. Change to dim Ripple: verify a 10.4 mm expansion over the same 2.25-second cycle, lower brightness and one-logical-pixel stroke. Move, resize, rotate and tip pieces while the Ripple is active; compare to modern using the same physical ruler and calibration.
3. Hide Table Display shapes while ripples run. All piece-dependent paths must disappear; show shapes to resume. Remove markers and disconnect, confirming the idle board stops repainting. Background Safari, rotate the device and reconnect, checking for ghost markers or lingering animation.
4. Run a 50-piece board with multiple active markers for ten minutes on the oldest iPad. Record touch latency, diagnostics, frame gaps, temperature, any Safari tab reload, and export equality. Passing headless Chromium/WebKit tests does not constitute physical older-Safari certification.

---

## One-way modern web calibration transfer (physical acceptance pending)

1. On the same physical iPad and Safari browser, open modern Lighthouse and manually calibrate a 50 mm line against a physical ruler and the Large pyramid against a 25.4 mm square. Record the calibration and actual model/system/Safari versions. Ensure `lighthouse_calibration` is visible on the same origin; do not share unrelated cookies or Remote keys.
2. On a fresh Dilapidated installation with no `dilapidated-display-ppm-v1` preference, open the lightweight board: it should use the modern calibration. Verify both the 50 mm ruler and 25.4 mm square physically, including after rotating the device. The existence of a cookie is not proof that a calibration is accurate.
3. On the same device, explicitly set a different Dilapidated calibration, then reload. The local value must take precedence. Press **Use modern Lighthouse calibration from this browser** to copy the modern measurement, verify the rulers again, and confirm that modern Lighthouse's calibration remains unchanged.
4. Export the same board, including angled, flat and nested pieces, before/after transferring calibration and after orientation changes. Compare the `position.xMm`, `position.yMm`, `headingDegrees`, identifiers and structure membership. Calibrating a display must not move physical board coordinates or create spurious Undo edits.
5. In a clean or private Safari context without the modern cookie, and with an invalid/oversized cookie in a controlled test context, verify the existing iPad fallback and manual ruler controls. Confirm that Remote input lock refuses calibration writes. Repeat across actual older Safari versions; Chromium/WebKit automation cannot establish physical size.

---

## Remote encryption liveness and disconnect (physical acceptance pending)

1. On the actual target older iPad Safari, record device/system/Safari versions, diagnostics, exact published revision and exported board. Pair Dilapidated Table Display with a modern Lighthouse Controller; verify the Controller receives an authoritative seed before it may edit.
2. While streaming runtime toy frames, interrupt Wi-Fi and background/foreground Safari. After connectivity returns, verify the old peer is not considered paired, editing remains locked until a fresh seed, no stale encrypted edit arrives after reconnection, and board Undo/export remain coherent. Repeat three times with mixed move and rotation edits.
3. In a controlled testing harness, stall **one Web Crypto encrypt** while leaving the socket connected and producing *no other traffic*. After 15 seconds of active JavaScript execution, expect `cryptography timeout`, closed transport, re-pairing and a new authoritative Display seed. Repeat with a stalled decrypt. Ensure no old data appears after the stalled promise eventually resolves. Backgrounded Safari may suspend timers, so this deadline is measured only while JavaScript executes.
4. With a stalled BYE encryption or a pending queue behind another stalled encryption, explicitly disconnect. The session must report closed, release input locks and cancel local timers within about 1.5 seconds of active JavaScript time; no BYE may publish after closure. This scenario needs a controlled stall fixture, not just ordinary manual interaction. Record actual elapsed time, emitted status, error logs and any Safari reload.
5. Repeat a ten-minute test with real toy load and diagnostics. Compare backups, shapes, group structure and illumination. Headless Chromium/WebKit and simulated promise tests cannot certify physical older-iPad behavior.

---

## Safari Remote crypto-backpressure and malformed-packet recovery (hardware acceptance pending)

1. On an actual target older iPad Safari, record the device model, operating system/Safari version, physical pixels-per-millimeter calibration, saved board export, published `revision.txt` and diagnostic report. Pair **Dilapidated Table Display** with a modern Lighthouse **Controller** over a network with stable latency.
2. Use a board with several nested and tipped pyramids. Start an animated Remote toy with frequent runtime updates; drag/rotate a piece on the Controller and verify that Table Display state follows, without ghost positions or incorrect Undo. Record latency and the diagnostics' repaint percentiles.
3. While updates are arriving, switch Wi-Fi off and on, background and foreground Safari, and allow the old iPad to reconnect. Confirm that previously queued updates cannot overwrite a new Controller state, that neither device can edit during unpaired/locked periods, and that the new Display seed restores the complete board. Repeat after several minutes of operation.
4. On a test relay or controlled proxy only, deliberately delay decryption/backlog or transmit malformed MQTT frames. Verify the app reports **network overload** or **protocol error**, retires its old socket, and obtains a fresh pairing/seed rather than accepting a partial stream. Ordinary manual interaction cannot reliably trigger the synthetic 24-frame/2-MiB boundary; the deterministic tests cover that condition.
5. Inspect an exported board after interruptions for exact element identifiers, pose, orientation, nesting and structures. Compare against the Controller and backup before accepting parity. Observe memory over a ten-minute run. Report any error or Safari reload; desktop headless WebKit success is not physical old-device certification.

---

## Remote hidden-pyramid visual privacy (hardware acceptance pending)

1. On an actual older Safari tablet running Dilapidated Lighthouse **Table Display**, pair with a modern Lighthouse **Controller**. Record both published revisions, Safari version, device models, calibration and board export before any testing. Add one upright pyramid well away from underlay markings and from the screen edge. Leave Remote input locked.
2. With pyramids visible, apply a golden Remote Ripple (level 1 and level 2) to that pyramid; it should be visible. Then hide Table Display pyramids using the Controller's **Show shapes** setting. Confirm the Ripple ring is completely absent at the old location, including when a new Ripple command is sent while hidden. The Controller can still retain its marker state. Show shapes again and check the current Ripple returns.
3. Start **Light Lottery** and select a winner while the modern Controller hides Table Display pyramids. Neither the short winning expansion ring nor an earlier persistent Ripple may reveal any pyramid coordinate. Send repeated runtime winner frames while hidden. Showing shapes again should permit current valid visuals. Repeat during a two-device reconnect and fresh Remote seed.
4. Mark a piece, then delete it using an authoritative Controller board edit. The Display must discard the deleted piece's Ripple. Reimport a new piece using the same identifier and verify the old Ripple does not return. Undo should not resurrect marker state on the new piece. Check visible versus hidden Canvas pixels, not just menu labels.
5. Test again with Ghost Paths, Constellation Draw and Side Guns running; verify that hiding shapes suppresses any **piece-location-dependent** overlay while independent board-wide Turn Timer and Red Sweep continue. Export before and after visual-only operations and compare element, structure and saved-board data. Report any artifacts, errors or Safari reloads; passing desktop Chromium/WebKit automation is not older hardware certification.

---

## Older Safari diagnostics and ten-minute Canvas exercise (not yet performed)

1. On each actual target iPad, record the model, system and Safari versions, screen orientation, whether Safari is standalone/Home-screen or a tab, and the published `revision.txt` before testing. Open `/LightHouse/dilapidated/`. Compare the visible **white square outline and solid white triangle** against the page description. Record **Canvas pixel readback: pass/FAIL/unavailable**, and Web Crypto and local-storage statuses. Readback passing on desktop Chromium/WebKit is not equivalent to an older physical Safari pass.
2. Select **10 minutes**, start the Canvas exercise, and keep Safari foregrounded for ten full *visible* minutes. Copy the report; record frame count, visible time, mean frames per second, 95th-percentile frame gap, worst gap, gaps over 50/150 milliseconds, 95th-percentile paint time, runtime errors and heap when available. Note Safari reloads, black frames, screen dimming and heat. A missing heap field is expected on many Safari versions, not a pass.
3. Start another exercise and background Safari for at least 60 seconds, then return. It should say **paused**, resume without counting the hidden interval as a giant frame stall, and still require the selected duration of *visible* time. Use Stop halfway through and verify frames cease. Repeat after rotating the device and after returning from another Safari tab. Record whether state survives or Safari reloads.
4. Compare the lightweight board's own Diagnostics output and physical pyramid response before and after the soak. Test moving/rotating/tipping a pyramid while running the real toys. The laboratory measures *synthetic* Canvas throughput, not actual board frame rate, input latency, board correctness or cross-device Remote interoperability. Export the board before testing; diagnostics must not read or replace saved-board or pairing data.

---

## Modern/Lightweight Remote: projectiles and Side Guns (not yet performed)

1. Pair a modern Lighthouse Controller with Dilapidated Table Display on two physical devices. Record exact published revisions, Safari/system versions and ruler calibration. Fire modern Side Guns from each corner: compare directions, five-round magazines, 0.8 mm shots and 800 ms impact rings. The Display must not delete shapes independently from *runtime* packets; authoritative board updates should still delete hit pieces once.
2. Launch Corner Ricochet on modern Controller: four balls of **2.1 mm radius** should appear on lightweight Display even without a persistent toy marker in `activeToys`. Compare positions after edge and rotated-polygon reflections and while rotating the screen.
3. Reverse roles: fire Side Guns and ricochets from lightweight Controller and check the modern Display receives positions, velocities, impacts and saved magazines/angles. Interrupt or disconnect mid-flight and confirm no stale overlays, duplicate deletions, or new Undo steps.
4. Hide Display pyramids while a peer broadcasts impacts. Projectile and impact *Canvas visuals* must disappear and return with visibility. This is visual privacy only; encrypted runtime frames still contain coordinates. Reject packets with 57 bullets, 41 impacts, invalid ammunition and nonfinite positions without changing the last valid frame.
5. Fire fifty times and run mixed toys for twenty minutes on the oldest physical iPad. Record touch delay, physical alignment, memory pressure, screen redraw intervals and any Safari reloads. Desktop WebKit does not certify real-device compatibility.

---

## Side Guns: physical ruler, drag-to-aim, impact and Safari acceptance (not performed)

1. Record both iPad models, system and Safari versions, current deployed revision, orientation and ruler calibration. Export a board backup. Open Side Guns and verify **four physical corners**, 132 logical-pixel aiming regions, visible five-round ammunition dots on each gun, 18-pixel top inset and 68-pixel bottom inset. Compare with modern Lighthouse. Check that menu access remains possible while armed, especially the upper-left gun.
2. On an empty board, drag each launcher to two target bearings and release. Default angles are **45°, 135°, 315°, 225°**, clamped to **72° either side**; each shot travels at **85 millimeters per second** with a 0.8 mm physical radius. Confirm exactly one round consumed per release, that lifting outside the aiming area still fires, and that reloading replenishes all four magazines to five. Loading again while already fully loaded should unload. Record aim errors and missed gestures.
3. Arrange one Small pyramid at the first gun's 45° line, roughly **20 mm from each top/left edge**. Fire: it should be deleted by the actual rotated footprint, not a broad circular approximation. One Undo restores it. Repeat with a grazing trajectory passing **0.3–0.6 mm outside an actual polygon edge**: the bullet's luminous 0.8 mm radius may visually touch, but **the piece must not be deleted** unless the projectile center enters its polygon, matching modern Lighthouse. An inside-corner shot should delete it; a clearance greater than 1 mm should also miss. Repeat with rotated flat wedges and nested/stacked pieces; verify intended group handling. Confirm Corner Ricochet remains non-destructive and independent. **Impact rings last 800 milliseconds.**
4. Interrupt an aim with touchcancel, a second finger, browser blur and orientation change. No unrequested round must fire; Undo and saved-board data must remain coherent. Background Safari in mid-flight for 20 seconds and return: the shot must resume from its previous physical position rather than teleporting. Check stop/unload prevents further deletion and releases animation timers.
5. On two lightweight Remote devices, lock input on the Table Display while a round is in flight; the shot must be discarded without deleting a piece. Compare ammunition/angle state saved in `tableData.sideGunAnglesDegrees`, `sideGunAmmo`, and `activeToys` across export, import, undo, reload and named-board saves. **Cross-edition modern runtime projection is not yet implemented**; record unsupported effects rather than claiming parity.
6. Repeat fifty shots and twenty minutes of mixed toys on the oldest actual iPad. Monitor frame intervals, memory pressure, touch delay, Safari reloads and impact alignment against a physical ruler. Desktop WebKit tests are not substitutes for hardware.

---

## Corner Ricochet: genuine older-iPad acceptance (not yet performed)

1. Record actual device model, system/Safari version, displayed published revision, and ruler-verified pixels per millimeter. On an empty board, launch Corner Ricochet; four luminous balls of **2.1 mm radius** should begin **2.25 mm** in from the four screen corners and travel inward at the same physically calibrated speed as modern Lighthouse. The effect must not change board exports or Undo.
2. Balls travel at modern 42 mm/s base speeds (with the four velocity vectors implemented in board code). The first three screen-edge contacts should reflect, and on the fourth edge hit each ball escapes and eventually disappears. Test small and large viewports and device orientation changes while the animation runs.
3. Put a flat triangle, tilted pyramid, upright square and wedge in the paths. Balls should reflect from actual rotated polygon boundaries, not a rectangular approximation. Pan and resize: balls remain anchored to the physical screen coordinates, while polygon collisions follow the displayed pieces.
4. Launch repeatedly (maximum sixteen simultaneous balls), stop, background Safari for 30 seconds and return. Confirm paused motion, immediate cleanup, no orphaned animation interval and stable performance over ten minutes. Pair Remote and verify no hidden shapes leak through projectile reactions; the software projects local projectile frames to a modern Controller/Display, but actual cross-version older-iPad peer behavior is **not tested**.
5. Before and after, compare named saves, exports, recovery and Undo/Redo. Desktop Chromium/WebKit tests cannot certify genuine older Safari, physical calibration or the visual feel of actual pyramids.

---

## Ghost Paths lightweight Remote mirroring (not physically tested)

1. On two actual iPads, record both models, operating-system/Safari versions, ruler calibration and the deployed commit. Pair a lightweight Table Display with a lightweight Controller. Export the board before starting, then enable Ghost Paths and move at least three pyramids to create long curved trails.
2. Verify that recent motion appears on the peer as a translucent path anchored to the same physical positions. The local edition retains up to 84 samples per element; to bound network traffic the peer receives only the **most recent 42 samples for at most 16 tracked elements**, quantized to 0.1 mm. Check a movement of more than 2.4 mm triggers an updated frame, while idling does not keep transmitting. Test a board with 20 pieces and record which trails were sent.
3. Pan, rotate and recalibrate each iPad; trails must follow physical piece coordinates. Hide the Display's pyramids remotely, verify neither local nor peer trails disclose positions, then reveal them. Delete a piece, import another board, stop Ghost Paths and disconnect: obsolete traces must not persist or reappear.
4. Verify saved boards, Undo/Redo and exports contain no trail history. Repeat for 20 minutes on the oldest available hardware, noting packet latency, screen freezes, memory pressure, reconnection and Safari reloads.
5. Pair a modern Lighthouse device separately. This compact Ghost Trails packet **is not modern runtime wire parity**; document whether the modern peer ignores it, and do not claim interoperability or historical Safari support without real measurements.

---

## Constellation Draw: real older-iPad acceptance (not yet performed)

1. Record model, Safari and operating-system version, displayed commit and measured pixels per millimeter. Lay out six separated pieces, including a wedge and a group. Toggle **Constellation Draw**: a thin translucent chain joins two to five *different* real centers with small outlined dots; ordinary piece illumination stays unchanged. Toggle off: connections immediately disappear.
2. Drag and rotate a connected piece, pan with two fingers, rotate the device and recalibrate. Connections must track physical pyramid centers without ghost endpoints. Delete a connected piece and import a single-piece board: stale connections and identifiers must be pruned.
3. Compare autosave, Undo, named boards and export before and after cosmetic toggling. Verify no animation timer for a static chain, then repeat 100 toggles and twenty minutes of gameplay while noting memory, repaint delays and Safari reloads.
4. Pair two Dilapidated devices. Remote connects the same IDs in the same order. Hide the Display's pyramids: all connectors disappear; reveal them: connectors return. Reject duplicate and missing identifiers without disturbing a previous frame. Check modern Lighthouse separately, as the compact Remote field protocol is not yet known to interoperate.

---

## Hot Potato: older-iPad physical acceptance (not yet performed)

1. Record physical iPad model, operating system, Safari version, calibrated pixels per millimeter and deployed revision. Set out at least six physical pyramids at unequal distances, with no two overlapping.
2. Start Hot Potato: the bright selection should jump preferentially to one of the two nearest pyramids not recently visited. Its previously lit pyramid remains 28% bright; all others are about 3.5% bright. Verify 30 hops with intervals accelerating from 390 to a minimum of 80 milliseconds, followed by a 1.35-second hold and full illumination restoration.
3. Repeat with one pyramid and with an empty board, then interrupt with Stop, Light Lottery, New, an orientation change, and Safari backgrounding for 20 seconds. Check no stale dimming or running clocks remain and that backgrounding pauses the hop sequence.
4. Pair two Dilapidated devices and a current Lighthouse controller in turn. Check whether selected and previously lit pyramids match and note modern-protocol mismatches rather than assuming parity. Compare board exports, Undo/Redo and named saves before and after; the toy must not edit geometry.
5. Repeat for ten minutes on an older iPad, watching for stutter, touch failures, Safari reloads and memory pressure. Chromium/WebKit checks on desktop are not physical Safari certification.

---

## Random Event Zone: real older-iPad acceptance (not yet performed)

1. Record physical iPad model, Safari version, production revision and ruler-calibrated pixels per millimeter. On a blank black table, trigger Random Event Zone at least ten times; verify that each random circle fits the physical screen, has radius 12–30 mm capped at 24% of the shorter edge (with a 6 mm lower bound), a faint fill and four radial markers.
2. A constant 22.5-degree black gap must move counterclockwise exactly once in 12 seconds, without progressively enlarging. The ring must then contract and fade over approximately 650 milliseconds, disappear and stop repainting. Press again during countdown to replace the zone; verify no accumulation of timers.
3. Drag pyramids and pan with two fingers: the zone must remain anchored to the physical table, not the translated pieces. Compare Undo, board exports and named saves before and after; only deliberate pyramid edits may change board data.
4. Hide Safari for 20 seconds mid-countdown and return. Verify progress resumes at the prior phase. Run repeated zones for ten minutes, recording memory pressure, stutter, freezes or Safari reloads.
5. Pair with another Dilapidated device and with modern Lighthouse, comparing Remote center, radius, countdown and disappearance. Desktop WebKit and simulated Remote tests are not a substitute for physical-device testing.

---

## Ghost Paths (List 1 step 7, older Safari acceptance pending)

1. Record iPad model, Safari version, display calibration, board revision and a saved-board export. Place a Small, Medium and Large pyramid on a black underlay. Enable **Ghost Paths**. Move one piece slowly 40 mm in a curved path; verify a fine, translucent white trail follows the **physical path**, with occasional dots and without darkening or displacing the pyramid. A 2.4 mm displacement between recorded path points should trigger sampling. Leave pieces stationary and check that trail length does not grow.
2. Move the same piece repeatedly for at least two minutes, then move all three. The trail must contain at most 84 samples per piece and remain responsive, without Safari memory warnings. Rotate the iPad, then pan 25 mm with two fingers: the entire ghost trail **must move with its pyramid** and must not gain samples from board panning alone. Rotate back, change calibration and center the board; pre-existing trail geometry must remain in the same board-local millimeter positions. Try dragging a stack and nest.
3. Disable Ghost Paths. Every trail must disappear immediately; the drawing timer must not keep running solely for this toy. Compare board export, Undo/Redo behavior and named-board saves with a baseline, allowing only deliberate piece moves. Reset the board and repeat with 20 pieces. Observe startup, stutter, memory and eventual Safari page reloads for ten minutes.
4. Pair a second device. With trails visible, have the Controller hide the Table Display's pyramids: no ghost pixels or historical position markers should remain visible. Reveal the pyramids and confirm the original local ghost trails return intact. This implementation advertises the lightweight Ghost Paths activity flag but **does not yet synchronize trails**, and does not claim modern-to-lightweight Remote wire parity. Record the discrepancy explicitly. Hardware testing is required before judging older Safari compatible.

---

## Triangle Bounce and Square Chase (List 1 step 7, real older Safari; not yet tested)

1. On a **genuine older iPad**, record model, operating-system/Safari version, orientation, calibrated pixels per millimeter and displayed GitHub Pages revision. First export a backup. Open `/dilapidated/board.html`, place one **flat Large pyramid** and a flat **wedge** on clear black background. Enable **Triangle Bounce**. Only the pyramid should show a narrow white band traveling from tip to base and back across a dimly illuminated (4.5%) silhouette; the wedge must remain fully lit. Compare the band position and 0.45-cycle-per-second cosine timing against modern Lighthouse. Stop: triangle brightness must restore immediately. Try turning it on and off ten times; do not accept a stuck dark frame or timer.
2. Place one **upright Large wall-only pyramid** and one upright fully lit pyramid. Enable **Square Chase**. The wall-only square should retain dim (5.5%) walls except for a bright segment spanning approximately 19% of its perimeter and continuously moving along the walls (about 0.24 revolutions per second), with per-piece direction variation. The solid pyramid must stay bright. Stop: every hollow wall must return to ordinary brightness. Repeat with two differently sized outlines and both gestures.
3. During each toy, background Safari for 30 seconds and return. If Safari retains the page, the band must resume at the previous phase, not silently advance; if Safari reloads the page under memory pressure, note that distinctly. Rotate the device, switch underlays and briefly run **Red Sweep**, **Breathing** and **Nest Cycle** to detect conflicts. Repeat with a paired second Dilapidated device using lightweight Remote, checking projected toy activation and disconnection. Modern Controller interoperability is **not established** by the lightweight regression; explicitly record unsupported fields or failures instead of assuming parity.
4. Confirm **New, Undo/Redo, autosave, export and recovery data** are unchanged by toy-only actions. Keep 20 pieces active for ten minutes in both orientations, record paint percentiles and errors in Board performance diagnostics, and note heat, stalls, Safari termination and unwanted animation after Stop. Full modern Lighthouse comparison requires actual devices, not desktop Chromium/WebKit test runs.

---

## Radar and Heartbeat physical acceptance (List 1 step 7; pending actual older iPad)

Record device model, iOS/Safari version, published commit, calibrated pixels per millimeter and a saved-board export. Put two solid upright pyramids approximately 30 mm to the left and right of the center of the board, separated enough that neither intersects the other. Activate Radar. It should begin shining eastward and rotate about 180 degrees in 3.3 seconds (1.8 degrees per 33 milliseconds); the 18-degree leading sector must stay fully lit, the next 44 degrees must fade smoothly, and the remaining board should dim to 3.5%. Stop Radar: both pieces return to full brightness. Restart it and check that the beam resumes rather than resets to east. Hide Safari or press Home for about ten seconds during Radar, then return: no leap in phase, unintended drag, stale dimming, or persistent background animation.

Next, activate Heartbeat with at least three pyramids. Initially all illuminate together at about 0.85 cycles per second, between 4% and 100% brightness. After four seconds, one randomly selected pyramid gradually drifts out of phase until roughly half a cycle apart. Suspend Safari for ten seconds and return; progression should pick up where it paused. Stop and confirm all pieces fully illuminate and no board geometry, history, or export changes. Pair with a modern Lighthouse Controller and repeat each toy separately, noting the Remote view, timing differences and any unsupported wire payloads. In particular, do not interpret a desktop WebKit test as evidence that historical Safari or real cross-device animation is certified.

---

## Breathing and Nest Cycle physical older-Safari acceptance (List 1 step 7; pending)

Record actual device model, Safari/iOS version and deployed revision. Open Dilapidated Lighthouse with three independent upright pieces of different sizes. Turn on Breathing. Each must pulse softly between near-black (about 3.5%) and full illumination, with Small taking approximately 2.5 seconds, Medium 3.6 seconds and Large 5 seconds per cycle. Hide the Safari tab or press Home for 10 seconds, return and confirm the animation does not jump forward or exhaust power in the background. Stop Breathing and confirm every piece is fully lit. Next, import or create a nest containing Large, Medium and Small upright pieces, with one separate ungrouped piece and an independent Stack. Turn on Nest Cycle. The lit nest member must rotate Large → Medium → Small every approximately 580 milliseconds while the other two nest members remain near 2.5% brightness; ungrouped pieces and Stack members must remain at full brightness. Turn the toy off, export the board and compare the geometry/structures to the pre-test export. Test the controls while Remote input is locked, and a second device with modern Lighthouse paired, recording whether the projected toy is visible and noting that clock-phase alignment is not yet certified. Observe stutter, flicker, memory pressure, Safari suspension or a blank screen. Desktop Chromium/WebKit and Node tests are only preliminary regression evidence; actual hardware compatibility is still unknown.

---

## Safari viewport resize interrupts active gesture (List 1 steps 3–5, 8–9; pending physical hardware)

On a genuine older iPad using Dilapidated Lighthouse, export a board with a visibly centered pyramid and record the model, Safari/system version and published revision. Begin dragging the pyramid but, while holding it, change the device orientation or expose/hide Safari chrome so the viewport changes; then release. The piece must revert to its pre-drag physical position, with no added Undo entry, and no late movement. Repeat with an active two-finger board pan and two-finger pyramid rotation. Check that exported element positions (millimeters) before/after are identical. Pair a modern Remote Controller or Display and repeat: neither device may see a half-dragged, uncommitted pose during or after the resize. Finish a normal new drag to verify controls remain responsive. Desktop WebKit simulation is only software regression evidence, not old Safari certification.

---

## Remote Red Sweep illuminated-board acceptance (List 1 steps 7–8; pending physical tests)

On a genuine older iPad running Dilapidated Lighthouse, record device model, system/Safari version and published revision; connect it as a Remote Display to a modern Lighthouse Controller. Place one luminous upright pyramid near the middle of the display and a second at least 25 mm above it, then start Red Sweep on the Controller. Watch the iPad and Controller side by side: while the red scanline crosses a pyramid's rotated physical footprint it must be fully illuminated; outside the scanline, it must dim to approximately 3.5% brightness. Check both sweep directions, change sweep speed, and stop the sweep: both pyramids must recover full illumination, and their saved coordinates and colors must remain unchanged. Repeat with one flat, rotated pyramid, then with a separate local sweep active on the iPad. Record any mismatched lighting, stutter or lingering dimness. This test requires real paired devices; automated Chromium/WebKit simulations do not certify old Safari or interoperable Remote negotiation.

---

## Dice Bubble suspension and two-finger gesture test (List 1 steps 4, 7, 9; proposed December 10, 2026)

On a genuine older iPad, record model, iOS and Safari versions and the deployed revision before starting. Open Dilapidated Lighthouse with two pyramids, show Dice Bubble, select three dice and tap Roll. While its faces are changing, switch to a different Safari tab or press Home for at least ten seconds. Return: the bubble must not jump through many results while hidden; its remaining visible animation finishes and the Roll control becomes usable. Repeat by navigating away and back (Safari back-forward cache). Repeat with a roll in progress and close the bubble while hidden if the browser permits restoring its tab: reopening must not resurrect the abandoned roll. Export the board before and after and confirm no pyramid changes.

Record the bubble's initial screen position, then drag its header by 3 cm with one finger. A normal release must retain that position after reload. Start another one-finger drag, add a second finger anywhere on the screen, then move and release both. **The entire interrupted drag must roll back to the position before that drag began**, without changing the saved location, jumping to the other finger or affecting board pieces. Repeat with a touch cancellation (for example, an interrupted system gesture), Safari tab switch, app switch, blur, and device rotation mid-drag. After returning, moving a finger without a fresh touchstart must not move the bubble; a new intentional drag must still work. Check that a touch followed by Safari's compatibility mouse events does not cause a second movement. Repeat three times, reload and verify that only deliberately completed drags persisted. On a paired Remote display verify the read-only dice projection remains stable during a hidden-page interval. Log unexpected movement, lost results, saved positions, storage warnings or sluggish paint. Desktop WebKit automation cannot pass this physical check.

---

## Light Lottery blackout, winner burst and restore (physical iPad test pending)

On a real older iPad, record its model, operating system and Safari versions. Create or import three widely separated luminous pyramids, including a flat piece, and export the board as a baseline. Start Light Lottery and record a screen video with the whole board visible.

1. All pieces should first go dark for approximately 120 milliseconds. During the subsequent approximately 3-to-10-second contestant chase, only one piece should glow at a time; the lit choice should change about every 120 milliseconds without immediately repeating when multiple pieces exist.
2. Just before the winner appears, **all** pieces should go dark for approximately 240 milliseconds. The winning piece must then light up and show a ring expanding for approximately 840 milliseconds, while losers stay dark.
3. Once the ring vanishes, the losing pyramids should **gradually** brighten for approximately 1296 milliseconds, rather than switching on simultaneously. The winner should remain bright. Check this under normal and full/wall illumination; selected outlines must remain usable.
4. Repeat with Red Sweep active. While the Lottery is choosing or revealing, Sweep must not override Lottery's illumination. Hide Safari mid-Lottery for 20 seconds and restore it: animation should resume without jumping to a winner. Test Stop Lottery during the chase, burst and restoration. If a second Dilapidated peer is available, confirm the remote projected winner and fade; record any difference with a modern Lighthouse peer rather than asserting interoperability.
5. Export again and compare every element's identifier, size, pose, position, heading, illumination and structure membership against baseline. No toy animation should modify or add Undo history. Record diagnostic paint times, dropped frames, errors, any forced reload and before/after files.

The source and desktop Chromium/WebKit tests do not constitute physical compatibility evidence.

---

## Red Sweep return stroke and pyramid lighting (actual older Safari; pending)

On a real older iPad, identify the exact hardware, operating system and Safari version. Export a board containing at least three separated pyramids at different vertical positions, including a rotated flat triangle and an upright pyramid, then run **Red Sweep** with a two-second cycle.

1. Observe the red line travel top to bottom during the first second and **bottom to top during the second**, continuously reversing at the bottom and beginning a new descent at the top. There must be no sudden teleport from bottom to top.
2. Check that a pyramid glows normally whenever its **rotated footprint intersects** the red line and is barely luminous (approximately 3.5% opacity) otherwise. The selected piece's outline must remain visible. Compare a rotated flat triangular tip and an upright piece at the same screen height; selection and Undo must remain usable.
3. Change the cycle from two to four seconds while it is returning upward. The line must retain its current position and direction without jumping. Hide Safari, leave it hidden at least 20 seconds, then return: the toy should resume its phase instead of consuming the hidden interval.
4. If a real modern Lighthouse Remote peer is available, check the transmitted sweep line moves in the same direction as the local line and does not edit the peer's board. Stop Red Sweep and verify normal lighting returns and no pyramid geometry/history has changed.

Record a short clip of the turning point and lighting, the device's versions, and exports before and after. Desktop Chromium/WebKit automated tests are **not** evidence of historical iPad compatibility.

---

## Empty Zendo difficulty selection (actual older Safari; pending)

1. On a genuine older iPad, export the current board, turn on Zendo Stones, open Rule cards and select a rule with Easy enabled. Uncheck **Easy** and leave all five difficulty boxes empty. Confirm the eligible count is zero, Next is disabled and the secret rule is cleared. Export: `tableData.zendoDifficulties` must be exactly `[]`, `zendoRuleIndex` must be `-1`, and `zendoRuleVisible` must be `false`.
2. Reload the page and reopen the Zendo panel. No difficulty box should be checked and no secret rule should appear. Check Medium: a compatible Medium card should be selected automatically. Switch between Classic and Zendo 2.0 and ensure the displayed rule never uses size or pips in Zendo 2.0. Repeat with all difficulties unchecked after this transition.
3. Import a board with `zendoDifficulties: []`, `zendoRuleIndex: 121` and `zendoRuleVisible: true`. The out-of-filter secret must never appear or be revealable. Export again to confirm intentionally imported metadata is preserved until a deliberate rule change. Verify a genuinely old file that lacks `zendoDifficulties` still defaults to Easy.

Capture before/after exported board data, iPad model, operating-system and Safari versions, and any gesture, persistence or rendering failure. Node and desktop WebKit checks do **not** establish physical compatibility.

---

## Atomic command boundaries during incomplete gestures (older-iPad test pending)

On an actual older iPad, place one Small pyramid at board center and export its coordinates. Start dragging it sideways about 30 pixels **without lifting the dragging finger**; with another finger press **Cycle size** in the menu. Release the original finger. The pyramid must now be Medium at the original coordinates, not at the temporary dragged coordinates; **one Undo** must restore Small and the untouched position. Redo must reproduce only the size change. Repeat with **Rotate Right** and confirm the same single-Undo semantics. If selection disappears during cancellation, report that separately.

Next start a two-finger pan of an otherwise unchanged board. While fingers are still touching, change the grid through the menu; then lift both fingers. The grid change should persist, but the unfinished pan must not. One Undo should restore the previous grid and origin. Repeat with a Zendo stone or rule edit during a tentative pyramid drag if those controls are available, and with a file import initiated during a tentative drag. The command should apply to the coherent original board, never to midgesture geometry. Capture before/after board exports, device model, operating system/Safari version, and which event sequence reproduced the result. This is **not yet physically verified**.

---

## Stable structure identifiers during manual expansion (physical test pending)

On a genuine older iPad, import a board with a named two-piece stack, IDs `stable-1` and `stable-2`, group ID `stable-group`, with one member offset 80 mm. Place a third ungrouped pyramid on the offset member. Select the original anchor and press Stack. Export the board and confirm three members but **the exact same group ID**, rather than a newly generated structure. One Undo must restore the original pair, identifier and physical coordinates. Next import a lone selected piece overlapping a pre-existing two-piece stack, with the stack member center about 15 mm from the selected piece; press Stack and confirm that the *target* stack ID is retained. Finally import a previously relabeled stack-to-nest of two solid blocks of identical size, then press Nest without changing it. No geometry, structure kind or Undo state should change, and the interface should identify it as already nested. Capture the before/after exports, Safari/iOS version and device model. Modern desktop WebKit tests are insufficient for older-device acceptance.

---

## Repeated New and intervening physical keyboard actions (older-iPad acceptance pending)

On an actual older Safari iPad, export a one-piece board, choose New/Clear, then choose New/Clear again. Undo exactly once: the original pyramid, coordinates, title and persisted options must return without a second empty Undo step. Repeat while the board has a nondefault title or an underlay, and confirm New still records the genuine metadata change. With a physical keyboard, tap a small pyramid once, press Right Arrow to nudge, then tap the same piece within 400 milliseconds. It must only select, not resize or delete. Repeat with `]` rotation. Confirm a real double-tap still resizes and that one Undo undoes each intentional action. Record exported JSON, device model, iOS/Safari version and any keyboard-induced page movement. Current Chromium/WebKit automation cannot certify historical Safari hardware.

---

## Adjacent tap identity and repeated structure actions (older-Safari physical acceptance pending)

Use an actual older iPad, not a desktop WebKit emulation. On the Dilapidated board, make two small upright pyramids adjacent without overlapping, separated by roughly 15 mm center to center. Tap near the right edge of the left pyramid, then within 400 milliseconds tap near the left edge of the right pyramid, keeping tap positions within 35 logical screen pixels. The second pyramid **must select without changing size**. Tap the right pyramid again quickly; only that pyramid must enlarge, and one Undo must restore its original size. Repeat first tapping blank canvas just outside the footprint, then a nearby spot inside a pyramid; the nearby piece must select, not resize or disappear. Confirm a true double-tap on empty canvas still creates a piece.

Also try tapping one pyramid, clicking Size immediately, and tapping that same pyramid again within 400 milliseconds. Only the explicit Size command must change it. On a blank board, tap blank space near (but outside) the center, press Add once, then tap nearby blank space within 400 milliseconds: there must be exactly one new piece, not two.

Next, import a two-member nest with distinct sizes and record the exported member IDs, group ID, positions and headings. Press Nest again without adding another piece. Export: every recorded value must be identical; Undo must return to the board before the import, not an invented intermediate state. Repeat with a two-member stack whose members intentionally have different coordinates; pressing Stack again must not move either member or change the group ID. Finally, overlap a third piece with the same stack, press Stack and confirm the new piece joins the structure and Undo reverses the regrouping.

Record iPad model, iOS/Safari version, calibration (logical pixels/mm), video of the taps, before/after JSON and whether other long-session interactions still function. The existing Chromium/WebKit and JavaScript regressions are provisional until this physical acceptance is completed.

---

## Active-gesture replacement and Remote Snap lock (hardware pending)

On a real older iPad, import a board with a single upright small pyramid. Begin dragging it with a finger while a paired Controller causes an authoritative replacement board to arrive, then finish the original gesture. The replacement pyramid must remain unmodified; no phantom Undo entry or error should appear. Repeat by starting a drag and pressing Clear from another input (if practical) and by disconnecting Remote mid-drag. Clear must produce an empty board, and one Undo must recover the exact original pose. A canceled or disconnected drag must never commit a partial move. Also import a different named or file-based board during an unfinished drag; one Undo must restore the original board's exact pose from before that drag, not the temporary position under the finger.

Pair as Controller without yet receiving the Display seed. Tap Snap and verify its on/off text and saved board state do not change. Repeat with a Table Display whose input has been locked by the Controller. After granting edit permission, Snap must toggle normally. Capture before/after board exports and note device model, operating system, Safari version and pairing behavior. Chromium/WebKit automation is not evidence of older-Safari hardware compatibility.

---

## Board replacement double-tap isolation (physical older Safari pending)

On a genuine older iPad with the lightweight board, create a small pyramid, enlarge it to medium, then tap it once and immediately press Undo (within 400 milliseconds). Tap the restored small pyramid once: it must select without resizing or deleting. Repeat with Redo and with an existing named board. Also select a small pyramid once, then choose New/Clear and tap blank canvas once; the first tap must not create a new pyramid. Finally, with two real Remote devices paired, select an old pyramid once immediately before the Display receives a replacement authoritative board/seed, then tap the new board's pyramid once; verify its size and identifier remain unchanged. Record exports and actual device/browser versions. Node regressions are not a substitute for this test.

---


## Imported offset stack: keyboard and rotation-control test (hardware pending)

On a real iPad with physical keyboard support, import an explicit two-member stack containing one small upright block at the center and another 80 mm to its right at a 45-degree heading. Select the centered block. Press the right-arrow key once. Only the centered block should move by 1 mm; the group must dissolve, with the distant member unchanged. Undo once: the exact group identifier, both positions and both headings must return. Repeat with the right bracket (`]`) rotation key and with the visible Rotate Right button; the distant block must not rotate. On an aligned pair, the same actions must preserve the group and transform both members. Record the device, Safari and operating system versions, and before/after exports. These steps have not been physically verified.

---


## Public deployment identity check (no physical hardware required)

The active GitHub Pages deployment publishes `/LightHouse/dilapidated/revision.txt` with the full Git commit hash. The deployment workflow must fetch this exact file after uploading and reject a mismatch to the workflow's commit, even if the board HTML and JavaScript files are present from a previous release. This verifies static publication identity only; it does not establish playable interaction on a historical iPad.

---


## Imported-board tap isolation (physical Safari hardware pending)

On a genuine older iPad, tap a small pyramid once, then immediately import a different board containing a small pyramid at the same screen location. Tap the new pyramid once within 400 milliseconds of the old tap. Its size and exported piece data must not change; it should only be selected. Repeat by re-importing the identical board and tapping once immediately; the piece must still not resize or disappear. Undo must not acquire an invisible piece edit. Record the device model, operating system, Safari version and exported boards. The Node and current Chromium/WebKit checks do not prove this on historical hardware.

---

## Misaligned structure gesture acceptance (physical Safari hardware, pending)

1. On a genuine older iPad, first export a backup. Import a modern board with two explicitly grouped upright blocks 80 millimeters apart and with headings of 0 and 45 degrees. Confirm both remain in one stack and that simply tapping the first piece preserves that stack.
2. Drag only the first block by approximately 10 millimeters. The other block must neither move nor turn, and the group must dissolve. Undo must recover the exact coordinates, headings and structure identifier; Redo must separate again.
3. Repeat with Shift-drag rotation using a mouse if supported and with two-finger rotation using touch. Only the touched block should turn, the distant member should remain unchanged, and Undo must restore the original grouping.
4. During a drag, send a genuine touch cancellation or background the page. The in-progress split and movement must roll back; no partially separated group may remain in autosave or Remote.
5. Import two upright pyramids in the same nest at the same physical position and heading. Drag or rotate one; both must transform together, and the original nest must persist. Repeat with a flat member in an explicitly imported stack: its transformation should dissolve the non-aligned group.
6. Record iPad model, operating system and Safari version, an exported before/after board, physical ruler measurements, actual screen lighting and any interruptions or memory reloads. Automated Chromium/WebKit tests cannot establish historical Safari hardware compatibility.

---

## Stack-to-nest relabel and edit acceptance on physical devices (pending)

On an actual older Safari iPad, import a modern Lighthouse board containing two solid blocks of the same size explicitly grouped into a stack. Select a block and switch the group to a nest; verify both pieces retain their positions and headings, the export retains the same member identifiers with `kind: "nest"`, and Undo restores `stack` without movement. Repeat with an imported stack whose member positions and headings differ, and compare all coordinates before and after the toggle. Change one member's size and illumination and verify both remain in the explicitly named group; Undo each change. Finally tip one member; only the tipped element should detach and a remaining singleton group must be removed. Undo must restore the original group. Record actual model, operating system and browser versions, export files and any unexpected page reloads.

---

## Encrypted Remote reconnect epoch and stale-message acceptance (hardware pending)

Pair a real older iPad (record model, iOS and Safari versions) to a second device with a stable network, first as Controller, then as Table Display. Save/export the starting board. Have the Controller drag, rotate, Undo and Redo several distinct pyramids while briefly disabling its Wi-Fi or backgrounding Safari, then restore connectivity. Reconnect if needed and wait for a fresh authoritative Display seed. **The old updates must never reappear after the fresh seed**, and the final Display board must match the intended current board. Repeat with two lightweight peers and with one modern Lighthouse peer, recording any protocol incompatibility rather than marking it passed.

With both peers connected, interrupt the network while receiving repeated board and control updates. Verify that a new session can pair and send fresh presence/board messages without remaining stuck at 'connecting', and that obsolete peer callbacks cannot disconnect a newly paired session. Wait ten minutes, checking diagnostics for errors and memory/paint times; export the final board and compare its identifiers, groups, positions and Undo state. The source-level tests simulate deferred encryption/decryption; they do not prove real Safari crypto timing or physical device compatibility.

---

## Legacy group integrity and modern structure parity (not yet tested on hardware)

On an actual Safari 9/12 iPad, export a working board and named-board catalogue first. Import a historical local backup with two members of the same group and compatible nest kinds, then export to modern `lighthouse-board` JSON and verify member identifiers and Undo. Next import two deliberately malformed local backups: one with an orphaned single-member group, one with members sharing a group identifier but disagreeing about `nest` versus `stack`. Both must refuse without changing the working board, Undo history or saved-board catalogue.

Modern Lighthouse currently permits relabeling an arbitrary stack as a nest, including solid, flat or duplicate-size pieces. Create one such structure using the modern edition, export it, and import into Dilapidated. **It must be preserved, not rejected or normalized.** Confirm exact piece kinds, sizes, poses and structure membership on re-export, and confirm moving/Undo does not detach the pieces unexpectedly. Also verify Remote state rejects a structure with an unknown member, without altering the existing board. Record actual device/browser versions, any reload, rendering differences, and the results. Automated Node and desktop WebKit/Chromium tests do not establish historical iPad compatibility## Encrypted Remote packet ordering on older Safari (physical test pending)

Use an iPad 2 with Safari on iOS 9.3.5, then an iPad mini 2 with iOS 12; record model, browser version, network and orientation. Pair each in turn as a Dilapidated Controller to a second device acting as Table Display. Add three pyramids and perform, in rapid succession, a piece movement, rotation, Undo and Redo. Confirm the Display receives the *final intended board* in order, not a stale intermediate pose. Reverse the roles and repeat with the real modern Lighthouse Remote peer. This exercises actual encrypted message transport and Safari's WebSocket/Blob behavior, unlike Node's deferred-FileReader test.

While the older iPad is receiving rapid Remote updates, briefly background and restore Safari, then repeat several piece moves. Confirm the Table catches up, the Controller has not silently retained a stale paired state after any network or reader failure, and a fresh authoritative seed precedes renewed Controller edits. This physical scenario may or may not trigger FileReader aborts: record observable diagnostics rather than claiming to have generated an abort.

With two devices still paired, rapidly toggle Table input lock, pyramid visibility and selected-piece ripple controls; verify the last command wins and no earlier command reappears. Turn Wi-Fi off for 30 seconds while sending changes; restore Wi-Fi, confirm automatic reconnection and authoritative board reseeding, and confirm no duplicate or stale edits are replayed. Use Diagnostics before/after at least 10 minutes of activity to record memory, paint times and runtime errors. Explicitly note any failed cross-edition pairing: CI and desktop WebKit are *not* substitutes for this hardware protocol.

## Backgrounded Safari gesture rollback (not physically tested)

On an actual iPad running the oldest supported Safari, drag a pyramid at least 15 mm **without lifting your finger**, then use Home/the application switcher to background Safari. Return and lift the finger: the pyramid must be back at its original position, with no new Undo entry, no phantom size change, and no unfinished movement broadcast to a Remote peer. Repeat while rotating a nested pair with two fingers and while using a page-navigation gesture that triggers `pagehide`. Verify a fresh deliberate drag still works afterward and autosave exports the original coordinates. Note model, operating system, Safari version, whether the page reloaded, and whether the browser supplied `touchcancel`, `blur`, `visibilitychange` or `pagehide` (if diagnostics allow). The regression suite dispatches browser events but cannot establish which events physical iOS 9 sends.

## Two-finger touch targeting and blank-space pan (not physically tested)

On a real iPad (first iPad 2 with iOS 9.3.5 if the page loads, then iPad mini 2 with iOS 12), record model, Safari version and orientation. Add two Small upright pyramids at least 40 mm apart. Select the left pyramid with a single tap, then choose **Two-finger: rotate**. Start the next gesture with one finger centered on the **right** pyramid, place the second finger, and turn approximately 90 degrees. Only the right pyramid should rotate. Release both fingers; verify one Undo returns the right pyramid, and Redo restores it. Repeat bringing both fingers down at nearly the same time, and with a nested pair.

With the right pyramid still selected and rotate mode active, put both fingers **on blank board space**, move them 20 mm together, and release. The whole board must pan; neither pyramid should rotate or change physical position relative to the board. Undo must reverse that pan. In **move + rotate** mode, similarly touch the left pyramid and move it 15 mm while rotating 90 degrees: the prior selection must remain untouched. Interrupt an active transform using Safari's system gesture or an orientation change; the board must roll back without a phantom resize or unwanted Undo action.

Compare exports before and after each pan: the pyramids' mutual distances and headings should stay fixed, while their absolute positions on the physical screen may shift with the panned viewport. Record ruler error, touch responsiveness, false selection, accidental changes to the wrong pyramid, and whether a previously selected group interferes. Desktop Chromium/WebKit tests simulate touch events; they **cannot** establish real digitizer or older-Safari compatibility.

## Completed gesture delivery to Remote (not physically tested)

On two real devices (note model, operating-system build and Safari versions), open Dilapidated Lighthouse as Controller and modern Lighthouse as Table Display. Pair using a new code, wait for the authoritative Display board, and verify editing is unlocked. Drag a Small pyramid 20 mm: after releasing the finger, the Display should show its new physical position. Rotate it through 90 degrees with two fingers and verify heading and piece location. Change to two-finger move-and-rotate, transform a nested pair, and check the Display. Pan the Controller board and check whether the shared physical coordinates change as intended. Repeat with a lightweight Table Display to distinguish protocol problems from modern interoperation. Verify that Undo/Redo reverse each transmitted change and that exported boards agree. During a long drag, trigger a true touch cancellation or switch away from Safari; the peer must not receive an intermediate location. A stationary tap or brief two-finger touch must not send an edit. Record pairing latency, any messages dropped, gesture endpoints and physical ruler discrepancy. Automated board callback tests verify commit hooks only, not Web Crypto, transport, device performance or actual interoperability.

## Rapid tap after another gesture (not physically tested)

On an actual older Safari touch device, tap one Small upright pyramid once, drag it roughly 5 mm, then immediately tap it once at its new location (well within 400 ms). The tap must only select; it must not grow to Medium. Repeat after a two-finger pan, after a tip/stand gesture, and after Safari loses focus or cancels a touch during a drag. Test a Large pyramid too: the following single tap must not delete it. Verify two deliberate stationary taps within 400 ms still cycle size normally and Undo restores the last genuine board edit. Record model, Safari version, lost touch events and visual selection feedback.

## Hollow pyramid compositing versus modern Lighthouse (not physically tested)

With a real device displaying calibrated Dilapidated Lighthouse, place a solid Large upright pyramid and a wall-only Small upright pyramid exactly on top of it, with Small drawn above Large. The luminous Large must remain visible through Small's unlit center; Small's four walls must be 3.175 mm thick. Repeat with Medium, three nested wall-only sizes, a solid member moved beneath an already visible wall, and an overlapping underlay. Compare the same ordered board on modern Lighthouse and check that Undo, export, and reimport preserve member order and illumination. Photograph or record the actual screen and measure the 50 mm reference before judging wall thickness; note device, orientation, browser version and any lost inner light. The automated drawing test checks retained canvas pixels indirectly via absence of a black cutout, not physical luminance.

## Geometry broad-phase hardware acceptance (not physically tested)

On an older physical iPad, enable Pushing and load a board with 260 widely separated pieces plus two solid pyramids close enough to touch (one rotated 37 degrees). Drag the first pyramid into the second and observe that only the contact piece moves; Undo must restore both. Repeat with a flat wedge, rotated rectangles, valid wall-only nesting, and a chain of three touching pieces. Compare the pre- and post-update movement and selection precision, especially touches near the rotated triangle edge, and use Board performance diagnostics to record the geometry broad-phase rejects, narrow-phase checks, hit-test rejects, mean paint time and recent paint p95. Record device model, Safari version and any long stalls. The tests only prove operation-count reduction and preserve the existing narrow-phase decision; they do not establish actual older-iPad speed or compatibility.

## Asynchronous local file import on older Safari (not physically tested)

On a real older iPad, export a board containing several pyramids and a distinctive title. In Dilapidated Lighthouse, select a different valid board JSON file using **Open local file**, preferably near the 1 MiB limit; while the file is still being read, move or add a pyramid. The pending read must not replace the edited board: the import status must explain that the board changed and ask for another selection. Confirm Undo still restores the pre-edit board and that the prior autosave remains intact. Repeat by choosing file A followed immediately by file B: if A finishes after B, only B may be imported and its success status must not be overwritten by A's completion or failure. Repeat while pairing and disconnecting Remote during a read: the old file must not turn into a new authoritative board or a Controller proposal. Finally select an oversized file during another pending read; neither should replace the current board. Record device model, operating system, browser version, board titles, file sizes, sequence of actions and whether an old callback overwrote state. The deterministic tests simulate delayed callbacks; real Safari scheduling is not yet verified.

## Calibration must not move portable pieces (not physically tested)

Place several pyramids at different physical coordinates, including one far from the center; export JSON and record each `position.xMm/yMm`. Using a ruler, adjust the numeric calibration, fine slider and iPad 2 preset (on a device where the preset is appropriate), then return to the measured calibration. Re-export after each change: pyramid millimeter coordinates, headings and group membership must be unchanged within 0.1 mm; only the on-screen pixel scale should change. After changing calibration, reload an earlier autosave and named board recorded at the prior scale and confirm physical positions, title, underlay and Undo/Redo. Repeat after rotation, Safari toolbar resizing and Remote disconnection. On actual hardware record model, operating system, Safari version, original and new pixels per millimeter, measured 50 mm ruler length, exported coordinate differences and any visual jumps. Do not infer real-device correctness from modern WebKit tests.

## Physical-origin stability during rotation, Safari toolbars and reload (not physically tested)

On a real iPad, import or create a board containing at least one pyramid near each of four edges, including a measured wall-only small pyramid and a tipped piece. Export the portable board JSON and record each `position.xMm` and `position.yMm` and its heading before changing the screen. Rotate portrait to landscape and back, open/close Safari chrome (if supported), and resize any available split view. At each step, export again: every pyramid's physical millimeter coordinates and heading must remain constant within rounding tolerance (0.1 mm), without jumping relative to the ruler/underlay or changing its orientation. Drag one pyramid and verify only that piece or its intentional structure moves. Save an autosave in portrait; close the tab, reopen in landscape, and confirm the portable coordinates and board content stay unchanged. Repeat with Undo/Redo, and with a named board. A pre-fix legacy autosave without viewport metadata should still open, but cannot guarantee preservation of the previously unknown viewport origin. Record actual model, iOS version, Safari version, canvas dimensions, pixel ratio, measured ruler discrepancy and any unintentional shift. Automated modern WebKit does not constitute this physical acceptance.

# Dilapidated Lighthouse: physical older-device acceptance

## Multiple Controller and third-participant safety (not physically tested)

Use a genuine lightweight Table Display and lightweight Controller paired with the same six-character code; verify the authoritative board has seeded. On a third physical device, attempt to connect as another Controller with that code. If the lightweight session sees a third party, or a modern Lighthouse Display switches into its multi-controller mode and sends the authenticated announcement, the lightweight device must disconnect safely with a visible Multiple Remote Controllers warning. No stale Controller proposals, toy broadcasts or unintended board edits may occur after the warning. Confirm local board and named saves survive unchanged, local controls are restored after disconnect, and the former pairing code no longer authorizes this instance. Reconnect using a new code and verify normal two-device editing resumes. Repeat with lightweight device as Display and modern Controller(s). Record all three device models, browser versions, relay conditions and observed behavior. This explicitly tests safe refusal, not support for modern multi-controller editing.

## Stalled Remote relay connection recovery (not physically tested)

On two physical devices, pair a lightweight Table Display with a lightweight Controller. Verify initial synchronized board and visual toy sharing; then interrupt the network at the access point without closing either Safari tab (prefer a router rule that blackholes established WebSocket packets, rather than simply turning Wi-Fi off). A browser that retains an apparently open socket should retire it after the next keepalive plus a 15-second unanswered PINGRESP deadline, restore its waiting/reconnecting status, and never authorize Controller edits while unsynchronized. Restore the network, verify automatic reconnect, a fresh authoritative board seed, and no stale toy frames. Repeat while the broker handshake is deliberately held open before SUBACK: the 15-second handshake deadline should force recovery. Repeat five cycles, checking that timers, CPU load and memory do not accumulate. Record actual device model, Safari version, network conditions, observed timing, connectivity and board state. Automated relay tests do not establish real-device behavior.

## Controller recovery from a missing initial board seed (not physically tested)

Connect two genuine devices through the relay, with Dilapidated Lighthouse as Controller and the other device as Table Display. Record device models, operating systems, browser versions and code-free connection timestamps. Until the Display's authoritative seed is accepted, Controller gestures, Undo and file import must remain locked. If the first seed packet is lost, the Controller must re-request it about every 2.5 seconds while connected; it must **not** send its stale local board as a proposal. A controlled development relay that drops the first seed packet is preferable to attempting to time a Wi-Fi interruption. Once a valid Display seed arrives, verify immediate unlock, identical boards, and no continuing hello traffic. Delay a second seed response until after a local Controller edit: it must not erase that edit; an ordinary subsequent Display `state` must still update the Controller. A malformed seed must leave the Controller locked and requesting. Repeat after a lost connection, re-pairing, and explicit Disconnect. Confirm retry timers stop on disconnect and no offline edits overwrite the Display. Then reverse roles. None of this has yet been verified against physical older Safari; the deterministic mock-relay test only validates the local handshake behavior.


## Toy message ordering during relay disruption (not physically tested)

With a paired lightweight Controller and Table Display, run both a ten-second Turn Timer and Red Sweep. Generate rapid successive toy changes, roll several sets of dice, then stop the toys. Intentionally interrupt and resume Wi-Fi during an active timer, allowing queued messages to catch up. The receiving screen must not jump backward to an older timer value or resurrect an already cleared toy after a newer frame has arrived. Repeat in the reverse direction, then disconnect and reconnect to obtain a fresh authoritative seed: new frames must display even though their sequence starts again at one. Test a modern Controller separately; legacy frames without lightweight sequence numbers remain compatible but do not receive strict ordering guarantees. Observe the actual device, operating system, Safari version, visual latency, dropped frames, and any memory-related reloads; network simulation and automated WebKit checks do not substitute for physical evidence.


**Status: NOT TESTED on target older iPads.** Browser automation in current Chromium and WebKit does not establish compatibility with Safari 9, 12 or 15. Record the actual device model, iOS version, Safari version, orientation and date for each run; do not interpret missing evidence as a pass.

## Bidirectional lightweight toy projections (not physically tested)

On two physical devices, open the published Dilapidated Lighthouse board on both. Pair one as **Table Display** and the other as **Controller**. After the Controller receives the authoritative board, start a ten-second Turn Timer and a Red Sweep on the **Table Display**, not the Controller. Both effects must appear locally on Display and remotely on Controller, without a saved-board or Undo-history change. Stop the timer/sweep on Display and verify both disappear on Controller. Open Dice Bubble on Display, select D20 and Color, roll, and compare exact face values on Controller's separate **Remote Dice Bubble (read-only)**. Close Display's Dice Bubble; verify the remote display vanishes without changing Controller's local dice preferences or current roll. Try Light Lottery with several pyramids and compare its selected piece and winner animation. Repeat with toys going in the opposite direction from Controller to Display and while both independently run different local toys. The receiving overlay must never overwrite the receiver's local toys or board. Unplug Wi-Fi on each side in turn; after reconnection and an authoritative seed, new toy snapshots must resume without stale overlays. Also check disconnect, reload, portrait/landscape orientation, and ten minutes of continuous use. Record device model, operating system, Safari version, latency, stalls and unexpected reloads. Browser tests do not constitute physical acceptance.

## Read-only Remote Dice Bubble acceptance (not physically tested)

With two real devices running Dilapidated Lighthouse, pair one as Controller and the other as Table Display; wait for the authoritative seed before rolling. Show Dice Bubble on the Controller, choose D20, Color and Fate dice, and roll repeatedly. Verify that the Display shows a separate **Remote Dice Bubble (read-only)** with matching faces, that its local Dice Bubble preferences and roll results stay unchanged, and that no local or remote board file or Undo history changes. Close the Controller Dice Bubble; the remote overlay must disappear. Repeat after changing die kinds, interrupting Wi-Fi and reconnecting, switching session roles via Disconnect/Connect, and resizing/rotating the display. If the Display also has its own Dice Bubble open, both local and remote palettes must remain distinguishable. Modern Lighthouse may not send the lightweight die-face schema; unsupported modern dice projections should be ignored without suppressing timers or Red Sweep. Record actual models, operating systems, Safari versions, result mismatches, missing rolls, repaint times and ten-minute stability. No prior browser automation establishes older-iPad compatibility.

## Smoke tests

1. Open `https://udeudeude.github.io/LightHouse/dilapidated/` and note Canvas, Web Storage and JavaScript support. Then open `https://udeudeude.github.io/LightHouse/dilapidated/board.html`. Ensure each loads, remains responsive, and produces no blank screen or abrupt reload.
2. Adjust the 50 mm white ruler line against a physical ruler using the fine calibration slider, then place a real Large upright pyramid on its 25.4 mm white footprint. Reload and reopen a different saved board to confirm the measured calibration persists. Check all three sizes in portrait and landscape; write down manually chosen pixels per millimeter.
3. Trace a complete one-finger circle around an upright pyramid, starting and ending on empty board space; it should toggle full/outline illumination, and Undo must restore the original state. A straight open swipe should not toggle anything. Then add three pyramids and one each of Wedge and Block. Drag, tap, double-tap, rotate, and change light. Choose **One-finger: tip / stand**; swipe from inside an upright piece across its edge and check its sideways resting position. Swipe the flat piece across its short base edge to stand it. Try all four directions and both wedge resting faces; Undo after each. Switch back to **One-finger: move** before testing normal dragging. For natural nesting, move a wall-only Small upright pyramid over a wall-only Large; both should align without manual nesting, and Undo should separate them. With pushing enabled, move a solid Small into a solid Large, then into a wall-only Large: the Large should visibly move during the drag rather than overlap. Next nest a wall-only Medium with a wall-only Large, then push an additional wall-only Medium into it: the existing pair must translate together rather than absorbing a duplicate size. Repeat with a wall-only Small and verify all three sizes join a valid nest; repeat with a solid member and verify no automatic nest occurs. Push a line of three solid pieces to check contact propagation, then Undo and Redo each configuration. Separately nest two pieces, enable Entropy Delete and wait for it to remove one: the survivor must have no phantom group, and Undo must restore the pair and its nest. Wedges and flat pieces must also push instead of nesting. Undo and Redo both moves. Finally detach, enable snapping, and verify no gestures are lost to browser scrolling.
4. Change underlays, especially Infinite Hex, Martian Chess, The Wheel, Sandships, Martian Backgammon, and World War 5. Confirm legible drawings and piece snapping. Compare the same board in modern Lighthouse, without assuming the old version is visually identical.
5. Name and save a board; refresh; open it; Undo/Redo; create a new board and restore previous autosave. Export JSON, reopen it with the file picker if available, or use the paste-JSON fallback. Confirm the original board stays intact after intentionally importing malformed JSON.
   To test storage recovery safely, first export the board. In Safari developer tools or on a disposable test profile, replace only the `dilapidated-lighthouse-v1` localStorage value with malformed JSON and refresh. Confirm the recovery panel appears and the bad value remains untouched. Restore the previous autosave; separately try copying the damaged data and archiving it before starting empty. Simulate denied storage writes if developer tools permit, and confirm the visible unsaved-changes warning. Do **not** corrupt a user's only saved board to run this test.
   To test damage to the **named-board catalogue** safely, first export every important board. On a disposable Safari profile, replace the `dilapidated-named-boards-v1` localStorage entry with truncated JSON, then use **Save named board**, **Open named board** and **Delete named board**. Each operation must refuse to change the damaged bytes, and an error must appear. **Copy saved-board archive** must show the raw data. Then use **Archive damaged saved-board list and reset**, confirm, and verify the original bytes are preserved under `dilapidated-named-boards-damaged-v1` before an empty list is created. A second damaged list must not overwrite an existing archive. Never run this experiment against your only copies of valuable boards.
6. Enable Zendo Stones. Add white, black and green stones; drag and double-tap to remove; Undo movement and deletion; refresh; export and reimport the board. Inspect relative positions in portrait and landscape. Repeat with a modern Lighthouse board that already contains Zendo stones. Open rule cards, select one from each difficulty and compare modern Lighthouse's matching rules. Switch to Zendo 2.0 and verify that size/pip-dependent rules are excluded. Hide a secret rule, refresh and verify its saved state.
7. Open Dice Bubble and test standard, D20, Fate and Treehouse dice. Add up to three dice, roll, remove one, move the floating palette with a finger, close and reopen it, and reload the page to confirm preferences persist without changing pyramid positions. Run Light Lottery on several pieces; check that the winner highlights and nothing is deleted. Run the adjustable Turn Timer, Red Sweep, and Entropy Delete; wait at least 35 seconds and confirm exactly one piece is removed with an undoable action. Stop each toy and confirm the device is no longer animating.
   With one pyramid on the board, start Turn Timer and Entropy Delete, then switch to another Safari tab or the Home screen for at least 65 seconds. Return and confirm the countdown resumes with nearly the original remaining time, no pyramid was deleted while hidden, and Entropy Delete only removes one piece after 30 seconds of resumed foreground operation plus its fade. Repeat using Safari Back then Forward if the page restores from its back-forward cache, and verify Stop disables animation. Record if iPad Safari reloads the page rather than restoring it; reload is a separate, expected limitation of background page eviction.\n8. Open **Board performance diagnostics** in the menu on a populated board. Copy the report with **Copy diagnostics** and record the device model, screen orientation, number of pieces, visible/offscreen counts, slowest and mean paint times, the 95th percentile of the last 120 paints, paints over 33/100 milliseconds, and any runtime error count. Heap usage is optional and may be unavailable in Safari. Pan a crowded board so most pieces are offscreen, check those pieces are not lost on saving or exporting, and recheck timings. Keep a populated board open for ten minutes in each orientation. Watch for stalls, overheating, unexpected reloads or data loss. Repeat with 50 footprints if ordinary play succeeds. Test a deliberately failing nonessential script in a disposable profile if developer tools are available; confirm that the exception appears in the diagnostic report and that only eight error messages are retained. Do not paste board contents into bug reports.
9. Open the existing modern/ and Abandoned Lighthouse URLs after using Dilapidated. Confirm separate board saves and no change in behavior.

10. **Experimental encrypted Remote Table Display (not yet physically verified):** First export the local board. On the actual older iPad, open the menu's Remote section. Record whether the browser supports Web Crypto; if unavailable, confirm a clear unsupported notice, no request to the relay, and no board changes. If supported, open modern Lighthouse as Controller on a second device, enter the same fresh six-character code in both, and verify pairing status. Check that the modern Controller initially receives the iPad's board, then add, move, rotate and delete one pyramid remotely, confirming that the iPad updates and Undo restores the prior state. Change a piece directly on the iPad and verify the Controller receives the authoritative state. Disconnect and reconnect; confirm no unintended board overwrite. Use two Controllers with the same code to test relay behavior (advanced controls and toys are NOT implemented in the lightweight edition). Test portrait/landscape and network interruption. Check saved-board integrity, and do not enter pairing codes into a shared diagnostic report. A green build cannot substitute for these two-device tests.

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

## Manual nesting and stacking acceptance (not yet tested)

On each physical older iPad, first export a backup. Add a Medium and Large wall-only upright pyramid, select the smaller and tap **Nest selected with overlapping**. Add a Small and repeat; all three should form a single rigid nest, with no unexpected piece movement or loss on Undo, Redo, save and reload. Repeat after constructing a two-piece nest first, ensuring the third joins without orphaning either original member. Now try two Mediums, a solid pyramid, a wedge and a block in turn: none may be manually nested as if hollow, and the board should give visible feedback without altering the save. For a valid stack, select two overlapping solid pieces of the same size and tap **Stack selected with overlapping**. They must acquire stack membership, move rigidly, support detachment, and round-trip through Undo/Redo and exported JSON. Also test a grouped member's Full / outline, Piece type, Upright / flat and Cycle size buttons. Any edit that makes a nest physically impossible should detach the edited piece without stranding a group ID, and Undo must restore the original nest. Rotate a nest with both toolbar arrows and confirm all members rotate together. Attempt to convert a stack containing duplicate-size blocks into a nest; it must be rejected visibly. These checks are pending physical Safari acceptance; modern-browser automation is not a substitute.

## Remote Controller view commands (new acceptance, unverified)

After a physical Remote pairing with modern Lighthouse as Controller, confirm the old iPad initially ignores local pyramid dragging and keyboard nudges while retaining access to its safety, export and disconnect controls. From the Controller enable `Table Display Shape Interaction`, drag a piece on the old iPad, and confirm the Controller observes the update. Disable again and confirm local canvas dragging is blocked. Toggle `Table Display Shapes Visible` off and back on while leaving the underlay intact. Toggle a ripple from the Controller between normal, dim and off, then `Turn Off All Ripples`. The lightweight edition presently draws steady amber indicators rather than modern animated ripple effects. Disconnect or interrupt the relay and verify that local input returns without removing pieces. Compare physical screen rendering, responsiveness and disconnection behavior with modern Lighthouse; these checks are not yet performed on an actual older device.

## Lightweight Controller role acceptance (unverified)

For the lightweight Controller role, after the Display has seeded the board, open the Controller's Remote panel. Confirm the Table input and Table pyramids buttons reflect the Display's acknowledged state (not speculative local toggles). Disable Table input and verify dragging and keyboard edits cannot change the Display; enable it and verify they can. Hide/reveal table pyramids without hiding the underlay. Select one pyramid on the Controller and request normal and dim ripple rings; confirm only that pyramid is targeted, then Clear table ripples. Try the ripple buttons with no selection, then interrupt the relay. The commands must not take effect while disconnected or before a new seed. Check both devices after reconnect and verify the board file does not acquire transient display controls. Do not claim animated ripple parity.

On two real devices, choose **Table Display** on the modern Lighthouse and **Controller** on Dilapidated, using the same pairing code. Before the Display seed arrives, confirm that Dilapidated cannot drag or nudge pieces. After the seed, confirm that all pieces and the board underlay match, that a drag on the Controller becomes a proposal reflected on the physical Display, and that the next authoritative state returns without an echo loop. Reverse the roles and repeat. Interrupt the relay (turn Wi-Fi off and on): the lightweight Controller must immediately lock editing and remain locked until a fresh authoritative Display seed arrives. Its explicit Disconnect Remote button must restore local input. Change the code and disconnect during a gesture; neither device may overwrite its board with an unsynchronized snapshot. Check Undo, Redo and import/export on both sides, and record browser versions. Older Safari support and live MQTT interoperability remain unverified until these physical tests.


## Remote runtime safety and storage authority (not yet physically tested)

Before this test, export both the local board and named-board catalogue. On the actual target iPad, start **Entropy Delete** and let a piece begin its one-second disappearance fade. Pair the iPad as Table Display or Controller before deletion completes. Wait more than 35 seconds: the piece must not disappear, and Entropy Delete must show **off**. Once Controller receives a seed, attempt to restart Entropy Delete; it must refuse without altering a piece. Other local visual toys may continue, but their real-time state is **not synchronized** with a remote peer.

With Controller awaiting its seed, and again with a paired Table Display whose input is locked, attempt **Save**, **Save named**, **Delete named**, damaged-catalogue archive/reset, **Reset view**, automatic and fine calibration, an underlay change, and Zendo Stone/secret-rule changes. Each must preserve both the exported board and its existing saved-board catalogue. Repeat with a slow local file import already in progress before pairing, to detect a late callback. After explicit Disconnect, verify normal local editing, calibration and saved-board operations return. Repeat these cases on modern WebKit and an actual older Safari browser; do not mark physical acceptance based on simulated events.


## Remote command validation and peer role-change safety (unverified on hardware)

Pair an actual older iPad as the Table Display with a second device as Controller. Set Table input enabled and disabled from the Controller and confirm actual gesture behavior follows the acknowledged boolean, not the initial button click. Hide and show the pyramids; test a normal and a dim ripple on a selected element, then clear ripples. Confirm board export is unchanged by these display-only commands. If an authorized peer sends a malformed command or acknowledgement (for example via a disposable development test client), the Table must preserve its previous lock and visibility state, and the Controller must preserve its last acknowledged controls. Do not expose pairing secrets in test output.

On the modern Controller, switch Remote roles while Dilapidated is still paired. Until negotiated role switching exists in the lightweight edition, Dilapidated should **disconnect visibly and preserve its local board**, not continue in a split-brain role pairing. Reconnect explicitly with opposite roles, receive a fresh authoritative Display seed before Controller edits, and check Undo plus exported state. Repeat after a network interruption. These tests cannot be marked complete from mock sessions or modern WebKit automation.


## Partial modern toy runtime visual parity (not hardware tested)

With a modern Lighthouse Controller driving a physical Dilapidated Table Display, start Turn Timer and Red Sweep **on the modern Controller**. Confirm the lightweight Table renders the changing timer-border progress and normalized Red Sweep position without modifying saved board JSON, Undo/Redo or local toy preferences. Stop each toy and confirm the overlay disappears on the next received runtime frame. Repeat with Dilapidated as Controller receiving runtime frames from a modern Table Display, after the valid board seed. Interrupt the network while a timer is running: stale remote overlays should disappear, local board data should remain intact, and a new seed should be required before Controller edits. Export before and after; compare the documents apart from explicitly performed board edits. Repeat in portrait and landscape and monitor paint latency in diagnostics.

This is **only visual mirroring of two modern toy fields**. It is not two-way toy control, full runtime synchronization, Dice Bubble physics, guaranteed timing precision on older Safari, or compatibility proof. Other toys and both-lightweight runtime sharing remain open.

## Lightweight-to-lightweight timer and sweep Remote acceptance (unverified on physical devices)

Pair **two devices running Dilapidated Lighthouse**, one Controller and one Table Display. Record both device models, operating systems, Safari versions, exact local URLs and time of test. Before pairing, export a board from each device and keep a separate backup. Let the Display send the authoritative seed; then start Turn Timer at 10 seconds on the Controller. The Display should show the white perimeter countdown, with roughly corresponding progression and no change to the exported board. Stop the timer early and verify that the remote perimeter disappears. Repeat with Red Sweep set to 2 seconds, compare the normalized line position at several points in the cycle, then stop it. Run both concurrently and stop them in opposite orders. A completed timer should send a clear frame instead of leaving its last border frozen.

During an active timer, disconnect Remote on the Controller, then reconnect and receive a *fresh* seed before editing. Confirm that old runtime frames disappear from the Display after departure and that the Controller does not publish an unseeded timer/sweep frame. Repeat with a deliberate network interruption; observe whether the browser reconnects or reloads, and note any visibly stale projection or lost edits. A role switch is *not* negotiated automatically and must still disconnect safely. Compare exports before and after, excluding intentional edits. Repeat both orientations and a ten-minute run with diagnostics open.

These steps are not proved by current Chromium/WebKit or simulated relay tests. The merged timer/sweep release does **not** mirror local Dice Bubble physics, Light Lottery, Zendo state, Entropy Delete or complete modern Remote animation semantics. A proposed lightweight-to-lightweight Light Lottery projection is documented below, subject to pull-request verification and not established modern-peer interoperability. Do not claim older-iPad compatibility until these actual hardware tests are recorded.


### Remote Light Lottery hardware check (pending)

1. On two physical devices, pair a lightweight Controller with a lightweight Table Display, each containing the same authoritative three-pyramid board after seeding. Record both device models, browsers and operating system versions.
2. Start Light Lottery on the Controller. Confirm both devices visibly dim all nonselected pyramids during the changing selection, and that the winner receives the expanding circle for approximately 2.5 seconds. Compare selection IDs and final winner.
3. Stop Lottery midway, then repeat and let it finish. In both cases confirm the Display clears its effect without changing any saved board or Undo history; disconnect during selection and check the same.
4. Repeat with modern Lighthouse as Controller. Any lack of modern-to-lightweight Lottery fields must be recorded as remaining incompatibility, not a passing test. Measure responsiveness and ten-minute stability on the oldest target Safari separately.

## Legacy backup import integrity (not physically tested)

On a disposable profile on an actual older Safari device, export a clean board with two named pyramids. Keep a separate copy. Import an older local-format board with size 1.5, size -1, size 3, duplicate pyramid IDs and corrupted group metadata in separate attempts. Every attempt must refuse without moving/resizing/removing the existing board or changing Undo. Confirm valid older backups lacking IDs still load and can be re-exported as unique Lighthouse elements. Record device and Safari versions, error presentation, and any unexpected reload. Automated JavaScript validation is not hardware acceptance.


## Flat-pose illumination button acceptance (physical test pending)

On an actual older Safari iPad, create a hollow (wall-illuminated) pyramid, tip it flat and record the exported JSON. Tap Light repeatedly while it is flat. Confirm that neither its saved illumination setting nor pose changes and that Undo goes directly to the last real edit (without invisible extra steps). Stand it upright and confirm the previous wall pattern is still present; then tap Light and verify full illumination. Undo and verify the wall pattern returns. Record the device model, operating system, Safari version and exported before/after board. This is not yet physical hardware evidence.

---

## Imported offset structure: contact with a non-selected member (hardware pending)

On a genuine older Safari iPad, import a board with three solid, upright pyramids: small at the screen center, medium at x = 80 mm grouped in the same explicitly named **stack**, and a separate large at x = 80 mm. Tap the center small pyramid and press **Stack selected with overlapping**. The large must join the original two even though it touches only the offset medium, not the selected small. Any unrelated piece at x = 160 mm must remain separate and unmoved. Export and confirm exactly three members and one-step Undo restoring the original group identifier, both offset positions, headings and the ungrouped large. Repeat with three different-size **wall-only pyramids**, an original two-member **nest** and **Nest selected with overlapping**. Record iPad, Safari/iOS versions, physical ruler calibration and before/after exports. Passing source tests and current WebKit simulation does not establish historical-device compatibility.

---

## Named-board catalogue: simultaneous older-Safari tabs (not physically tested)

1. On the actual target older iPad, record model, iOS/Safari version and deployed `revision.txt`. Export current boards and copy the raw named-board directory before testing. Use two Safari tabs on the **same origin**, with a disposable catalogue. Save named board **Alpha** in tab A and verify tab B can open it.
2. In tab A, start **Save named board** for Alpha and leave the **Replace Alpha?** confirmation open. In tab B, save **Beta** as a separate named board, then accept the pending replacement in tab A. Alpha's stale operation must refuse to write with an **Another tab changed** message. Both Alpha and Beta must still exist, with Beta's exact exported contents intact. Retry the replacement after reopening the list and verify ordinary saving works.
3. Repeat with **Delete named board** on Alpha in tab A, creating or replacing Beta in tab B before A confirms. The stale delete must refuse to overwrite the directory. Verify Beta survives and Alpha can be deleted only by a fresh deliberate command.
4. With disposable data only, inject a malformed named-board directory (keep a raw copy), open **Archive damaged saved-board list and reset** in tab A, and repair the directory in tab B before confirming A's modal. A must refuse to archive/reset the newer data. Separately, verify an existing damaged archive is never overwritten when another tab changes it. After an uncontested archive operation, check the original corrupt bytes were retained before the new empty directory appeared.
5. Simulate a storage-quota failure and repeat a normal named save and damaged-directory archive: failures must not erase existing boards or the recovery archive. Reopen both tabs, export and compare the surviving boards, and note errors or Safari reloads. This is a **read-before-write** safeguard, not an atomic transaction against genuinely simultaneous writes. Desktop browser automation does not constitute physical older-Safari acceptance.


---

## Main board: stable finger ownership on the older iPad (hardware pending)

1. Record the device model, iOS/Safari version, exact deployed `revision.txt`, physical calibration, and an exported disposable board. Set two-finger mode to **Rotate** and place two separate pyramids.
2. Touch one pyramid with two fingers. While rotating through roughly 90 degrees, swap which finger is on the left or right, and rotate the tablet if safe. A finger changing its position relative to the other must not cause an unexpected 180-degree jump. Lifting both fingers should commit exactly one undoable movement.
3. Start moving a pyramid with one finger, then interrupt it with a third finger, a three-finger system gesture, or a touch interruption. The unfinished movement must revert to its exact starting position, must not overwrite autosave, and must not add an Undo entry. Start a new legitimate movement immediately afterward; it must work.
4. Start a two-finger rotation; lift one finger, leave the other down, then replace the lifted finger with a different one. The entire unfinished rotation must revert. Releasing the final finger should not recommit it. Repeat after temporarily backgrounding Safari.
5. Reverse the order in which two fingers make contact, then rotate the same physical piece, including while another pyramid was previously selected. The touched piece alone must rotate. Test Undo, Redo and reload, recording any duplicate movement or unintended edit. Automated simulated TouchList reordering is **not** proof of behavior on historical Safari hardware.


---

## Remote relay: suspended Safari Blob-read watchdog (physical device pending)

1. Record actual iPad model, operating system and Safari version, visible `dilapidated/revision.txt` revision, other peer's edition/revision, and connection type. Keep a disposable board exported outside the browser first.
2. Connect older Safari as **Table Display** and a second device as **Controller**, then reverse the roles in a separate session. Make a small edit on the Controller and verify the Display acknowledges it. Check that the Display's board, not the Controller's stale copy, is authoritative after reconnect.
3. With a session paired, switch away from Safari, lock the tablet for at least 30 seconds, then resume. Repeat while the Controller has changed the board. If suspended asynchronous FileReader stalls, the lightweight relay should retire its socket rather than remain indefinitely paired with frozen messages; it should then reconnect and request a fresh authoritative Display seed. The 15-second deadline only advances while Safari timers actually run, so measure from resumption as well as from suspension.
4. After reconnection, verify exactly one authoritative board state on both devices and that pending Controller edits do not reappear from the old session. Make a fresh move and Undo, check both peers, then export both boards and compare piece count, identifiers and physical coordinates. Record any conflict, repeated edit, status message or failed reconnect.
5. Repeat on weak or interrupted Wi-Fi, and during a ten-minute connected session. Note Safari reloads, unresponsive controls, unexpected network traffic, memory warnings and battery impact. A successful desktop regression does **not** establish actual older-Safari compatibility. No physical pass is recorded until this procedure is performed.
