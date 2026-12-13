# Original List 1: final software acceptance (December 13, 2026)

## Decision and scope

**ACCEPTED: 10/10 original List 1 independently actionable software tasks; 0 remaining original software parity gaps M01–M10.** The final two tasks were not accepted merely because a pull request existed. This decision relies on separately passed real-browser interaction, source comparison, complete project checks, and deployed exact-revision verification. It does **not** imply a historical iPad runs the app.

The production software baseline is [main `28b5069788acdf05bcdc723ed2beeae720cb2297`](https://github.com/udeudeude/LightHouse/commit/28b5069788acdf05bcdc723ed2beeae720cb2297), merge of [PR #249](https://github.com/udeudeude/LightHouse/pull/249). [Post-merge Pages run 49166871546](https://github.com/udeudeude/LightHouse/actions/runs/49166871546) succeeded: build, staged Chromium/WebKit browser tests, deployment and public HTTP check of `dilapidated/revision.txt` against the full exact SHA. The deployed site is [LightHouse/dilapidated](https://udeudeude.github.io/LightHouse/dilapidated/).

## Final acceptance evidence, not inferred from merges

| Gate | Outcome | Reproducible evidence |
| --- | --- | --- |
| PR #249 exact-head JavaScript/Flutter | **PASS** | [CI 49166085850](https://github.com/udeudeude/LightHouse/actions/runs/49166085850), head `e3428d4539c685416dd85ca059845c1ed5ece9a2`. Includes ES5/syntax and all-language catalog/unit checks. |
| PR #249 actual Chromium and WebKit | **PASS** | [Staged browser 49166085825](https://github.com/udeudeude/LightHouse/actions/runs/49166085825), same exact PR head. Encrypted modern/legacy paired Remote; 32 modern-to-Canvas toy reference comparisons and older regressions rerun, not replaced by translation tests. |
| M09 ten-language behavioral acceptance | **PASS 20/20** | [`language-acceptance.cjs`](../scripts/browser-smoke/language-acceptance.cjs) in both engines; 10 languages each, interactive section navigation/search, accessibility and contrast, Edit/Undo, active toys, live Remote statuses, keyboard/help, reload persistence and board safety. [Artifact `dilapidated-language-accessibility-acceptance` from run 49166085825](https://github.com/udeudeude/LightHouse/actions/runs/49166085825). |
| M09 recorded browser visuals | **40 screenshots produced, sampled and independently inspected** | 10 language × 2 engines × 2 views (320-pixel menu and essential help). Inspected actual Japanese, Chinese, French, German and toki pona screenshots; localized glyphs, heading order, searchable navigation and readable choice contrast were present; horizontal category ribbon requires scrolling but tested targets are reachable. This is *not* a claim that every locale's typography has been linguistically copy-edited by a native speaker. |
| Mobile builds on PR head | **PASS** | [Android 49166085842](https://github.com/udeudeude/LightHouse/actions/runs/49166085842) and [iOS 49166085877](https://github.com/udeudeude/LightHouse/actions/runs/49166085877). Neither proves iOS 9/12 support. |
| Main integrated regression and publication | **PASS** | [CI 49166871551](https://github.com/udeudeude/LightHouse/actions/runs/49166871551), [iOS 49166871480](https://github.com/udeudeude/LightHouse/actions/runs/49166871480), [Pages 49166871546](https://github.com/udeudeude/LightHouse/actions/runs/49166871546), all on `28b50697`. The Pages deployment job's public exact-SHA assertion completed successfully. |
| Earlier whole-item acceptance | **PASS** | Item 7 M06 all 18 toys: [#246, production 49141019790](https://github.com/udeudeude/LightHouse/actions/runs/49141019790) and [toy ledger](TOY_ACCEPTANCE.md). Item 8 M07 genuinely mixed-version encrypted relay: [#248, production 49160579736](https://github.com/udeudeude/LightHouse/actions/runs/49160579736) and [Remote ledger](REMOTE_ACCEPTANCE.md). All other accepted items 1–6, 9 are evidenced in [LIST1_STATUS.md](LIST1_STATUS.md). |

### What M09 means

The ten choices are English, Spanish, Japanese, German, French, Dutch, Portuguese, Chinese, Italian and toki pona. Essential menu navigation, status and safety help are accessible in each; language remains device-local, not in the exported board or encrypted Remote payload. Actual interactions retain board edits and Undo. The help begins in the chosen language; detailed reference is explicitly identified as English.

This is **not** a declaration that the entire interface is translated: advanced calibration descriptions and dense technical reference still appear in English in some selections (visible in the captured menu screenshots), and the long-label toolbar may show ellipses at 320 pixels although the complete accessible names and actions remain. Full glossary/technical localization and native speaker review belong to [List 2](LIST2.md), not a fictitious perfect translation claim.

### Browser and physical boundary

Headless or desktop WebKit evidence covers software behavior in that engine only, not Mobile Safari on iPad 2 (iOS 9.3.5) or iPad mini 2 (iOS 12). Neither older iPad has been run. **H01 ruler/appearance, H02 actual touch/storage, H03 live encrypted Remote and ten-minute performance are all UNTESTED.** Use the [precise physical acceptance protocol](PHYSICAL_TEST_PROTOCOL.md), record failures as failures, and never infer hardware compatibility from a modern iOS build. No evidence of a legacy direct-peer WebRTC connection was claimed: cross-edition pairing acceptance is AES-GCM encrypted MQTT-over-WebSocket relay.

## Five-session value review and stop decision

The campaign delivered whole independent milestones: previously accepted 18 toys, one complete paired Remote interoperability task and one ten-language/integrated final task, rather than continuing cosmetic one-fix pull requests. The high-value final gate is a passing public exact build of the whole suite. New hourly micro-PRs on completed List 1 would have low expected value. **Stop autonomous List 1 work now and await a separate List 2 prioritization or genuine regression report.** Device H01–H03 are physical validation tasks and do not retroactively reopen software List 1.
