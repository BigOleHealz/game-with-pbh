# Performance

The aim: 60 pictures a second in the bloodiest moments, on an M2 Pro at 2560x1440, with 99% of frames under 16.7 ms.

## Measuring

`npm run stress` plays the heaviest scenes on this computer's own graphics card, in Chrome, and prints how long each frame took. "Everything" is both ultimates with the most blood, loose guts and smashed objects the game allows, and every effect on the picture at full strength. The others are a calm fight, two finishers, an arena finisher and the mess afterwards.

- `npm run stress -- --against origin/<branch>` compares with another version, turn by turn. Always compare this way: other programs on the computer change the numbers more than most fixes do.
- `npm run stress -- --worst` also says which frames were slowest.
- `npm run stress -- --try "<code>"` runs some code in the game first, to see what a part of it costs.
- `npm run stress -- --live` plays at real speed and counts late frames.
- `npm run stress -- --memory` plays 10 whole matches and prints memory use and loading time.

Several runs on one computer take turns, so they don't measure each other. The other options are at the top of `scripts/stress.ts`.

## Where it stands

Measured on 24 December 2026 on an M2 Pro at 2560x1440, with `npm run stress -- --rounds 4`, against the version from before this work. Other programs were using the graphics card, so each frame counts at its quickest of four rounds.

| Scene                     | Half of the frames under | 99% under          | Under 16.7 ms     |
| ------------------------- | ------------------------ | ------------------ | ----------------- |
| Calm fight, lake          | 8.1 ms (was 9.2)         | 10.0 ms (was 9.6)  | 100% (was 100%)   |
| Everything at once, lake  | 12.2 ms (was 14.6)       | 16.4 ms (was 17.9) | 99.9% (was 93.5%) |
| Finisher, lake            | 10.5 ms (was 12.1)       | 15.8 ms (was 15.7) | 99.5% (was 99.5%) |
| Aftermath, lake           | 11.2 ms (was 14.0)       | 12.2 ms (was 15.0) | 100% (was 100%)   |
| All scenes in both arenas |                          | 15.9 ms (was 17.3) | 99.8% (was 98.0%) |

Counted as measured, interference included, 98.3% of all frames were under 16.7 ms (was 94.9%). The slowest frame left is the kill in a finisher, when the body is cut up: about 30 ms (was 42 to 45).

This was before swinging clothes, new fighter motion and bodies that come apart in 3D were added. With the clothes and the motion, 95.5% of the frames in "everything at once" were under 16.7 ms, so that scene is over the goal again.

## Why it draws 60 times a second, and not 120

The fight moves in 60 steps a second. Until December 2026, a 120 Hz screen got every picture twice, for twice the work.

Smooth motion at 120 Hz would need new pictures in between the steps, each within 8.3 ms. On an M2 Pro a calm frame takes about 8 ms and a bloody one 12 to 15, so it would only work at a visibly lower resolution. So the game draws each step once, on any screen. `Game.frame` in `src/main.ts` does this, and `e2e/input.spec.ts` checks it from 60 to 240 Hz. This is worth another look if a calm frame ever takes less than about 6 ms.

## Memory and loading

Measured on 24 December 2026 with all four 3D fighters, over 10 matches in both arenas:

| What                          | After the first match | After 10 more             |
| ----------------------------- | --------------------- | ------------------------- |
| Objects in memory             | 17.1 MB               | 20.1 MB (19.6 MB after 4) |
| Textures on the graphics card | 519 MB                | 539 MB                    |
| Drawing surfaces              | 135 MB                | 135 MB                    |
| Shapes on the graphics card   | 43 MB                 | 52 MB                     |

The game is ready to play 1.4 seconds after opening it from this computer.

## What keeps it fast

- Everything that piles up has a limit: loose organs, ropes of guts, drops, strands and stains. See the constants at the top of `src/fx.ts` and `src/gore.ts`.
- A body is cut up from a single picture that is read back once. The first picture of a fighter takes about 60 ms, so `Fx.rehearse` takes it before the fight starts.
- A 3D body is cut up by a worker (`src/world/carver.ts`) as soon as the fighters are chosen, for every way this pair can kill each other. So is the skeleton for the inside view. Cutting it in the game itself would take 70 to 330 ms. If a skeleton isn't ready yet, the scene goes on without the inside view.
- Most of a severed part uses the fighter's own vertices and textures. Only what a cut goes through is new.
- Loose organs have two shapes. The simple one is shown unless the camera comes close (`CLOSE` in `src/world/gore3d.ts`). Ribs and chunks of meat keep all their triangles.
- Fighters have two shapes as well: about 100,000 triangles close up, and 34,000 at fighting distance, in reflections and in shadows (`CLOSE` in `src/world/cards.ts`).
- Hair and clothes that swing are bent by the graphics card (`src/cloth.ts`). Two fighters together add 0.2 to 0.5 ms to an ordinary frame, and up to 0.9 ms to the heaviest ones.
- There is one renderer (`src/world/screen.ts`). Portraits and severed parts are drawn with it too, because a second one would keep its own copy of every texture.
- Blood mist looks its clouds up in a small texture. Up to 64 puffs overlap, so anything worked out per pixel there costs a lot in an ultimate.
- `World.setCast` gives fighters an empty bounding sphere. Otherwise three.js walks through every corner of a fighter the first time it shows one of their meshes, in the middle of the fight.
- `World.warm` prepares shaders before the first fight. Anything new that first turns up in the middle of a fight belongs there too.
