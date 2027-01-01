# Credits and redistribution

**Pixel Dungeon Tactics** is an unofficial single-player project maintained by [speccy88](https://github.com/speccy88/pixel-dungeon-tactics). It has no affiliation with, approval from or support agreement with any of the projects below.

## Origins and changes

- [Pixel Dungeon](https://github.com/watabou/pixel-dungeon) was created by Oleg Dolya (Watabou). Copyright © 2012–2015 Oleg Dolya.
- [Shattered Pixel Dungeon](https://github.com/00-Evan/shattered-pixel-dungeon/tree/7b8b845a76fe76c6b7c031ae9e570852411f56db) is by Evan Debenham and contributors. Copyright © 2014–2026 Evan Debenham. See the [original credits and acknowledgments](https://github.com/00-Evan/shattered-pixel-dungeon/blob/7b8b845a76fe76c6b7c031ae9e570852411f56db/core/src/main/java/com/shatteredpixel/shatteredpixeldungeon/scenes/AboutScene.java) and [contributors](https://github.com/00-Evan/shattered-pixel-dungeon/graphs/contributors).
- The browser bootstrap and build are based on [glassesmonkey's port](https://github.com/glassesmonkey/shattered-pixel-dungeon-web/tree/a827a530352e63696d7b513d39519ca363748d23/web) by alex. The browser lifecycle, compiled-runtime testing and transfer design draw on [broqdev's work](https://github.com/broqdev/shattered-pixel-dungeon/tree/cc775215502100acbc89385c7c7b7b5f8fac04eb/web).
- [Rogue Fable III](https://justin-wang123.itch.io/rogue-fable-iii) by Justin Wang was a design reference for tactical positioning and short runs.

On 1 January 2027, the Pixel Dungeon Tactics contributors adapted `web/build.gradle`, `BuildWeb.java`, `WebLauncher.java` and `WebGraphicsAccess.java`. The web application now compiles and preloads a different game. It uses its own camera, controls, preload, storage, distribution package and tests. There is no asset pack from the reference games, multiplayer transport, update checker, store link or server. See [the port comparison](port-comparison.md) for scope and commits.

Both campaigns, generators, actors, assets, abilities, interface and save format were created for this project. Classic is a separate original eight-floor game. There is no compatibility with Shattered Pixel Dungeon save files. Following the [fork guide](https://github.com/00-Evan/shattered-pixel-dungeon/blob/master/docs/recommended-changes.md), this edition uses a distinct name, version, icon, app ID (`io.github.speccy88.tactics`), namespaces and links.

## Terms and source

The combined game and our contributions are distributed under the [GNU General Public License, version 3 or any later version](../LICENSE), without warranty. This includes the project's rights in the original artwork. Keep the copyright, modification and license notices with redistributed copies. The third-party materials below retain their own license notices. The in-game **Settings → Credits & source** opens the complete repository tree at the deployed Git commit. This includes editable Java and browser source, original runtime assets, tests, build scripts, Gradle wrapper and dependency versions. [Build instructions](../README.md#build-and-test) start from a clean checkout. The static release includes [NOTICE](../NOTICE), the GPL and the component notices.

## Web bundle audit

| Material in the distribution | Origin and terms |
| --- | --- |
| `art/*.webp`, `art/*.png` and `assets/vault.png` | New artwork generated for this game with OpenAI image generation, then cropped, scaled and packed. The [art notes](art-direction.md) describe the sheets and processing. No sprites, logos, music or sound files from other games were used. |
| Menu, recenter and direction glyphs, status frames, lights and effects | Project source in HTML, CSS and Java, under the game license. |
| `fonts/Jersey15-Regular.ttf` | Unmodified [Jersey 15](https://github.com/google/fonts/tree/main/ofl/jersey15), copyright 2023 The Soft Type Project Authors. [SIL Open Font License 1.1](../licenses/Jersey15-OFL.txt). Body text uses system fonts installed on the device. |
| `audio.js` | Optional, original impact and footstep sounds synthesized in memory. No recordings or music. |
| `tactics.js` | Compiled project code with [libGDX 1.14.0](https://github.com/libgdx/libgdx/tree/1.14.0), [gdx-teavm 1.5.6](https://github.com/xpenatan/gdx-teavm/tree/1.5.6), [jMultiplatform](https://github.com/xpenatan/jMultiplatform) and [TeaVM 0.14.0](https://github.com/konsoletyper/teavm/tree/0.14.0). See the [Apache 2.0 license](../licenses/Apache-2.0.txt) and [TeaVM notice](https://github.com/konsoletyper/teavm/blob/0.14.0/NOTICE) reproduced in NOTICE. |
| `scripts/gdx.wasm.js` | Unmodified [gdx-teavm graphics module](https://github.com/xpenatan/gdx-teavm/blob/1.5.6/backends/backend-web/src/main/resources/gdx.wasm.js), SHA-256 `f29a667163de9932e8ad61afeb686f4392d627067315a300cc2bb0a9fe99a02b`. Includes [gdx2d and stb_image 2.23](https://github.com/xpenatan/gdx-teavm/tree/1.5.6/backends/backend-web/jni/gdx/src/GDX/gdx2d) and [Emscripten](https://github.com/emscripten-core/emscripten/blob/main/LICENSE) runtime code. See [runtime notices including musl](../licenses/Web-runtime.txt). |

Gradle, JUnit, Playwright, Jetty build dependencies and browser installations are build or test tools. The distribution script only copies the game site, the three specified compiler outputs and license texts. Its file-type check fails on unreviewed media types. The service worker uses a local digest list, and no external game, analytics, font or audio host is needed to play.
