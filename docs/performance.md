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

Measured on 24 December 2026 on an M2 Pro at 2560x1440, with `npm run stress -- --rounds 6`. This includes the rebuilt fighters, swinging hair and clothes, and bodies that come apart in 3D. Other programs were using the graphics card, so each frame counts at its quickest of six rounds.

| Scene              | Under 16.7 ms, lake | Under 16.7 ms, slaughterhouse | 99% under, lake | 99% under, slaughterhouse |
| ------------------ | ------------------- | ----------------------------- | --------------- | ------------------------- |
| Calm fight         | 100%                | 100%                          | 9.1 ms          | 10.0 ms                   |
| Everything at once | 99.6%               | 99.9%                         | 16.2 ms         | 16.0 ms                   |
| Finisher           | 100%                | 100%                          | 15.7 ms         | 15.3 ms                   |
| Secret finisher    | 100%                | 100%                          | 15.6 ms         | 15.0 ms                   |
| Arena finisher     | 100%                | 100%                          | 14.1 ms         | 15.9 ms                   |
| Aftermath          | 100%                | 100%                          | 12.7 ms         | 12.2 ms                   |

The first, fifth and sixth rows are from just before ultimates and finishers were staged again for the 3D fighters, the others from just after. Those others together: 99.9% under 16.7 ms, and 99% under 15.8 ms. Counted as measured, interference included, 98.4% were under 16.7 ms.

The carnival, measured later the same day over four rounds: 99.8% of all frames under 16.7 ms, and 99% under 16.0 ms. By scene, 99% were under 10.3 ms (calm fight), 16.2 (everything at once), 16.1 (finisher), 15.0 (secret finisher), 15.0 (arena finisher) and 16.6 (aftermath). Its crowd and carousel cost the most. They have as few triangles as they can without looking like it, and the crowd and the far rides are left out of the reflection on the floor.

The operating theatre, measured on 2026-12-26 over four rounds: 100% of 2332 frames under 16.7 ms, and 99% under 14.6 ms (99.7% on time as measured, with everything else on the computer). By scene, 99% were under 10.8 ms (calm fight), 14.3 (everything at once), 16.0 (finisher), 14.6 (secret finisher), 14.2 (the arena's own finisher) and 13.4 (what is left).

The two newest fighters against Dusty in the lake, later that evening over three rounds on a quiet computer. The rows for Nibbles' second and secret finishers are from four rounds on a busy one:

| Finisher | Nibbles, under 16.7 ms | Folly, under 16.7 ms |
| -------- | ---------------------- | -------------------- |
| First    | 99.3%                  | 99.8%                |
| Second   | 99.1%                  | 99.8%                |
| Secret   | 100%                   | 99.8%                |

Nibbles' first one was at 83.8% in the same run before the fur, skin and cut flesh got cheaper. While other programs use the graphics card it still drops to about 91%.

On 26 December, after lamps that are out stopped costing time, over three rounds in all three arenas:

| Fight                   | Scenes                                       | Under 16.7 ms | 99% under |
| ----------------------- | -------------------------------------------- | ------------- | --------- |
| Stache against Snooze   | Everything at once, finisher, arena finisher | 99.8%         | 15.5 ms   |
| Nibbles against Nibbles | First and second finisher                    | 99.3%         | 16.1 ms   |

Of these, the one with the most late frames is the first finisher of two Nibbles in the lake: 98.6% under 16.7 ms over three rounds, and 99.1% over four. The late ones are nearly all among its first three.

Played at real speed on 26 December (`--live`), Ace against Dusty in all three arenas: none of 16,213 frames of finishers, secret finishers and arena finishers came late, and 3 of 6,963 with everything at once.

Played at real speed, before the new staging and at full resolution, 1 of 16,231 frames came late: the first one of the slaughterhouse.

Before any of this work, and before those features, "everything at once" was at 93.5% in the lake and 95.6% in the slaughterhouse.

## 120 pictures a second

The fight moves in 60 steps a second, and always will: matches and recordings depend on it. A screen that is faster than that gets pictures in between, which show everything part of the way from the last step to this one. Slow motion gets them on any screen.

- `Between` (`src/world/between.ts`) remembers where everything was a step ago. Limbs turn about their joints, the camera moves too, and whatever jumps, or is a new shot, is not joined up. The rules never see any of it. A new thing that moves needs nothing if it is an ordinary mesh, skeleton, `InstancedMesh` or `BatchedMesh`. Corners that move need the name `MOVES` on their list, instances that change places need `userData.from`, and `userData.still` leaves something out.
- At 120 Hz a new step is shown half of the way at once, and all of the way on the next picture. A blow that lands, which stops the fight for a moment, is shown whole at once.
- `World.arrange` does what is needed once a step (the scene, the sky or the mirror, the 2D sheet). `World.draw` makes each picture.
- `Pace` (`src/pace.ts`) goes back to 60 even pictures when a fifth of the last 30 refreshes of the screen came too late, and tries again after 4 to 32 seconds, or in the next fight.

Input lag, from a key press to the first picture that shows the attack, over 60 presses at different moments, simulated by calling `Game.frame` at the speed of the screen (it leaves out what the browser and the screen add):

| Screen | First seen, before | First seen, now | Whole pose, before | Whole pose, now |
| ------ | ------------------ | --------------- | ------------------ | --------------- |
| 60 Hz  | 16.7 ms            | 16.7 ms         | 16.7 ms            | 16.7 ms         |
| 120 Hz | 12.5 ms            | 12.6 ms         | 12.5 ms            | 21.0 ms         |

A picture has to take less than 8.33 ms for this. Measured on 26 December 2026 on an M2 Pro at 2560x1440, in fights between two CPU players run at 120 pictures a second without waiting for a screen. Each moment is a quarter of a second:

| Arena          | Fight                 | First 7 to 13 s, before | First 7 to 13 s, now | Whole match, now |
| -------------- | --------------------- | ----------------------- | -------------------- | ---------------- |
| Lake           | Ace against Dusty     | 83%                     | 92%                  | 83% (100 s)      |
| Slaughterhouse | Ace against Dusty     | 33%                     | 92%                  | not measured     |
| Carnival       | Ace against Dusty     | 11%                     | 91%                  | 25% (125 s)      |
| Theatre        | Ace against Dusty     | 17%                     | 88%                  | not measured     |
| Slaughterhouse | Stache against Snooze | not measured            | not measured         | 32% (89 s)       |

"Before" is two whole pictures for each step. The numbers are the share of moments under 8.33 ms. A match gets heavier as it goes on: in the lake the same fight goes from 5.8 to 8.1 ms a picture after 3000 steps. Loose organs are about 0.8 ms of that, all of it in their shader, and fighters about 0.6. In the carnival, half of the moments in an ultimate are under 7.8 ms, after a knockout under 9.4, and at the end of a match under 9.1. Ace's first finisher on a bloody floor has 53% of its moments under 8.33 ms in the lake, 44% in the slaughterhouse, 41% in the carnival and 37% in the theatre (a twentieth of a second each).

Tried and left out, because they saved nothing: sharing the sums of the two layers of light on flesh, and skipping wounds that are out of a pixel's reach. What is left to save would show.

`Pace` was played on the timings of those three matches, with pictures that cost 10% less, the same and 10% more, and with more and less room for late ones. It changes 1 to 8 times a minute, counting both ways. Before it waited 4 seconds, and up to 32, it was up to 18 times. None of this has been watched on a real 120 Hz screen yet, only measured and looked at picture by picture.

## Memory and loading

Measured on 24 December 2026 with all four 3D fighters, over 10 matches in both arenas:

| What                          | After the first match | After 10 more             |
| ----------------------------- | --------------------- | ------------------------- |
| Objects in memory             | 18.6 MB               | 22.1 MB (21.6 MB after 4) |
| Textures on the graphics card | 514 MB                | 534 MB                    |
| Drawing surfaces              | 135 MB                | 135 MB                    |
| Shapes on the graphics card   | 54 MB                 | 72 MB                     |

The game is ready to play 1.4 seconds after opening it from this computer. Since `World.warm` also draws what finishers need, it takes about 0.5 seconds longer (3.0 against 2.5, side by side on a busy computer).

## What keeps it fast

- Noise whose cells are whole numbers is looked up in a table (`known` in `src/world/materials.ts`).
- Lamps are skipped where a surface faces away from them, along with their shadow (`FACES` in `src/world/world.ts` and `src/surface.ts`).
- 2D effects that take up less than half of the screen each way go on a sheet of a quarter of the size, just as sharp (`Sheet` in `src/world/cards.ts`). Whatever draws there has to say where it will be (`bitsBox`, `trailBox`).
- Everything that piles up has a limit: loose organs, ropes of guts, drops, strands and stains. See the constants at the top of `src/fx.ts` and `src/gore.ts`.
- A 3D body is cut up by a worker (`src/world/carver.ts`) as soon as the fighters are chosen, for every way this pair can kill each other. So is the skeleton for the inside view. Cutting it in the game itself would take 70 to 330 ms. If a skeleton isn't ready yet, the scene goes on without the inside view.
- Most of a severed part uses the fighter's own vertices and textures. Only what a cut goes through is new.
- The depth of the main picture never leaves the graphics chip (`pic` in `src/world/world.ts`). Set `resolveDepthBuffer` and `storeMultisampledDepthBuffer` to false on any new target with `samples` whose depth nobody reads.
- A lamp that is out, or whose light doesn't reach a pixel, is skipped there before the costly part of its light is worked out (`src/world/world.ts` changes three.js's own shader, `src/world/stuff.ts` has its own).
- The sheet for 2D effects is only sent and laid over the picture when something has been drawn on it (`Sheet` in `src/world/cards.ts`), and ropes and strings of blood only up to the last one there is (`Tubes.trim` in `src/world/gore3d.ts`).
- Loose organs have two shapes. The simple one is shown unless the camera comes close (`CLOSE` in `src/world/gore3d.ts`). Ribs and chunks of meat keep all their triangles.
- Random numbers and small cells in skin, fur and flesh are looked up in small 3D textures (`src/noise.ts`). Only cells a few pixels wide come from there. Bigger ones would show how coarse it is.
- Streaks in hair and fur are worked out once per pixel, and not again for every lamp (`src/surface.ts`).
- A shader with `discard` in it makes the graphics card colour in everything that ends up hidden too. So fighters only wear the one that can have holes while they have a hole (`dressed` in `src/puppet.ts`).
- Fighters have two shapes as well: about 100,000 triangles close up, and 34,000 in fights, most of an ultimate, reflections and shadows (`CLOSE` in `src/world/cards.ts`). Only close-ups show the difference. The camera has to come closer for somebody small.
- Hair and clothes that swing are bent by the graphics card (`src/cloth.ts`). Two fighters together add 0.2 to 0.5 ms to an ordinary frame, and up to 0.9 ms to the heaviest ones.
- There is one renderer (`src/world/screen.ts`). Portraits and severed parts are drawn with it too, because a second one would keep its own copy of every texture.
- Blood mist looks its clouds up in a small texture. Up to 64 puffs overlap, so anything worked out per pixel there costs a lot in an ultimate.
- `World.setCast` gives fighters an empty bounding sphere. Otherwise three.js walks through every corner of a fighter the first time it shows one of their meshes, in the middle of the fight.
- What covers other things is drawn first: blood and fighters, then the scenery (`World.setStage`), then the floor. In the worst fights, lighting surfaces that blood then covered took over 1 ms.
- The sky and the floor's reflection take turns, one each frame, and are both redrawn when the camera cuts (`World.drawnFrom`).
- Shadows are drawn before any picture, and from the simpler fighters (`World.shadows`).
- The darkness where something meets the floor comes from one more shadow picture, drawn from under the floor looking up (`src/world/contact.ts`). It is made from the same shapes as the other two, so anything that casts a shadow grounds itself. Something flat that lies on the floor, such as a rail, needs `shadeSheet` over it.
- Scenery and the floor add up the lamps in a cheaper way than three.js does (`LAMPS` in `src/world/stuff.ts`).
- What takes long to make for an arena is made by the same worker while the menus are open (`src/world/ahead.ts`). Without that, the first fight in Hog Heaven would start 0.4 s later. Anything slow in a new arena belongs in its list.
- `World.warm` prepares shaders before the first fight. Anything new that first turns up in the middle of a fight belongs there too, or the game stops for 0.1 to 0.8 s when it does. It has to be drawn there, since the graphics card finishes a shader only then, and its shadow has to be drawn the way fights do it (`World.shadows`).
