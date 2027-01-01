# Campaign and browser checks

## Reproduce the campaign

Enter `42` in Settings on the title screen and start Expedition. The reference route chooses **Long draw**, **Shell plate**, **Lifeline** and **Deadeye**. On the third floor use an active skill before reloading. Continue should restore the exact position, health, consumables, talents, statuses, target warnings and recharge. The test player uses knowledge of the room layout to choose a destination. It attacks only visible enemies using ordinary game commands and can die.

The JVM tests cover 250 seeds in both modes (3,250 floors), wall and spike collisions, range, vision, hazard stops, attack warnings, repeated commits, save rejection, starvation, all three talent columns, victory and defeat. The seed 42 test validates a save after every action, replaces the live game with a restored instance mid-run and compares the finish to uninterrupted play.

| Mode | Hero | Turns | Resumed at turn | Kills | Hero skills |
| --- | --- | ---: | ---: | ---: | ---: |
| Expedition | Vanguard | 382 | 156 | 54 | 41 |
| Expedition | Ranger | 388 | 156 | 57 | 59 |
| Expedition | Weaver | 376 | 158 | 55 | 51 |
| Classic | Vanguard | 423 | 84 | 68 | 62 |
| Classic | Ranger | 433 | 86 | 68 | 67 |
| Classic | Weaver | 398 | 85 | 68 | 67 |

The Gradle task `:core:replays` exports action scripts and JVM checkpoints to `core/build/replay/`. The Playwright tests start through the public title and seed controls. They read the saved slot after every command and compare all fields to the JVM checkpoint. The release contains no test API, starting snapshot or level-skip feature. Browser reports count fire pots in the combined cast count. The in-game summary counts only hero skills.

## Balance sample

`./gradlew -q :core:simulate -Pkit=0 --args="100 1 expedition"` tests seeds 1–100. Change `-Pkit` to each row number for a build comparison. Substitute `classic` for the last row. Each cell reports wins out of 100, then the mean number of turns in wins.

| Route | Vanguard | Ranger | Weaver |
| --- | ---: | ---: | ---: |
| 0 · Long draw, Shell plate, Lifeline, Deadeye | 99 / 391 | 98 / 398 | 98 / 383 |
| 1 · Undertow, Shell plate, Lifeline, Shield oath | 98 / 465 | 100 / 414 | 99 / 407 |
| 2 · Long draw, First blood, Snare wire, Deadeye | 84 / 368 | 96 / 378 | 94 / 370 |
| 3 · Kindling, Overflow, Quick spark, Sunburst | 46 / 410 | 95 / 366 | 90 / 372 |
| Classic · no talent tree | 42 / 458 | 39 / 432 | 89 / 418 |

All 1,500 simulated runs terminated in victory or defeat within the 1,000-turn route budget. These are build viability checks. A routing algorithm with map knowledge cannot estimate a human win rate. Offensive magic on the short-range Vanguard is riskier and the automated Classic Weaver is stronger than the other two. For the 20–40 minute Expedition design target, the reference routes allow roughly 3–6 seconds per turn, including decisions, navigation and inventory. Auto-travel combines steps. Actual human completion time remains unmeasured. The summary reports active play time and excludes background or paused time.

## Browser protocol

The local eight-direction build passed 19 JVM tests and 16 runtime tests in each of Chromium and WebKit. The heading test compares eight distinct browser screenshots of the hero on the same tile with animation disabled. It checks that preview cancellation restores the exact pose and reloading returns to the final pose. The rules also test all three heroes in both modes and the original save format without a facing field. The [screenshots](screenshots) show the compiled release in Playwright WebKit at 440 × 956 and 744 × 1133 plus tablet landscape.

Use the commands in the [README](../README.md#build-and-test). Set `TARGET` to a deployed URL, including the final slash, to run the campaign and performance scripts against a remote build. Run the release tests on loopback because they intentionally stage defective and replacement service workers on isolated origins.

- `node --test tests/runtime.test.mjs` runs the compiled campaign, duplicate pointer and synthetic click tests, preview checks, safe-area simulations, quota failure, file export/import, corrupted-primary recovery, two-tab conflicts, offline play and service worker upgrades. Use `ENGINE=webkit` to switch engines.
- `npm run matrix` exercises both orientations of 375 × 667, 430 × 932, 744 × 1133 and 440 × 956, plus Classic replays. Every route includes touch selection, combat, movement, inventory, inspection, targeting, cancellation, death, restart, floor transitions, rotation, reload with Continue, victory and another restart. A single run is `DPR=3 npm run qa -- chromium 430x932 2 expedition`. Use `EVIDENCE=build/shots` for screenshots.
- `npm run bench -- chromium` opens three fresh mobile contexts. The title accepts a touch when the hero dialog opens. Timing includes the last polling interval. Transfer counts are the browser's Resource Timing estimates through that event. The first walk records requestAnimationFrame intervals, independently of the rule engine. See [matched comparison](port-comparison.md).

The test setup is Playwright on macOS. Browser sizes are CSS pixels. Chromium uses SwiftShader. Primary inputs use touchscreen taps. Panning uses a pointer drag. Chromium's DevTools protocol supplies multi-touch. Playwright WebKit uses synthetic pointer events for the pinch and a held mouse pointer for the long press. Hardware safe areas and toolbar changes are approximations. Physical iPhone, iPad, Safari process eviction, display refresh rate, OS installation and a timed human playthrough need device or player testing.
