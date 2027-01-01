# Campaign and browser checks

## Reproduce the campaign

Enter `42` in Settings on the title screen and start Expedition. The reference route chooses **Long draw**, **Shell plate**, **Lifeline** and **Deadeye**. On the third floor use an active skill before reloading. Continue should restore the exact position, health, consumables, talents, statuses, target warnings and recharge. The test player uses knowledge of the room layout to choose a destination. It attacks only visible enemies using ordinary game commands and can die.

The JVM tests cover 250 seeds in both modes (3,250 floors), wall and spike collisions, range, vision, hazard stops, attack warnings, repeated commits, save rejection, starvation, all three talent columns, victory and defeat. The seed 42 test validates a save after every action, replaces the live game with a restored instance mid-run and compares the finish to uninterrupted play.

| Mode | Hero | Turns | Resumed at turn | Kills | Hero skills |
| --- | --- | ---: | ---: | ---: | ---: |
| Expedition | Vanguard | 382 | 156 | 54 | 41 |
| Expedition | Ranger | 383 | 153 | 57 | 60 |
| Expedition | Weaver | 376 | 158 | 55 | 51 |
| Classic | Vanguard | 423 | 84 | 68 | 62 |
| Classic | Ranger | 438 | 83 | 69 | 70 |
| Classic | Weaver | 398 | 85 | 68 | 67 |

The Gradle task `:core:replays` exports action scripts and JVM checkpoints to `core/build/replay/`. The Playwright tests start through the public title and seed controls. They read the saved slot after every command and compare all fields to the JVM checkpoint. The release contains no test API, starting snapshot or level-skip feature. Browser reports count fire pots in the combined cast count. The in-game summary counts only hero skills.

## Balance sample

`./gradlew -q :core:simulate -Pkit=0 --args="100 1 expedition"` tests seeds 1–100. Change `-Pkit` to each row number for a build comparison. Substitute `classic` for the last row. Each cell reports wins out of 100, then the mean number of turns in wins.

| Route | Vanguard | Ranger | Weaver |
| --- | ---: | ---: | ---: |
| 0 · Long draw, Shell plate, Lifeline, Deadeye | 99 / 392 | 96 / 396 | 98 / 384 |
| 1 · Undertow, Shell plate, Lifeline, Shield oath | 97 / 466 | 100 / 411 | 99 / 408 |
| 2 · Long draw, First blood, Snare wire, Deadeye | 90 / 368 | 96 / 376 | 94 / 371 |
| 3 · Kindling, Overflow, Quick spark, Sunburst | 47 / 413 | 97 / 362 | 90 / 374 |
| 4 · Undertow, Shell plate, Snare wire, Shield oath | 98 / 453 | 100 / 404 | 99 / 399 |
| Classic · no talent tree | 47 / 463 | 87 / 423 | 88 / 419 |

All 1,800 simulated runs terminated in victory or defeat within the 1,000-turn route budget. These are build viability checks. A routing algorithm with map knowledge cannot estimate a human win rate. Offensive magic on the short-range Vanguard is riskier, and the automated Classic Vanguard wins less often than the two ranged heroes. For the 20–40 minute Expedition design target, the reference routes allow roughly 3–6 seconds per turn, including decisions, navigation and inventory. Auto-travel combines steps. Actual human completion time remains unmeasured. The summary reports active play time and excludes background or paused time.

## Hero directions

These are WebKit screenshots of the game at 440 × 956, DPR 3. Each hero clears the two starting enemies on seed 42, then walks back onto the same tile from eight directions. The capture uses reduced motion to keep the background still. Run `node tests/headings.mjs webkit` to repeat the test.

| Hero | N | NE | E | SE | S | SW | W | NW |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Vanguard | ![Vanguard N](screenshots/headings/0-n.png) | ![Vanguard NE](screenshots/headings/0-ne.png) | ![Vanguard E](screenshots/headings/0-e.png) | ![Vanguard SE](screenshots/headings/0-se.png) | ![Vanguard S](screenshots/headings/0-s.png) | ![Vanguard SW](screenshots/headings/0-sw.png) | ![Vanguard W](screenshots/headings/0-w.png) | ![Vanguard NW](screenshots/headings/0-nw.png) |
| Ranger | ![Ranger N](screenshots/headings/1-n.png) | ![Ranger NE](screenshots/headings/1-ne.png) | ![Ranger E](screenshots/headings/1-e.png) | ![Ranger SE](screenshots/headings/1-se.png) | ![Ranger S](screenshots/headings/1-s.png) | ![Ranger SW](screenshots/headings/1-sw.png) | ![Ranger W](screenshots/headings/1-w.png) | ![Ranger NW](screenshots/headings/1-nw.png) |
| Weaver | ![Weaver N](screenshots/headings/2-n.png) | ![Weaver NE](screenshots/headings/2-ne.png) | ![Weaver E](screenshots/headings/2-e.png) | ![Weaver SE](screenshots/headings/2-se.png) | ![Weaver S](screenshots/headings/2-s.png) | ![Weaver SW](screenshots/headings/2-sw.png) | ![Weaver W](screenshots/headings/2-w.png) | ![Weaver NW](screenshots/headings/2-nw.png) |

## Live playtests on 1 January 2027

On [c55834c](https://github.com/speccy88/pixel-dungeon-tactics/tree/c55834c7421938321ee2e15ff3b5c3e89e1022c8), a screenshot-guided WebKit session used the live Pages controls on seed 88 with the Weaver. Continue restored turn 195 on floor three after casting Flare. The run ended in [victory](screenshots/seed88.png) at turn 381 with 34/36 health, 62 kills, 51 spells and eight opened chests. Kindling, Shell plate, Quick spark and Sunburst let a [single Flare](screenshots/seed88-flare.png) deal 39 direct damage across the king and two sentries. Active time was 15m 10s, shorter than the design target. This included tool interaction and grouped taps. It was not a timed human run.

The upgrade to [ec44a02](https://github.com/speccy88/pixel-dungeon-tactics/actions/runs/53087038855) waited for two WebKit clients to close. Both save payloads and their backups were identical across activation. A new move in each mode saved the new heading. Classic resumed offline with that heading, and only the current game cache remained.

On that version all 22 public campaign replays passed, 16 Expedition and 6 Classic. The separate four-profile check verified the exact revision link, all 26 cached files by digest, combat, rotation, reload and offline continuation. The live median time to the hero picker in three fresh 430 × 932 contexts at DPR 2 was 307 ms in Chromium and 344 ms in WebKit. The corresponding median draw intervals during movement were 16.7 and 17 ms. See the [loopback protocol](port-comparison.md#tactics-retest) for definitions.

Playing seed 17017 then exposed an offscreen marker that selected the wrong sprite rows after the atlas grew. The [corrected indicator](screenshots/edge.png) now uses square cells independent of the atlas height. The browser regression checks both the sprite coordinates and the tap destination.

### Seed 17017 · Vanguard

The same WebKit session at 440 × 956, DPR 3, stayed on [ec44a02](https://github.com/speccy88/pixel-dungeon-tactics/tree/ec44a02785a529d729175c3068d600529d251e8e) through the marker deployment. The route used the visible board and map, Undertow, Shell plate, Quick spark and Shield oath. It took [32m 50s](screenshots/seed17017-380.png), 479 turns, 54 kills, 49 skills and nine opened chests. The hero finished with 29/44 health. The clock includes time spent reviewing screenshots and two longer pauses outside the pause menu. It excludes time in the pause menu. This is one assisted playtest, not a human timing estimate.

| Turn | Interaction | Observation |
| --- | --- | --- |
| 144 | Reload after a push onto spikes | Continued on floor two with 36 HP, facing northwest, cooldown 3. |
| 417–418 | [Two lancers threaten 16](screenshots/seed17017-330.png) | [A step west](screenshots/seed17017-331.png) avoided both attacks. The adjacent wisp still dealt 5. |
| 423–424 | [The same pair aims again](screenshots/seed17017-336.png) | [One step southeast](screenshots/seed17017-337.png) avoided both lines and put the lancers in a row for a collision. |
| 469–470 | [Ram against the king](screenshots/seed17017-368.png) | No displacement. The attack dealt 11, staggered the king, canceled his attack and brought guard to 12. |
| 474 | Reload during the first wave of reinforcements | Both sentries returned with the same positions, health and 9-damage warning. |
| 477–479 | [The king and lancer aim for 23](screenshots/seed17017-378.png) | Ram interrupted the king, then a single ordinary hit ended the fight. Restart returned to turn zero. |

The fourth-floor choice exposed a problem for a Vanguard without Long draw. [Snare wire](screenshots/snare.png) now gives basic attacks at least three tiles of reach so all heroes can pin enemies. Guard estimates now account for decay and the 12-point cap. After the final attack, a surviving lancer's warning was still on screen. [The corrected board](screenshots/seed17017-end.png) hides combat prompts and offers the title and run summary.

Two extra browser replays passed on the local release in both engines.

- `node tests/vanguard.mjs webkit` replays the [recorded inputs](../tests/vanguard.csv) through both interruptions, victory and restart. Its 382 checkpoints verify 11 saved fields. It compares the entire save at both reloads. A compass heading means a tap one cell away. An offset such as `@2:3` means two cells right and three down. Playback omits the original decision delays.
- `node tests/snare.mjs chromium` takes the revised upgrade on seed 42 without Long draw and verifies reach after a fourth-floor reload. Both engines recorded seven three-tile hits on surviving targets and ended in victory on turn 442. Both scripts accept either engine and optional `TARGET` and `EVIDENCE` environment variables.

## Interruptions and file transfer

On [988b390](https://github.com/speccy88/pixel-dungeon-tactics/tree/988b39058842920e598372e41af4c16c67d3e9dd) a forced WebGL context loss in WebKit left the action bar over the reload button. The fix dismisses open dialogs, hides the game, stops turn input and presents **Export** and **Reload**. It retains an export even for a tab that cannot write to its save slot.

| [Recovery](screenshots/recovery.png) | [Continue on turn 163](screenshots/resumed.png) |
| --- | --- |
| <img src="screenshots/recovery.png" width="260" alt="Graphics interruption with Export and Reload available"> | <img src="screenshots/resumed.png" width="260" alt="Weaver faces northwest as a burning foe takes aim"> |

The local release passed the following additional tests using the regular title and save controls.

- `node tests/interruption.mjs webkit` starts a Classic save, then plays the Weaver on Expedition seed 42. It switches offline after turn 163 and requests a graphics context loss. The same script with `chromium` terminates the game renderer inside an isolated Playwright test browser and opens a new page in that context. Both restored all 27 game fields including two talents, two burning foes, an aimed attack, guard, cooldown and northwest heading. Both won offline at turn 376, restarted, and preserved Classic and its backup.
- `node tests/taps.mjs` checks 25 points inside the lime drop tile after zoom, spaced from 7% to 93% on both axes. A tap on an empty tile separates each pair. Across four viewport sizes, both orientations and both engines, 400 taps selected the intended preview and 400 cleared it. Cancel kept the starting state identical. One emulated touch followed by a simulated compatibility click spent one turn in each of eight contexts.
- `EVIDENCE=build/boss node tests/vanguard.mjs webkit` captures two unmodified exports at the start of floor five and under fire. `node tests/transfer.mjs chromium` imports both in separate fresh tablet contexts, rotates, reloads and plays to victory. Both transfers from WebKit won on turn 479 with 29 HP. Swap the two engine names to test the other direction. These test saves come from accelerated play.

## Shots beside cover

In a touch playtest of [b266092](https://github.com/speccy88/pixel-dungeon-tactics/tree/b266092ccdc940015d6b2cc14325371d2ae23d2f) on WebKit at 744 × 1133, the Ranger could see a bat beside the first stairs on seed 7441133. Skewer stopped early. Tracing to each intermediate tile separately could round the shot into a neighboring wall. The same issue could leave an enemy warning short of the marked tile.

The shared ray now checks each step of the shot through its destination. It cannot pass through a wall, and cells in shadow are excluded from the skill’s highlights and damage. A hidden monster no longer discloses its presence by blocking a basic shot. The JVM regression checks over 10,000 visible positions in all eight directions and a separate case with a hidden enemy and a solid pillar.

Run `node tests/corner.mjs webkit` to replay the first 65 turns. The [turn 49 shot](screenshots/ranger-49.png) hits two enemies for 16 and costs 6 health from return fire. On turn 62, cancel a six-tile shot. On turn 64 reload, Continue and [target the bat](screenshots/ranger-64.png) again. Skewer deals 8. The burning archer falls before firing.

The correction also makes the archer’s 7-damage warning reach the Vanguard on turn 257 of seed 17017. The same inputs absorb the shot with guard on turn 258. Seven guard checkpoints changed. The rest of the route, including the win, is identical. On Classic seed 42, the test player was trapped with 18 health, facing a 15-damage shot and a 7-damage adjacent enemy. The tester now drinks a tonic in that situation even if it would waste some healing. The Ranger wins with 2 HP. Healing amounts and enemy damage are unchanged.

## Browser protocol

The local release passed 25 JVM tests and 17 runtime tests in each of Chromium and WebKit. The heading test compares eight distinct browser screenshots of the hero on the same tile with animation disabled. It checks that preview cancellation restores the exact pose and reloading returns to the final pose. The rules also test all three heroes in both modes and the original save format without a facing field. The [screenshots](screenshots) show the compiled release in Playwright WebKit at 440 × 956 and 744 × 1133 plus tablet landscape.

Use the commands in the [README](../README.md#build-and-test). Set `TARGET` to a deployed URL, including the final slash, to run the campaign and performance scripts against a remote build. Run the release tests on loopback because they intentionally stage defective and replacement service workers on isolated origins.

- `node --test tests/runtime.test.mjs` runs the compiled campaign, duplicate pointer and synthetic click tests, preview checks, safe-area simulations, quota failure, file export/import, corrupted-primary recovery, two-tab conflicts, offline play and service worker upgrades. Use `ENGINE=webkit` to switch engines.
- `npm run matrix` exercises both orientations of 375 × 667, 430 × 932, 744 × 1133 and 440 × 956, plus Classic replays. Every route includes touch selection, combat, movement, inventory, inspection, targeting, cancellation, death, restart, floor transitions, rotation, reload with Continue, victory and another restart. A single run is `DPR=3 npm run qa -- chromium 430x932 2 expedition`. Use `EVIDENCE=build/shots` for screenshots.
- `npm run bench -- chromium` opens three fresh mobile contexts. The title accepts a touch when the hero dialog opens. Timing includes the last polling interval. Transfer counts are the browser's Resource Timing estimates through that event. The first walk records requestAnimationFrame intervals, independently of the rule engine. See [matched comparison](port-comparison.md).

The test setup is Playwright on macOS. Browser sizes are CSS pixels. Chromium uses SwiftShader. Primary inputs use touchscreen taps. Panning uses a pointer drag. Chromium's DevTools protocol supplies multi-touch. Playwright WebKit uses synthetic pointer events for the pinch and a held mouse pointer for the long press. Hardware safe areas and toolbar changes are approximations. Physical iPhone, iPad, Safari process eviction, display refresh rate, OS installation and a timed human playthrough need device or player testing.
