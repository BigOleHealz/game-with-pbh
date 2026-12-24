# HEMOTRIP 血幻

A one-on-one anime fighting game with Mortal Kombat levels of violence, set on a blood lake under a giant eye. It runs in the browser.

Contains extreme cartoon gore and flashing lights. The title screen has a **Flashing effects: Reduced** option.

## Run it

Needs Node 22.18 or newer.

```bash
npm install
npm run dev
```

Your browser opens on the title screen. Chrome is the best bet for frame rate.

## Controls

| | Player 1 | Player 2 (or Player 1 when solo) |
|---|---|---|
| Move, jump, crouch | `W A S D` | arrow keys |
| Light / heavy / kick | `F` / `G` / `H` | `J` / `K` / `L` |
| Special (hold forward for a rush) | `R` | `I` |
| Ultra, when the meter is full | `T` | `O` |

- Hold back to block. Crouch-block sweeps, stand to block jump attacks.
- Double tap a direction to dash.
- Down + heavy launches, down + kick sweeps.
- Lights chain into anything on hit. Heavies and kicks chain into specials and ultras.
- **Finisher:** when END THEM appears, get close and press heavy.
- `P` or `Esc` pauses, `M` mutes.

**Xbox controllers** (one or two, plug in and press a button): stick or d-pad moves, `X` light, `Y` heavy, `A` kick, `B` special, `RB`/`RT` ultra, `Menu` pauses. In menus, `A` confirms and `B` goes back.

## Fighters

- **Vesna Kuroi**, the Pale Guillotine. Fast, long reach. Finisher: *Thousand Petals*.
- **Gozan**, Ash Oni of the Ninth Pit. Slow, hits like a truck. Finisher: *Wishbone*.

## How it is built

TypeScript and Vite, with no runtime dependencies and no asset files. All art, animation, sound and music is generated in code. `npm run format` formats `src` and `scripts` with Prettier.

| File | What it does |
|---|---|
| `src/main.ts` | The game itself: rounds, reactions to hits, the main loop |
| `src/input.ts` | Keyboard and controllers |
| `src/menus.ts` | Title, character select, pause and results screens, and their keys |
| `src/camera.ts`, `src/render.ts` | Camera movement, and drawing each frame |
| `src/sim.ts`, `src/moves.ts`, `src/ai.ts` | Fight rules, frame data and CPU player. No rendering, so it can be tested in Node |
| `src/fighterView.ts`, `src/poses.ts` | Skeleton, poses, cel shading, hair and cloth physics |
| `src/fx.ts` | Blood, dismemberment, sparks, manga lettering |
| `src/post.ts` | WebGL2 shaders: sky, lake, feedback trails, kaleidoscope, bloom, impact frames |
| `src/stage.ts`, `src/hud.ts`, `src/audio.ts` | Background, interface, synthesised sound |

`npm test` runs the fight logic tests. `npm run build` type-checks and builds to `dist/`. Adding `?debug` to the URL exposes `g` (the game) and `sheet(frames, every)` in the console.

`npm run balance` plays every pairing 4000 times, CPU against CPU, and prints win rates, round length, ultimates per round and the most used moves. It takes a few seconds, so run it after changing a move. It exits with an error if player 1 wins a mirror match less than 47% or more than 53% of the time, or if a fighter wins under 45% against another. `npm run balance -- --matches 500 --skill 0.42` changes the number of matches and the CPU level.

`npm run ci` runs everything GitHub Actions runs on each push and pull request: type checks, tests, the build and a browser smoke test that starts a fight (first time only: `npx playwright install chromium`, or set `PW_CHANNEL=chrome` to use your own Chrome).

New or changed fight rules come with their own tests in `test/`. `npm test` fails if line or function coverage of `sim.ts`, `moves.ts` and `ai.ts` drops below 90%.
