# Browser ports and selection

Tested 1 January 2027 UTC. The chosen base for the **web build and bootstrap** is glassesmonkey. It reached the welcome input in a median 468 ms, used 22% of the transfer of the other port, filled the phone screen and had a much smaller set of changes to maintain. Both recovered the first-floor run used for comparison. For saves, broqdev had the stronger regression coverage, lifecycle guards and manual transfer design.

The game running on that foundation is original. The two modes have their own rules and save files. No Shattered campaign or protected game assets are distributed here.

## Revisions and build checks

| Project | Verified ref | Result |
| --- | --- | --- |
| [broqdev](https://github.com/broqdev/shattered-pixel-dungeon/tree/cc775215502100acbc89385c7c7b7b5f8fac04eb) · [demo](https://broqdev.itch.io/shattered-pixel-dungeon-web) | `feat/web` at `cc775215502100acbc89385c7c7b7b5f8fac04eb` | `./gradlew :web:buildWebReleaseBundle :web:testWebReleaseRuntime` passed all 72 compiled runtime tests in the same build. Release at `web/build/release/webapp/`, about 63 MiB on disk. Build took 1m 43s, including Gradle download. |
| [glassesmonkey](https://github.com/glassesmonkey/shattered-pixel-dungeon-web/tree/a827a530352e63696d7b513d39519ca363748d23) · [demo](https://pixel-dungeon.com/) | `main` at `a827a530352e63696d7b513d39519ca363748d23` | `./gradlew :web:webBuild` initially failed in minification because esbuild was missing. Setting `ESBUILD_BIN` to an isolated npm installation of esbuild 0.28.2 fixed it. `web/build/dist/webapp/` was about 33 MiB on disk. Retry took 32s with warm classes. |
| [Matching upstream](https://github.com/00-Evan/shattered-pixel-dungeon/tree/7b8b845a76fe76c6b7c031ae9e570852411f56db) | v3.3.8 at `7b8b845a76fe76c6b7c031ae9e570852411f56db` | Build 896, libGDX 1.14.0. Tree comparison by path and blob ID gave 57 additions and 104 edits for broqdev, 13 additions and 18 edits for glassesmonkey, no deletions. |
| [Upstream master at inspection](https://github.com/00-Evan/shattered-pixel-dungeon/tree/f04c9b092c9ebd8f7b2bb1e23fc67c30a39c3200) | `f04c9b092c9ebd8f7b2bb1e23fc67c30a39c3200` | Already at 4.0.4. Using this as a diff base would mix later gameplay changes into the comparison. Read the [fork guide](https://github.com/00-Evan/shattered-pixel-dungeon/blob/master/docs/recommended-changes.md) and the v3.3.8 version. |

The ports ran in separate read-only-origin checkouts, with `--max-workers=3 --console=plain`. Tools were macOS arm64 (Darwin 27.2.0), Homebrew JDK 17.0.19, Gradle 9.4.0 and Node 22.23.1. Sparse inputs intentionally excluded music and `sounds/lullaby.mp3`. The ports logged skipped audio, including local missing-file responses in glassesmonkey. Neither blocked play. Sizes reflect those omissions. No performance results below are measurements of the hosted demos.

## Matched mobile test

Each site was served from a different loopback origin on the same `/pixel-dungeon-tactics/` path. The Node server used gzip level 6 for compressible files including JS, CSS and TTF, with no network or CPU throttling. Playwright 1.66.1 launched headless Chromium 161.0.8219.4 with SwiftShader, a touch-enabled 430 × 932 CSS viewport, DPR 2 and en-US. Three fresh browser contexts per release used the same warm server.

A touch probe tapped the welcome action at about 115 ms intervals after DOMContentLoaded. The first write of the version preference indicated a real accepted input. This includes the sampling delay and excludes subsequent hero choices. The table sums navigation and resource timing entries started by that point. Requests made by service workers are outside the page's Resource Timing entries. The movement sample uses requestAnimationFrame callback intervals for about one second after a walk tap with both comparison tabs open. It measures scheduling, not physical display FPS.

| Metric | broqdev | glassesmonkey |
| --- | ---: | ---: |
| Accepted input trials, ms | 3933.7, 3742.6, 3763.3 | 469.3, 467.5, 466.5 |
| Median, ms | 3763.3 | 467.5 |
| Requests through first input | 444 | 7 |
| Browser transfer estimate, bytes | 14,648,798 | 3,210,964 |
| Encoded body, bytes | 14,515,598 | 3,208,864 |
| Requests through first-floor movement | 446 | 11 |
| Transfer through first-floor movement, bytes | 14,659,759 | 3,600,084 |
| Movement sample count | 60 | 54 |
| Median / p95 / max interval, ms | 16.7 / 16.7 / 16.8 | 16.7 / 33.3 / 33.4 |
| Centered tap test | Reached selected floor tile | Reached selected floor tile |
| Reload via slot and continue | Warrior, 20/20 HP, first floor, same location | Warrior, 20/20 HP, first floor, same location |

The rooms and routes differ between the two runs. The measurements demonstrate the large startup and layout differences, while a single frame trace and centered taps cannot establish a stable FPS ranking or mis-tap rate. The reference ports were tested through initial combat navigation and save recovery only. Their later floors, all talent combinations, physical iOS Safari and installed mode were not exercised.

Neither template set a device-width viewport. The browser created a 980 × 2125 virtual layout. The broqdev backing store was 800 × 600 with layout rectangle (24, 712.5, 932, 699), about 409 × 307 on the phone. This used only one third of the height. The glassesmonkey backing store was 980 × 2125 with a full-height rectangle at y = −0.5. Both required precise input. Small text was roughly 7–10 CSS pixels high on the first and 6–9 on the second, estimated visually. Some entry actions were about 30 and 26 pixels high respectively.

A second welcome-screen probe used Playwright WebKit 27.2 on the same loopback setup. The final taps used visual viewport points (215, 558) and (215, 591) respectively, accounting for the virtual layout. The broqdev trials took 3,905, 3,856 and 3,859 ms. The glassesmonkey trials took 357, 355 and 357 ms. Median transfer estimates were 14,648,798 and 4,554,131 bytes. These WebKit figures stop at the first accepted welcome action. Only the Chromium comparison above includes reference-port movement and save recovery.

## Source inspection

### broqdev

- [Browser lifecycle and saves](https://github.com/broqdev/shattered-pixel-dungeon/commit/089823d334) guard visibility after pagehide and late disposal. The web save mirror supplements IndexedDB with browser preferences. Import checks the permitted keys and snapshot, supports rollback and exposes manual transfer.
- [Release parity](https://github.com/broqdev/shattered-pixel-dungeon/commit/9b07047ed4) uses gdx-teavm 1.5.6 and TeaVM 0.14.0. Release settings omit debug information and source maps, remove parity logging, and use SIMPLE optimization without obfuscation. A checked replacement in the compiler output involving `$rt_eraseClinit` prevents reflective access from reinitializing static identities. The WebGL bridge limits partial vertex and index updates to the intended slices.
- [Talent restoration](https://github.com/broqdev/shattered-pixel-dungeon/commit/cc775215502100acbc89385c7c7b7b5f8fac04eb) covers reflective first use and ordinary use in fresh runtimes, enum identity, points across six classes, metamorphs, armor limits and strength on repeated reloads.
- The launcher overrides the 1280 × 720 build placeholder with the settings defaults of 800 × 600. The page maintains a centered 4:3 rectangle, tracks changes with a MutationObserver and shims offsets using the bounding rect and scroll position. GL30 is enabled.
- [Optional multiplayer integration](https://github.com/broqdev/shattered-pixel-dungeon/commit/aaf6670356) touches rooms, web transport, watches and game state. The template references Trystero 0.21.8, a CDN and relay infrastructure. None is required or present in Tactics.

### glassesmonkey

- [Initial web application](https://github.com/glassesmonkey/shattered-pixel-dungeon-web/commit/6bd8ce0cda) uses an automatically sized canvas with width and height zero. [Partial buffer fix](https://github.com/glassesmonkey/shattered-pixel-dungeon-web/commit/83d1c249f8) copies exact-sized vertex data because a JavaScript typed array view can otherwise upload its entire backing span. This matters for dynamic text and geometry. [Shutdown handling](https://github.com/glassesmonkey/shattered-pixel-dungeon-web/commit/ce39efde1c) addresses the actor thread lifecycle.
- [Startup and deferred assets](https://github.com/glassesmonkey/shattered-pixel-dungeon-web/commit/a827a530352e63696d7b513d39519ca363748d23) uses gdx-teavm 1.5.5 and ADVANCED optimization, with a small opt-in constructor registry. esbuild reduced the generated JS from 19.71 to 5.79 MiB. One SPDB boot pack held 211 files in 1,342,856 gzip bytes. Another 210 were excluded from boot. Translations, CJK font resources and secondary assets are loaded when needed. WebPlatformSupport includes fallback handling for fonts. WebGraphicsAccess removes the first 60 suppressed render frames.
- The build adjusts emitted code for constructor aliases, pause and resume null checks, and concurrent downloads. At runtime it checks for a ready hero and periodically saves to IndexedDB at roughly three-second intervals. An existing run skips the first-use introduction. That interval still leaves a window for a recent action to be lost.

### Touch path

A physical contact supplies a client point in CSS coordinates. In the reference backend, WebInput computes relative X and Y using browser offsets and scrolling, then applies the drawing-buffer to client-size ratio. InputHandler dispatches touch down and up into PointerEvent. CellSelector handles the game camera and sprite hits. DungeonTilemap converts screen coordinates to a tile before the hero handles the action. The sample movement points in the virtual layout were (323, 1227) and (633, 917). A fixed-size or stale offset at the first stage directly affects what the player hits.

## What shipped and why

The small glassesmonkey bootstrap, explicit asset preload, ADVANCED TeaVM compilation and warm-up bypass remain useful. The new renderer uses a single atlas and ordinary libGDX SpriteBatch geometry. It has no custom partial-buffer uploader or reflection registry. Browser-native text removes the dynamic game-font upload path. The project builds directly from Java, CSS and JavaScript source without editing compiler output.

From broqdev we adopted the newer backend, separate release test task, lifecycle guards, validation before replacement and regression tests against the compiled game. Since commands finish synchronously, both modes can save a complete turn immediately. Each slot also keeps a previous valid generation. Import validates the project, checksum, data shape, regenerated map, talents and actor state before a user-confirmed replacement.

The camera uses a device-width viewport, visible height, safe-area padding, measured surface rectangle and integer drawing-buffer pixels. Subtract the surface origin from the client point, multiply by canvas size divided by the measured rectangle size, subtract the camera origin, divide by tile size and floor to select the cell. Multi-touch, displacement, pointer cancellation and inspection disarm release. Only the paired pointer release can act on the board.

Retesting exposed a synthetic WebKit click after pointer release and different rounding of negative half-steps in TeaVM sight lines. The browser now suppresses the compatibility click from the board and the game uses integer ray samples. The [test report](testing.md) records the new campaign, storage, sizing and performance checks. See [credits and licensing](credits.md) for provenance.

## Tactics retest

Using the same loopback server, subpath, viewport, DPR, fresh contexts and 115 ms probe, the first accepted tap opens the hero picker. There is no welcome or introductory screen. The Tactics workload is smaller and its first screen is different. This comparison describes the total download and startup cost of each game. It does not isolate a compiler speedup.

| Tactics, medians of 3 | Chromium 161 | WebKit 27.2 |
| --- | ---: | ---: |
| Title ready | 124 ms | 142 ms |
| Accepted input | 218.1 ms | 211 ms |
| Requests by first input | 16 | 19 |
| Browser transfer estimate | 1,549,860 B | 1,515,468 B |
| In dungeon after scripted Begin | 431.7 ms | 408 ms |
| Movement callback interval p50 / p95 | 16.7 / 16.8 ms | 17 / 18 ms |
| Movement draw interval p50 / p95 | 16.7 / 16.8 ms | 17 / 19 ms |

The [benchmark](../tests/performance.mjs) uses the title controls to start a separate movement run with seed 42. It clears the opening room and verifies that a tap travels four tiles. The callback sample spans one second. The draw sample counts intervals between callbacks with SpriteBatch submissions during the first 600 ms. These observations cannot measure physical touch latency or display refresh. Browser request accounting varies with preloads and cached responses. The measured bundle included 26 offline files, 2,697,188 bytes before HTTP compression.

On [988b390](https://github.com/speccy88/pixel-dungeon-tactics/tree/988b39058842920e598372e41af4c16c67d3e9dd), three fresh GitHub Pages contexts per engine reached the hero picker in a median 318.2 ms in Chromium and 314 ms in WebKit. The corresponding movement draw intervals were 16.7 / 16.8 and 17 / 19 ms at p50 / p95. [Interruption testing](testing.md#interruptions-and-file-transfer) then led to a separate recovery interface. That revision adds 1,197 uncompressed bytes across JS and CSS.
