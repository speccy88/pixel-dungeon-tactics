# Pixel Dungeon Tactics

[**Play on GitHub Pages**](https://speccy88.github.io/pixel-dungeon-tactics/) · [Testing](docs/testing.md) · [Port comparison](docs/port-comparison.md) · [Credits and licenses](docs/credits.md)

Lead a lone hero through the flooded citadel. Knock a guard into spikes, line up a piercing shot or catch a group of enemies in a spell before they reach the water.

This is an unofficial, original single-player game built in Java with libGDX and TeaVM. It uses a modified web bootstrap from glassesmonkey and browser techniques from broqdev. The rules, campaigns, artwork and save format are independent of Shattered Pixel Dungeon.

<p align="center">
  <img src="docs/screenshots/phone.png" alt="A Vanguard faces a lime drop in the Moonwell Gate" width="25%">
  <img src="docs/screenshots/phone-target.png" alt="Ram would push the drop onto spikes for 13 damage" width="25%">
  <img src="docs/screenshots/tablet.png" alt="The Ranger on a tablet" width="35%">
</p>

[Landscape gameplay](docs/screenshots/tablet-landscape.png) · [All eight hero directions](docs/testing.md#hero-directions) · [Boss fight](docs/screenshots/seed17017-378.png) · [How the sprites were made](docs/art-direction.md)

## Play

- **Expedition** has four compact procedural floors and a final battle. Step onto both blue seals in the west and east wings of each floor. Reach the golden stairs and choose one of three talents. Break the Drowned King's hold on the city.
- **Classic** has eight floors, hunger, supplies and automatic weapon improvements. Reach the stairs before food runs out. This mode has its own save and no Expedition talent choices.
- Start as a **Vanguard** to push and stagger, a **Ranger** to pierce and pin, or a **Weaver** to burn groups. All three are available immediately. For a repeatable campaign, enter `42` in **Settings → Next seed** before choosing a hero.

Tap an explored tile to travel, or a foe in reach to attack. Hold a tile to inspect it. Drag to pan, pinch to zoom, or use the red edge marker to bring a distant foe into view. Tap the floor counter for a map. Select the skill and a target, check the highlighted area, damage and landing star, then confirm. Cancel is free. Step off red tiles before an enemy attack lands. Waiting recovers two focus and grants one guard. Rations, fire pots and healing tonics are in **Pack**.

All three heroes face the direction they walk or attack. A valid skill preview turns the hero to face the target. Cancel restores the previous pose, and Continue restores the last committed direction.

On desktop, use the mouse and wheel or arrows / WASD to move and attack. Q aims, Enter confirms or descends, Escape cancels, Space waits, I opens the pack, M opens the map and L inspects.

## Saves and offline play

Each completed turn is written to a mode-specific browser slot with a previous valid backup. **Continue** opens the most recently played active mode. Select a mode directly to resume another slot. **Settings → Manage saves** can export, validate and import individual runs. Only Pixel Dungeon Tactics exports are supported. If the browser blocks storage, export before closing the tab.

If the browser loses its graphics context, the [recovery screen](docs/screenshots/recovery.png) freezes the run. Choose **Reload**, then **Continue**. Use **Export** first if a storage warning appears or you want an extra copy.

Load the page online and check **Settings** for “Ready for offline play”. In Safari, choose Share and Add to Home Screen. An installation can have its own storage, so export first. Open it online once and check offline readiness there too. Closing every game tab lets a verified update activate. Clearing website data or browser eviction can remove both caches and saves.

## Build and test

Use JDK 17, Node.js 22 and the checked-in Gradle 9.4 wrapper. From a clean checkout on macOS or Linux run the following.

```sh
npm ci
npx playwright install chromium webkit
./gradlew :core:test :web:buildWebReleaseBundle :web:testWebReleaseRuntime
npm run serve
```

Open [the local project URL](http://127.0.0.1:8080/pixel-dungeon-tactics/). The static root is `web/build/release/webapp/`. The game requires WebGL and JavaScript. No game backend is used. On a fresh Linux runner the browser install may also need `--with-deps`. The optional [art packer](docs/art-direction.md) is separate from the release build.

Additional checks after the build include these commands.

```sh
ENGINE=webkit node --test tests/runtime.test.mjs
node tests/taps.mjs
node tests/interruption.mjs webkit
node tests/vanguard.mjs webkit
node tests/snare.mjs chromium
npm run matrix
npm run bench -- chromium
./gradlew :core:simulate --args="100 1 expedition"
```

[GitHub Actions](.github/workflows/pages.yml) builds, tests and deploys the static directory. In-game credits link to the exact compiled revision. The worker verifies every cached file and waits until the previous session is closed.

## Project layout

| Directory | Purpose |
| --- | --- |
| `core` | Procedural floors, turn rules, enemy AI, attack plans, saves and JVM tests |
| `web/src/main/java` | Web build, libGDX launcher, camera and sprite rendering |
| `web/src/main/site` | Touch controls, responsive interface, save transfer, offline worker and manifest |
| `art/source` | [Original art sheets and production notes](docs/art-direction.md) |
| `tools` and `tests` | Packaging, local server, browser replays, timing and recovery tests |

Distributed under [GPL-3.0-or-later](LICENSE), without warranty. See [NOTICE](NOTICE) for upstream attribution and [third-party licenses](docs/credits.md) for the included components.
