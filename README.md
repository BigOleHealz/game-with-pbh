# HEMOTRIP 血幻

A one-on-one anime fighting game with Mortal Kombat levels of violence, set on a blood lake under a giant eye and in a neon slaughterhouse above the clouds. It runs in the browser.

Contains extreme cartoon gore and flashing lights, and the page says so before the game starts. **Settings**, on the title and pause menus, can reduce flashing effects and turn down or switch off screen shake and rumble.

## Run it

Needs Node 22.18 or newer.

```bash
npm install
npm run dev
```

Your browser opens on the title screen. Chrome is the best bet for frame rate.

## Public link

`render.yaml` describes a free static site on Render. It is not live until a Blueprint is created from this repo in Render (**New > Blueprint**). From then on, each push to the default branch is published if its tests and build pass. The 3D fighters in `models/` are not on GitHub, so the public site leaves them out. Anyone with the address can play it, even if the repo is private.

## Controls

|                                                                                 | Player 1        | Player 2 (or Player 1 when solo) |
| ------------------------------------------------------------------------------- | --------------- | -------------------------------- |
| Move, jump, crouch                                                              | `W A S D`       | arrow keys                       |
| Light / heavy / kick                                                            | `F` / `G` / `H` | `J` / `K` / `L`                  |
| Special: four of them, with no direction or while holding forward, down or back | `R`             | `I`                              |
| Powered-up special, for a third of the meter                                    | `G` + `R`       | `K` + `I`                        |
| Ultra, when the meter is full                                                   | `T`             | `O`                              |

- Hold back to block. Crouch-block sweeps, stand to block jump attacks. Between the blows of a string you can change from one to the other.
- **Shots:** duck the fastball and the horseshoe, and jump the crescent, the slipper and the waves along the ground.
- **Parry:** press back just before a hit lands, instead of holding it. It costs no health, you recover first, and whoever hit you is left open for a moment. Tapping back over and over never works.
- **Getting up:** hold forward or back while you are on the floor to roll that way, even past someone standing over you. A roll is slower than getting up on the spot, and its last moments can be hit or thrown.
- **Combo breaker:** press light + kick while you are being hit to burst out for half the meter, from the second hit on. The meter bar flickers white when you can. Ultras can't be broken.
- Double tap a direction to dash.
- **Things to throw:** stand at a boulder, a frozen hog, a drum of guts, a carousel horse, a tub of popcorn, a gas tank or a specimen jar and press light + heavy to lift it. Hogs, horses and tanks fly fast, drums, popcorn and jars hit hard, and a tank leaves the floor burning. Any attack then throws it, or slams it down up close. Block it for a quarter of the damage, duck under a throw, or hit the carrier to make them drop it. If it kills, it flattens. Each arena also has things with ideas of their own:
  - A **temple bell** (lake) goes over their head. They stand there ringing for a second, open to a hit.
  - An **impaling pole** (lake) flies far, sticks in them, slows them down and makes them bleed.
  - A **stone lantern** (lake) sets the floor on fire where it breaks, for both of you.
  - A **hog's head** (slaughterhouse) bounces off them, the walls and the floor, and can hit again.
  - An **angry fish** (slaughterhouse and carnival) bites and hangs on. If it misses, it hops after them.
  - A **giant's scalpel** (operating theatre) is faster than the pole and easier to carry, but does less when it lands.

  Something stuck in you? Press light + heavy to pull it out, and throw it back. What a pole, a fish or a fire does over time never takes the last of anyone's health.

- **Throws:** light + kick up close, and hold back to throw them behind you. A throw goes straight through a block, but loses to jumps and light attacks. Grabbed? Press light + kick at once to break free.
- **Wall smashes:** throw someone hard into either end of the arena (a rush, a sweep or a boulder will do it) and they stick to the wall, open to one more hit. After a throw the wall hurts, but there is no extra hit.
- **Hazards:** the blood lake has a mouth in the middle of the floor. When it opens and glows, get out before it bites. It hurts both players the same, can't be blocked, and can be switched off on the arena screen with up or down. Between bites, the giant eye picks the spot halfway between the fighters, stares at it, and burns it. In the slaughterhouse, a saw comes out of each end and runs the whole floor, so jump them. In between, a cleaver the size of a door drops halfway between the fighters. At the carnival, two trapdoors play a little tune before a clown comes out on a spring, and a mallet the size of a barrel swings down halfway between the fighters. In the operating theatre, two paddles charge up and send a current along the floor between them, low enough to jump, and a syringe as long as a car comes down halfway between the fighters.
- **Gates:** a wooden gate stands behind each player. Send someone flying into it twice, or throw a boulder at it once, and it comes down in pieces. It is back 25 seconds later.
- **Rising blood:** the vats behind the slaughterhouse fill up, and the lake reddens and rises with every bit of damage done in a match, until it covers the floor. The eye turns to look at the worst hits.
- **Battle damage:** every blow marks the spot where it lands. Clothes tear, skin bruises and splits, and ribs, bone and guts come out. Health returns each round, but wounds stay for the whole match.
- Down + heavy launches, down + kick sweeps.
- **Specials:** hold a direction and press special. There are no other stick motions to learn. Each fighter's four are listed below and in the pause menu's move list.
- **Powered-up specials:** press heavy + special together, with a direction or without, to spend a third of the meter on a stronger version. The meter bar is split into thirds. Three powered-up specials cost as much as one ultra.
- **Chains:** any attack that connects goes straight into a stronger one: light, kick, heavy, special, ultra. Up to three lights in a row. Press the next button early and it waits its turn.
- **Air combos:** when a launcher hits, hold up to jump after them, then light, kick, heavy. The heavy slams them into the floor and they bounce, so there is time for more. The same attack twice in a row, and they fall out of it.
- Light, heavy and kick are different attacks in the air. The harder the attack, the longer you are open if it misses.
- **Counter hits:** hit someone while they wind up or swing and it does 20% more damage and stuns for longer. You will see a blue flash and hear a rising note.
- **Rounds:** best of three, 60 seconds each, and the last ten count down aloud. If time runs out, more health wins. A double knockout or a dead heat goes to sudden death: one point of health each and 15 seconds, so the first clean hit takes it.
- **Finishers:** when END THEM appears, get close and press heavy, kick or down + kick. Each fighter has three: two gory ones, and a ridiculous secret whose name the pause menu hides until you have seen it. Light + kick feeds them to the arena instead: the mouth in the floor of the blood lake while the giant eye watches, the hook and cleaver in the slaughterhouse, the claw machine at the carnival, or the surgeon in the operating theatre. Nothing on the screen says so, but the mouth opens, or the hook, the claw or the clamps come down, as soon as the loser is there for the taking. Any other attack still ends in a messy knockout. To skip a finisher, press the ultra button while it plays, or pause and choose **Skip finisher**. Every control is in the pause menu's move list.
- **Voices:** the announcer calls rounds, kills, finishers, perfect wins and combos of five hits or more. While you can hear it, those words stay off the screen. With sound or voices off, they flash up as text instead.
- **Music:** the menus and each arena have a track of their own. It starts with drums and bass. Guitars, a melody and double-time drums come in, and it speeds up a little, as the fight gets bloodier: low health, the last ten seconds, the final round, ultimates and finishers.
- **Background:** under the music, the lake drips and its chains stir, the slaughterhouse hums and rattles, the carnival creaks in the wind, and somebody breathes through a hose in the operating theatre.
- **Settings** also has volume for master, music, effects and voices, graphics quality (automatic or fixed), and new keys and controller buttons for each player. Choices are saved in the browser, and **Reset to defaults** clears them.
- `P` or `Esc` pauses, for the move list, settings, restart and quit. `M` mutes.
- Two attacks pressed on the same frame: the stronger one comes out (ultra, special, heavy, kick, light), unless the two have a meaning together, as light + kick, light + heavy and heavy + special do.
- `` ` `` (above Tab) shows the input overlay: what each player holds, the buffered attack, the current move and frame, and how long each press took to reach the fight.

### Combos

↓ is down, ↑ is up, → is towards the opponent.

|          |                                             |
| -------- | ------------------------------------------- |
| Everyone | light, kick, heavy                          |
| Everyone | light, kick, ↓ heavy, ↑, light, kick, heavy |

Those two are all you need to know to pick up anyone. Each fighter also has three of their own:

|         | Easy                      | Medium                                   | Hard                                                                  |
| ------- | ------------------------- | ---------------------------------------- | --------------------------------------------------------------------- |
| Vesna   | light, kick, heavy        | ↓ heavy, ↑, light, kick, heavy           | light, kick, ↓ heavy, ↑, light, kick, heavy, land, ↓ heavy, ← special |
| Gozan   | light, kick, heavy        | ↓ heavy, ↑, light, kick, heavy           | kick, ↓ heavy, ↑, kick, heavy, land, ↓ heavy, ↑, heavy                |
| Dusty   | light, kick, special      | ↓ heavy, ↑, kick, heavy                  | light, kick, ↓ heavy, ↑, light, kick, heavy, land, ↓ heavy, ← special |
| Ace     | ↓ light, kick, ↓ special  | ↓ heavy, ↑, light, kick, heavy           | ↓ light, kick, ↓ heavy, ↑, light, kick, heavy, land, ↓ heavy, special |
| Stache  | ↓ light, heavy, ↓ special | ↓ heavy, ↑, kick, heavy, land, ↓ special | ↓ light, kick, ↓ heavy, ↑, kick, heavy, land, ↓ heavy, ↑, heavy       |
| Snooze  | light, heavy, ← special   | ↓ heavy, ↑, light, kick, heavy           | light, kick, ↓ heavy, ↑, kick, heavy, land, ↓ heavy, ← special        |
| Nibbles | light, kick, heavy        | ↓ heavy, ↑, light, kick, heavy           | light, kick, ↓ heavy, ↑, light, kick, heavy, land, ↓ heavy, ← special |
| Folly   | light, kick, heavy        | ↓ heavy, ↑, light, kick, heavy           | light, kick, ↓ heavy, ↑, light, kick, heavy, land, ↓ heavy, special   |

Each hit does less than the one before. A combo ends after 12 hits or 40% of a health bar, not counting an ultra.

### Arcade ladder

`ARCADE LADDER` on the title screen is a run for one player: three fights, each harder than the last, and then the boss in Hog Heaven. Win that one and your fighter gets an ending of their own. Left and right on the line set where the difficulty starts. Lose, and you try the same fight again, against someone slightly less sharp. A run takes about 10 minutes.

### Training

`TRAINING` on the title screen is a solo fight that never ends: health and meter come back, the clock stands still and nobody dies. Press `Backspace`, or `View` on a controller, to put both fighters back where they started.

The pause menu sets:

- **Dummy:** stands, crouches, jumps, blocks, or fights back at the CPU level chosen on the title screen.
- **Combo challenge:** the fighter's easy, medium or hard combo, shown as buttons under the fighters. Each lights up as its hit lands.
- **Hitboxes and frames:** where each fighter can be hit, where a swing can hit, and the startup, active and recovery frames of your last move, with how much sooner you recover than the dummy, at 60 frames a second.
- **Move list:** every attack and its input for both fighters.

**Xbox controllers** (one or two): stick or d-pad moves, `X` light, `Y` heavy, `A` kick, `B` special, `Y` + `B` powered-up special, `RB`/`RT` ultra, `Menu` pauses. In menus, `A` confirms and `B` goes back.

**CPU level:** on the title screen, left and right on `FIGHT THE CPU` pick `EASY`, `NORMAL`, `HARD` or `NIGHTMARE`. It is remembered. A harder CPU sees what you do sooner and makes better choices; health and damage are the same at every level.

**Quick start:** on fighter select, `Space` or `Menu` starts a solo fight at once, with whoever is highlighted.

- **Two players:** each player presses `A` on a controller (or `F` / `J` on the keyboard) to join. The screen shows who is P1 and P2, and your controller shakes when it joins. Any mix of controllers and keyboard works. Facing a controller, the keyboard player can use either half.
- A controller stays with its player until they press `B` on the character screen to leave.
- If a controller drops out, the fight pauses and names the player. Reconnect and press any button, or press `Enter` to move that player to the keyboard.

## Fighters

- **Vesna Kuroi**, the Pale Guillotine. Fast, long reach. Finishers: _Thousand Petals_ and _Unravelled_. A 3D fighter [sculpted by a script](tools/sculpt-vesna.py), like Folly.
- **Gozan**, Ash Oni of the Ninth Pit. Slow, hits like a truck. Finishers: _Wishbone_ and _Backbone_. Also a 3D fighter [sculpted by a script](tools/sculpt-gozan.py).
- **Nibbles**, Please Do Not Pet. Knee-high, furry, and older than the pit. Quick and hard to hit. Finishers: _Bite Sized_ and _Inside Job_.
- **Dusty**, **Ace**, **Stache** and **Snooze** are 3D fighters whose models are not on GitHub.
- **Swine Divine**, Holy Hog of Hog Heaven, waits at the top of the arcade ladder. Nobody can pick them. Also [sculpted by a script](tools/sculpt-swine.py).
- **Folly**, the Last Laugh. A jester who is never where they were, and never plays fair. Finishers: _Sawn in Half_ and _Hand Puppet_. Also a 3D fighter, but made up and [sculpted by a script](tools/sculpt-folly.py), so the model is here.

Everyone uses the same buttons, but no two fighters share a punch or a kick. Vesna cuts with a sword, Gozan hits with his claws, Nibbles bites, and the rest are bare-knuckle:

|         | How they fight up close                                                              | Only they have                                                                              |
| ------- | ------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------- |
| Dusty   | A stiff arm, a boot and both spurs, to keep people away                              | A haymaker that puts them on the floor                                                      |
| Ace     | The quickest hands, always stepping in, and a level two-handed swing                 | A light tag on the ground that has to be blocked low                                        |
| Stache  | Short elbows, knees and hooks that hurt                                              | A standing kick to the thigh that has to be blocked low                                     |
| Snooze  | Long, lazy slaps and kicks, and a belly flop                                         | Nods off and falls on them head first, under high attacks. His stretch also hits behind him |
| Nibbles | Throws the whole body at people: a hug with teeth, a dropkick, a headbutt from below | A heavy that bites and holds on, pulling them closer                                        |
| Folly   | Two fingers to the eyes, a pointed toe and a very open hand                          | A cartwheel that lands heels first                                                          |

|         | Special                                                           | → Special                                                                    | ↓ Special                                                     | ← Special                                      |
| ------- | ----------------------------------------------------------------- | ---------------------------------------------------------------------------- | ------------------------------------------------------------- | ---------------------------------------------- |
| Vesna   | Crescent Moon: a flying blade                                     | Guillotine Rush: a lunge                                                     | Petal Step: vanish and cut from behind                        | Exsanguinate: opens every wound at once        |
| Gozan   | Pit Wave: fire along the ground                                   | Bull Charge: runs through a hit                                              | Grave Stomp: a low quake on both sides                        | Skull Splitter: slow, and can't be blocked     |
| Dusty   | Hot Horseshoe: quick to throw                                     | Stampede: knocks them flat and runs over them, boots first                   | Bear Trap: waits on the floor                                 | Lasso: drags them in                           |
| Ace     | Fastball: the fastest shot                                        | Line Drive: a swing of the bat, which also sends shots back                  | Steal Home: a slide under high attacks                        | Curveball: drops in from above                 |
| Stache  | Ground and Pound: a takedown under high attacks, and four punches | Superman Punch: a leap over low attacks, and has to be blocked high          | Flying Knee: beats attacks as it starts                       | Come On Then: catches a strike and hits back   |
| Snooze  | Lost Slipper: a thrown slipper                                    | Sleepwalk: wanders through shots, arms out, into whoever is there            | Power Nap: rest to fill the meter, or to heal when powered up | Big Yawn: a cloud that makes them drowsy       |
| Nibbles | Hairball: a slow, wide one                                        | Cannonball: rolls in under high attacks, and has to be blocked low           | Peekaboo: under the floor and up behind them                  | Feeding Time: latches on, and can't be blocked |
| Folly   | Cut the Deck: a fast card                                         | Vanishing Act: gone, and right in their face, or behind them when powered up | Pop Goes: a jack-in-the-box that waits for company            | Low Blow: slow, short, and can't be blocked    |

Each fighter also has one thing nobody else has, shown as marks under their health bar:

- **Vesna, Open Wounds:** heavies and sword specials leave cuts, up to three. Exsanguinate tears them all open for extra damage.
- **Gozan, Ash Hide:** three plates of ash. During a charge or a splitter, a plate takes a hit for half the damage and he keeps coming. They grow back.
- **Dusty, Three Lucky Shoes:** three horseshoes to throw quickly one after another, then a wait for more.
- **Ace, Three Strikes:** every third special that hits does half as much damage again and sends them flying to the wall.
- **Stache, Short Fuse:** getting hurt fills the marks. When they are full, the next special is powered up for free.
- **Snooze, Contagious:** heavies and specials make the opponent drowsy. At three marks they fall asleep, and are open until they wake or get hit.
- **Nibbles, Never Full:** every bite goes down. At five marks Nibbles swallows, and gets some health back.
- **Folly, Switcheroo:** ↓ special again while the box is out trades places with it, twice before it needs a rest.

[How to add a fighter](docs/adding-a-fighter.md).

## How it is built

TypeScript, Vite and three.js, and nearly everything is generated in code: art, animation, speech, music and most sounds. The exceptions are the bones, the flesh, the crowd and the cries of pain, which are cut from public domain (CC0) recordings. [src/recorded/SOURCES.md](src/recorded/SOURCES.md) lists each clip, who made it and its licence. To change or add one, see `src/recordings.ts`. `npm run format` formats `src` and `scripts` with Prettier.

| File                                                                                                  | What it does                                                                                                                                                                                                                                                                                                   |
| ----------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/main.ts`                                                                                         | The game itself: rounds, reactions to hits, the main loop                                                                                                                                                                                                                                                      |
| `src/input.ts`, `src/seats.ts`                                                                        | Keyboard and controllers, and which player holds which                                                                                                                                                                                                                                                         |
| `src/overlay.ts`                                                                                      | The input overlay                                                                                                                                                                                                                                                                                              |
| `src/settings.ts`                                                                                     | What the player has chosen, saved in the browser                                                                                                                                                                                                                                                               |
| `src/menus.ts`, `src/screens.ts`                                                                      | What each button does on the title, fighter, arena, pause and results screens, and how those look                                                                                                                                                                                                              |
| `src/glyphs.ts`                                                                                       | Controller button and key icons in menu text                                                                                                                                                                                                                                                                   |
| `src/camera.ts`, `src/render.ts`                                                                      | Camera movement, and drawing each frame                                                                                                                                                                                                                                                                        |
| `src/world/`                                                                                          | The 3D scene: lights, shadows, the mirror in the floor, materials, and how 2D drawings stand in it                                                                                                                                                                                                             |
| `src/sim.ts`, `src/moves.ts`, `src/ai.ts`                                                             | Fight rules, frame data and CPU player. No rendering, so it can be tested in Node                                                                                                                                                                                                                              |
| `src/combos.ts`                                                                                       | Plays a fighter's combos, for the CPU and the tests                                                                                                                                                                                                                                                            |
| `src/stages.ts`, `src/arena.ts`                                                                       | Each arena as data, and the rules for its objects and hazards. No rendering here either                                                                                                                                                                                                                        |
| `src/things.ts`, `src/world/things.ts`, `src/mess.ts`                                                 | Things to throw that any arena can use: their rules, their looks, and what they sound like and spill                                                                                                                                                                                                           |
| `src/fighters/`                                                                                       | Each fighter's moves, projectile and finisher, as data                                                                                                                                                                                                                                                         |
| `src/ultimates/`                                                                                      | Each fighter's ultimate from start to finish: what it does, and its poses, camera, sound, gore and props                                                                                                                                                                                                       |
| `src/finishers/`                                                                                      | Each fighter's finishers, written the same way as the ultimates. `kit.ts` has the parts they share, and `lake.ts` is the blood lake's own                                                                                                                                                                      |
| `src/antics.ts`, `src/world/critters.ts`                                                              | Rare surprises behind a fight, such as a crow that steals an eye: what they do and how often they come, and their shapes. They never change the fight                                                                                                                                                          |
| `src/awards.ts`                                                                                       | The silly prizes on the results screen: what is counted, and what it takes to win one                                                                                                                                                                                                                          |
| `src/cinema.ts`                                                                                       | The camera during a killing: which shot is on, how it moves, and what is left on show afterwards                                                                                                                                                                                                               |
| `src/looks/`                                                                                          | Each fighter's colours, poses, and the way they carry themselves                                                                                                                                                                                                                                               |
| `src/entrances.ts`, `src/triumphs.ts`, `src/onstage.ts`                                               | How each fighter comes on before the first round and celebrates a win, as data, and what plays it. They never change the fight                                                                                                                                                                                 |
| `src/fighterView.ts`, `src/rig.ts`, `src/poses.ts`                                                    | What all fighters share: skeleton, stance, and how blows bend them                                                                                                                                                                                                                                             |
| `src/impact.ts`                                                                                       | How hard each kind of hit lands: pause, shake, gore, sparks and rumble, in one table                                                                                                                                                                                                                           |
| `src/fx.ts`                                                                                           | Blood, dismemberment, sparks                                                                                                                                                                                                                                                                                   |
| `src/gore.ts`, `src/shown.ts`                                                                         | Loose organs, bones, severed parts and intestines, and how they move (no drawing). `shown.ts` lists what a finisher holds up                                                                                                                                                                                   |
| `src/world/gore3d.ts`, `src/world/organs.ts`, `src/world/flesh.ts`, `src/world/blood.ts`              | How all of that looks in 3D: the shapes, the wet flesh, and blood in the air, in pools and on whatever it hits                                                                                                                                                                                                 |
| `src/world/cutting.ts`, `src/world/plans.ts`, `src/world/remains.ts`                                  | Cuts a 3D fighter into solid pieces: where each kind of kill cuts, and clean, torn or crushed faces with flesh and bone. `src/world/carver.ts` does it on another thread before it is needed, `src/world/raw.ts` is what the inside looks like, and `src/world/undone.ts` is a body without a head, or crushed |
| `src/limp.ts`, `src/world/ragdoll.ts`                                                                 | How those pieces fall, bend at their joints and come to rest                                                                                                                                                                                                                                                   |
| `src/world/skeleton.ts`, `src/world/inside.ts`                                                        | The bones of a 3D fighter, already in splinters, and the hole in the skin that shows them break                                                                                                                                                                                                                |
| `src/wounds.ts`                                                                                       | Wounds on the fighters themselves: where they were hit and how the match wears them down (no drawing). `src/puppet.ts` shows it                                                                                                                                                                                |
| `src/trips.ts`                                                                                        | The worlds that ultimates open in place of the arena                                                                                                                                                                                                                                                           |
| `src/post.ts`                                                                                         | Full-screen shaders: the sky, feedback trails, kaleidoscope, bloom, impact frames                                                                                                                                                                                                                              |
| `src/stage.ts`, `src/backdrops.ts`, `src/lake.ts`, `src/maw.ts`, `src/abattoir.ts`, `src/carnival.ts` | Builds the current arena, the list of arena scenery, and the scenery of the blood lake, the mouth in its floor, the slaughterhouse, and the haunted carnival (its shapes are in `src/world/fairground.ts`). `src/world/shapes.ts` has the shapes they share                                                    |
| `src/theatre.ts`, `src/world/surgery.ts`                                                              | The scenery of the operating theatre, and its shapes                                                                                                                                                                                                                                                           |
| `src/world/sculpt.ts`, `src/world/relics.ts`, `src/world/butchery.ts`                                 | Shapes for the scenery, sculpted in code when an arena is first shown: skulls, stones, ropes and tusks, and hogs, hooks and offal                                                                                                                                                                              |
| `src/world/stuff.ts`, `src/world/floor.ts`                                                            | What all of that and the floors are made of up close: stone, wood, bone, steel, paint, hide and meat, with wear, rust, wetness and blood                                                                                                                                                                       |
| `src/hud.ts`                                                                                          | What shows during a fight: slim bars, round marks, the clock, and one callout of a second at most. Keep words off the gore: how-tos go in the pause menu's move list                                                                                                                                           |
| `src/foley.ts`                                                                                        | The raw sounds: bones, wet meat, steel, stone. Each is built from noise and sine waves, in several takes                                                                                                                                                                                                       |
| `src/blow.ts`                                                                                         | What bone, flesh, blade, stone and so on do in a cutscene: spray, shake, rumble, and how far the music drops                                                                                                                                                                                                   |
| `src/recordings.ts`                                                                                   | Which sounds and cries are recordings. `scripts/cut-recordings.mjs` cuts them from the clips they came from                                                                                                                                                                                                    |
| `src/audio.ts`                                                                                        | Which of those sounds each hit is made of, plus the volumes, and how the music gives way to big hits and voices                                                                                                                                                                                                |
| `src/music.ts`                                                                                        | The music as written notes, one track for the menus and one for each arena, and how the fight sets its intensity                                                                                                                                                                                               |
| `src/band.ts`                                                                                         | The instruments that play it                                                                                                                                                                                                                                                                                   |
| `src/voice.ts`                                                                                        | The speech generator: a buzz for the throat and filters for the mouth                                                                                                                                                                                                                                          |
| `src/voices.ts`, `src/speaker.ts`                                                                     | How the announcer and each fighter sound and all their lines, and who says what when                                                                                                                                                                                                                           |

### Adding an arena

1. Describe it in `src/stages.ts`: size, music, objects, hazards and, if it has one, a finisher. `music` names a track in `src/music.ts`. Write a new one there: each instrument's part is a line of notes or drum hits, in one of four layers that come in as the fight gets tense. The tests fail if two arenas share a track.
2. Build it in a file of its own, like `src/lake.ts`, and list that in `src/backdrops.ts`. It needs a sky shader, lights, 3D scenery, one 3D model for each kind of object and hazard it uses, and a wall for its ends. World units are the ones the fight rules use, with y up, the floor at 0 and the fight at z = 0. Build props with `sculpt` and the helpers in `src/world/relics.ts`, say what each part is made of (`of(shape, 'steel', colour)`), join them, and draw them with `stuff(s)`. Use its `far` version for what never gets close. Finishers move the camera behind either fighter and right up to things, so nothing may be flat or empty from there. Give detailed props a simple stand-in for their shadow (`shade`), and measure: a frame has 16.7 ms.
3. Say what it sounds like: its background in `PLACES` in `src/air.ts` (beds of wind, water or a hum, and things far away now and then), and what its big objects are made of in `BULKS` in `src/heard.ts`, unless that is rock. A hazard should swell until it strikes: see `poise` in `src/audio.ts`.

Objects break when fighters are thrown into them, and return on a timer. Ones that can't be lifted are also knocked down by a thrown object. Give one `lift` numbers and fighters can pick it up and hit each other with it. The bell, pole, lantern, head and fish work in any arena: add `...pair('bell', 700)` to its objects, and their looks (`src/world/things.ts`), sounds and gore (`src/mess.ts`) come along. An arena can give one a look of its own by having the same name in its backdrop's `objects`. `stun`, `stick`, `bounces`, `hunts` and `fire` in `src/stages.ts` are for new ones, and go in `src/things.ts`. Hazards warn, hurt anyone standing in them, then rest. Keep them as far from one player as from the other, or leave out `x` to have one strike midway between the fighters. Give one a `to` and it runs from `x` to there while it strikes; send a pair past each other to be fair. If there are several kinds, give them the same total time so that they never strike together (tests check this). Every round starts with the arena whole again, but the blood on the floor stays.

An arena's `finisher` is started with light + kick during END THEM. It has to work for every fighter, so its beats use the poses that all of them share (`lift`, `hurl`, `win`), and `fly` moves the loser. The machinery that kills them is the backdrop's `finisher`. `shots` directs the camera, as in an ultimate. Leave it out and shots are worked out from the beats. The machinery is told while the finisher is only on offer, and should show itself then, since that is the player's only hint. For sounds, gore and poses of its own, write a `Cut` and list it in `FEASTS` in `src/cinema.ts`, as `src/finishers/lake.ts` does. The announcer's line goes in `FEASTS` in `src/voices.ts`.

`npm test` runs the fight logic tests. `npm run build` type-checks and builds to `dist/`. Adding `?debug` to the URL exposes `g` (the game) and `sheet(frames, every)` in the console.

`npm run balance` plays every pairing 4000 times, CPU against CPU, and prints win rates, round length, ultimates per round and the most used moves. With seven fighters and three arenas it takes several minutes; run it after changing a move, with `-- --matches 500` for a quick look or `-- --stage lake` for one arena. It exits with an error if player 1 wins a mirror match less than 47% or more than 53% of the time, or if a fighter wins under 45% against another. `npm run balance -- --matches 500 --skill 0.42` changes the number of matches and the CPU skill. It uses the reference CPU, which sees everything at once, so the menu's CPU levels can be tuned (in `CPU`, `src/ai.ts`) without moving the balance numbers or the recorded fights.

`npm run stress` times the bloodiest scenes on your own graphics card, and `-- --against <commit>` compares two versions. See `docs/performance.md` for how to use it, what the game aims for and what it costs.

`npm run ci` runs everything GitHub Actions runs on each push and pull request: type checks, tests, the build and a browser smoke test that starts a fight (first time only: `npx playwright install chromium`, or set `PW_CHANNEL=chrome` to use your own Chrome).

New or changed fight rules come with their own tests in `test/`. `test/replays.json` holds whole CPU fights, and `npm test` fails if any of them plays out differently. If you changed the balance or a rule on purpose, run `npm run test:record` and commit the new recording.

`npm test` also fails if line or function coverage of `sim.ts`, `arena.ts`, `moves.ts`, `ai.ts`, `seats.ts` and `fighters/` drops below 90%.
