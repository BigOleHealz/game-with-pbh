# Adding a fighter

A fighter is two files: what they do, and what they look like. The fight rules in `src/sim.ts` never mention a fighter by name, so you should not need to touch them.

The examples below add someone called `nova`.

## 1. Moves: `src/fighters/nova.ts`

Copy whichever existing fighter is closer: `vesna.ts` is fast with long reach, `gozan.ts` is slow and heavy. Every field is explained in `src/moves.ts`.

Distances are in pixels with the fighter's feet at 0, and up is negative. Times are in frames, 60 to a second.

**Moves.** All fourteen are needed:

| Move                      | Input                                                                                                                                                                                   |
| ------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `lp`, `hp`, `lk`          | light, heavy, kick                                                                                                                                                                      |
| `cl`, `chp`, `clk`        | the same while crouching. `chp` should launch (`up`), `clk` should sweep (`kd`, `lvl: 'low'`)                                                                                           |
| `alp`, `alk`, `ahp`       | light, kick and heavy while jumping. `land` is how long a miss leaves them open on landing. Give `ahp` a `spike` so that it drives an airborne opponent into the floor and bounces them |
| `sp`, `fsp`, `dsp`, `bsp` | special with no direction, and while holding forward, down or back. They need a `name` for the move list, and so do the six attacks on the ground                                       |
| `super`                   | the lunge that starts the ultimate                                                                                                                                                      |

Nobody shares a punch or a kick, and `npm test` checks that. Give yours a reach and speed that suit the way they fight, and at least one that nobody else has. The fields under **Specials** work on any of them: Snooze's heavy has `duck`, and Stache's kick is `lvl: 'low'`.

**Projectiles.** Give a move a `proj` and it fires instead of hitting with its own `box`:

```ts
proj: { y: -150, speed: 14, box: [-25, -50, 50, 110] }
```

It works on any move except the air attacks and `super`. When `sp` fires, a fighter can only have one shot out, and pressing special again does `fsp`. A shot that flies straight has to leave a way out besides blocking: either high enough to duck (its box ends above -213), or low enough to jump (its box starts below about -205). `test/fair.test.ts` checks that against every fighter. Powered up, it can be too big for that. A shot can also be a lob (`vy` and `g`), a trap (`speed: 0`, with `at`, `arm` and `life`; it never catches someone still reeling from a trap) or a short-lived cloud (`life`).

**Specials.** Give all four a different use, so that no one of them is always the best choice. `test/specials.test.ts` checks that none beats another at everything. These fields make them special, and work for any fighter:

| Field             | What it does                                                                                      |
| ----------------- | ------------------------------------------------------------------------------------------------- |
| `lvl: 'crush'`    | can't be blocked, but any jump gets away from it                                                  |
| `pull`            | drags them in instead of pushing them away                                                        |
| `blink`           | vanishes, and comes back behind them                                                              |
| `ghost`, `duck`   | can't be touched, or slides under high attacks                                                    |
| `armor`           | takes a hit and keeps going, for a fighter with the `plates` trait                                |
| `parry`           | waits to be struck, then hits back                                                                |
| `rest`            | hits nobody, and gives back meter or health                                                       |
| `hold`            | keeps hold of anyone it hits and goes on like a throw: the same data, without a name or an escape |
| `bats`            | knocks shots back at whoever threw them, for as long as it can hit                                |
| `over`, `through` | how far off the floor nothing can hit it, and going through shots                                 |
| `stops`           | ends the walk or slide at the first person it hits                                                |
| `drop`            | jumps out of the picture and comes down on them. `s` is how long that takes                       |
| `hop`, `leap`     | how far the body leaves the floor and lunges. Only for show                                       |
| `roll`            | goes over head first while it lasts. Only for show                                                |

The CPU picks one by its fields and the distance (`suits` in `src/ai.ts`), so it can use a new fighter's specials without being told about them.

**Powered-up specials.** `amped` says what changes in each special when it is powered up for a third of the meter. Anything left out stays the same:

```ts
amped: {
  sp: { dmg: 14, kd: true },
  fsp: { dmg: 18, adv: 24 },
  dsp: { ghost: [1, 16] },
  bsp: { hs: 44 },
}
```

**Signature mechanic.** `trait` is the one thing this fighter has that others don't, shown as marks under the health bar. There are eight kinds: `wounds`, `plates`, `ammo`, `count`, `temper`, `drowsy`, `hunger` and `swaps`. `Trait` in `src/moves.ts` explains each one. Its `tip` is a line in the pause menu's move list. A new kind needs its rule in `src/sim.ts`, a colour in `src/hud.ts`, and a reaction in `src/main.ts`.

**Combos.** Three lists of moves, `easy` (three hits), `medium` (starts with a launcher) and `hard`. `'jump'` means holding up after the launcher hits. The CPU plays them, and `npm test` checks that every one works on every fighter, in the middle and in both corners.

```ts
combos: {
  easy: ['lp', 'lk', 'hp'],
  medium: ['chp', 'jump', 'alp', 'alk', 'ahp'],
  hard: ['lp', 'lk', 'chp', 'jump', 'alp', 'alk', 'ahp', 'chp', 'fsp'],
}
```

Two strings have to work for everyone, so that a beginner can pick any fighter: light, kick, heavy, and light, kick, down + heavy, up, light, kick, heavy. The tests check those too.

An attack chains into any stronger one: light, kick, heavy, special, ultimate. To make a combo reach, look at `kb` (how far a hit pushes), `adv` (how far the next one steps in) and `s` (how soon it lands).

**Throws.** Two of them, `fwd` and `back`. `path` says where the victim is held on each frame: how far in front of the thrower, how high, and how far they are tipped over. `hits` land on the way, and `end` is the last blow, which lets go. `turn` makes the thrower face someone they threw behind them.

```ts
back: {
  name: 'CAGE DROP',
  path: [
    { at: 0, x: 72, y: 0, rot: 0 },
    { at: 14, x: 72, y: 0, rot: 0 },
    { at: 24, x: 40, y: -190, rot: 60 },
    { at: 36, x: -140, y: 0, rot: 185, slam: true },
  ],
  hits: [],
  end: { at: 37, dmg: 14, y: -30, gore: 6, kind: 'blunt', vx: 5, vy: -9 },
  done: 64,
}
```

Nothing may happen in the first 14 frames, because the victim can still escape then.

**Ultimate.** If `super` connects, a scene takes over that nobody can interrupt: `ultra`, in a file of its own under `src/ultimates`. It says where both fighters are on which frames, counted from the hit. `own` and `foe` are lists of places: `x` is how far beyond the spot the victim was caught on, `y` how high (up is negative) and `rot` how far they are tipped over. In between they glide, or appear at once with `blink: true`. `hits` land on the way, and `end` is the last blow, which lets go.

```ts
export const ultra: Ultra = {
  name: 'SUPERNOVA',
  room: [120, 200], // how much floor it needs behind and ahead of the victim
  own: [
    { at: 0, x: -110 },
    { at: 60, x: 150, blink: true },
  ],
  foe: [
    { at: 0, x: 0 },
    { at: 40, x: 0, y: -160, rot: 30 },
  ],
  hits: [
    { at: 20, dmg: 3, y: -150, gore: 3, kind: 'blunt' },
    { at: 70, dmg: 4, y: -200, gore: 4, kind: 'slash' },
  ],
  end: { at: 120, dmg: 14, y: -200, gore: 7, kind: 'blunt', vx: 14, vy: -12 },
  fatal: {
    own: [{ at: 0, x: 150 }],
    foe: [{ at: 0, x: 0, y: -160 }],
    hits: [],
    kill: { at: 44, style: 'head', stop: 14 },
    end: 190,
  },
};
```

If the last blow kills, `fatal` follows instead of a knockout. It is a short scene of the same kind, and `kill.style` is one of the ways a body comes apart (below), or `flat`. Give each fighter one that no one else has.

From the button to the last blow it should take 3 to 5 seconds, which is an `end` between about 110 and 150. `test/ultimates.test.ts` checks that for every fighter in the roster, and also that the ultimate can be blocked, jumped over and punished, and that it stays between the walls. To make jumping it possible, `super` has a low `box`. `caught` is the taller one that counts if they are already being hit.

**Finishers.** Three of them: `finisher` on heavy, and in `endings` a `second` on kick and a `secret` on down + kick.

The first is a list of beats, each with the frames it runs on, then the kill:

```ts
finisher: {
  name: 'WISHBONE',
  zoom: 1.02,
  beats: [
    { do: 'close', to: 23, gap: 95 },
    { do: 'lift', from: 24, to: 139, over: 34, height: 305, turn: -90 },
  ],
  kill: { at: 140, style: 'tear', stop: 14 },
  end: 300,
}
```

| Beat     | What happens                                              |
| -------- | --------------------------------------------------------- |
| `close`  | slide in until `gap` away                                 |
| `blink`  | teleport `past` beyond the victim                         |
| `hit`    | one heavy blow                                            |
| `cut`    | a slash somewhere on the victim every few frames          |
| `lift`   | hoist the victim overhead, turning them by `turn` degrees |
| `strain` | blood squeezed out every few frames                       |

`kill.style` is how the body comes apart: `petals` (sliced), `tear` (pulled in half), `burst`, `cubes`, `waist` (cut in two), `head` (knocked off), `pop` (the head bursts), `thirds` (head, body and legs) or `split` (from top to bottom). The tests fail if two fighters' first finishers, or an arena's, end the same way.

Fighters are cut up for real, with flesh, fat, organs and bone on every face, and nothing has to be made for each one: the bones are worked out from the joints and the skin. A blade cuts clean, a pull tears, and a heavy blow crushes. `HOW` in `src/world/plans.ts` says which of those each style is, and where it cuts.

If a finisher needs something new, add a kind of beat to `Beat` in `src/moves.ts` and to `beat()` in `src/sim.ts`. Describe the action, not the fighter, so others can use it too.

The other two are scenes, like the end of an ultimate, and go in a file of their own, `src/finishers/nova.ts`. Its `endings` are the rules, and belong in the fighter's data:

```ts
export const endings: Record<Encore, Fatality> = {
  second: {
    name: 'EVENT HORIZON',
    room: [240, 200], // how much floor it needs behind and ahead of the victim
    own: [{ at: 0, x: -100 }],
    foe: [{ at: 0, x: 0 }, { at: 60, x: 0, y: -120, rot: 40 }],
    hits: [{ at: 24, dmg: 5, y: -250, gore: 4, kind: 'blunt', stop: 6 }],
    kill: { at: 140, style: 'gone', stop: 12 },
    end: 310,
  },
  secret: { ... },
};
```

Besides the styles above, a scene's `kill` can be `flat` (squashed), `gone` (they vanish, and the scene draws whatever is left) or `stays` (the body stays in the scene). With `stay: true` the winner doesn't celebrate either, for someone who has fallen asleep on the job. Make the secret one ridiculous.

## 2. Looks: `src/looks/models.ts`

A look is a 3D model and everything that makes it move like one particular person: colours, poses, faces. Copy a fighter's entry and change it piece by piece. `ModelLook` in `src/looks/model.ts` lists what can go in one, and [3D fighters](#3d-fighters) below says how the model is made. Punches, kicks and the way they carry themselves are in `src/looks/basics.ts` and `src/looks/acts.ts`.

- **Colours** (`pal`) come in two sets. The second is used when both players pick the same fighter. A name ending in `S` is the shaded version of that colour.
- **Poses** are lists of angles, explained at the top of `src/poses.ts`. `attacks` needs a wind-up and a hit for each of the fourteen moves.
- **Projectiles are solid.** Add the shape to `src/world/thrown.ts` with how it tumbles and what trails behind it, then name it in `THROWS` in `src/world/shots.ts`. Something that runs along the floor goes in `WAVES` there. Traps go in `TRAPS`, with their shapes in `src/world/traps.ts`.
- **`throws`** has the thrower's poses, and what their hands hold (`neck`, `waist` or `foot`) on which frames. While they hold something the arms bend to reach it by themselves.
- **`finisher(t)`** gives the pose for each frame, so its times should match the beats in step 1.
- **`acting`** is who they are when nothing is being hit, as `src/acting.ts` describes: how they breathe, what they do before a round or when left alone (`fidget`), how they win and lose, and how they stand waiting for a finisher (`beg`). Each step can set a face, open the hands, or put a hand to their own head (`touch`). Wind-ups, follow-through, weight and reactions to blows come by themselves from the moves' poses.
- **How they move** is `gait` in `acting`, as `Gait` in `src/footwork.ts` describes: the length of a stride, how long a foot stays down, and how much the hips, arms and head move with it. Give each fighter their own, and a `walk` and `jump` pose to go with it. Feet then stay where they were put down until the body has moved far enough for a step, and the rest comes by itself (`src/motion.ts`): turning round, pushing off, reaching for the floor, sinking on landing, being pushed from where a blow landed, trailing through the air, slumping against a wall, and lying over or against whatever stands where they fall. Without a `gait` a fighter goes straight from pose to pose.
- **How they get up** is `rise` in `acting`: poses for the 20 frames from flat on their back to their feet. Body turn goes from about -86 to 0. Without it they go straight to a crouch.
- **Faces** follow the fight: `feeling` in `src/acting.ts` picks pain, rage, smugness, terror and so on. `faces` changes an expression for one fighter, if the shared one doesn't suit them.
- **Motion blur** comes by itself (`src/world/swift.ts`), and so does turning from the hips through the shoulders to the head.
- **`ultra`** is how the ultimate looks and sounds, a `Show` from `src/ultimates/show.ts`. Write it next to the rules in `src/ultimates/nova.ts`, so that the frames can be read side by side. It has the colour the world turns (`dye`), the pose held while the name is up (`omen`), and for `scene` and `fatal` the poses, the camera's `shots`, and `cues` for sound and gore. `foeFaces` sets the victim's face: let them see it coming (`null` goes back to what they would feel by themselves). A shot with `look: 'head'` only shows a whole face from a `zoom` of about 3.6, with `h: -8` and `ease: 0.5`. Props are solid: `set` lists what is where, as for finishers, with `palm(own)` for the real middle of a hand, `aimed(own)` for the turn of something long held in it, and `roped` for a rope between two places. `draw` is for organs and ropes of guts, which end up in 3D too. Nothing flat is drawn over a cutscene: rings, neon slashes, impact frames and most of the blood on the lens are held back while one is on. Score them with `q.blow(stuff, force, layers)` on the frame of every hit and of the killing blow: the material (`src/blow.ts`) and force decide what flies off, the shake, the rumble and how far the music drops, and the layers are sounds from `src/foley.ts`. A frame with a cue of its own doesn't get the usual hit sounds or cries. `snaps(at, spot)` cuts to a close shot inside the victim just before that frame, and the bones there break on it, with their own sound and slow motion. The spots are `skull`, `jaw`, `neck`, `ribs`, `spine`, `hips`, `arm` and `leg`. `way` is the direction of the blow and `force` how badly they break. Use it for one or two blows of a scene, and leave about 25 frames before the kill or the next one. `build(from, blow)` drops the music for a rumble that swells until just before the kill, and `q.cry` takes the cries in `src/voices.ts`. `test/score.test.ts` fails if a hit has no blow of its own, if a kill has no build-up, or if two kills sound the same. Call `q.wound` when something hurts that isn't one of the `hits`. Impact frames, flashes, camera cuts and rolls are held back by themselves when flashing is reduced.
- **`ultra.world`** is the hallucination an ultimate opens: the arena burns away from the announcement until the last blow, and a world from `src/trips.ts` is there instead. Each has a `sky` and a `ground` in GLSL, the colour of the burning `edge`, and `set` for solid scenery, which stays more than 200 behind the fight line and rises out of the floor. `beat` jumps with every hit, `since` counts the frames of the scene, and `turn` goes from 0 to 1 at frame `turns`, for a world that changes halfway. With `fatal: true` it stays for the killing. A blocked or missed ultimate closes it at once. Keep the ground away from red, or guts don't show on it, and don't let anything float about that could be taken for something the fighter throws.
- **`cuts`**, in `src/finishers/nova.ts`, is how the three finishers look: a `Cut` each for `first`, `second` and `secret`. It has everything `ultra` has, and also `set` for solid 3D props (`src/world/props.ts` lists them; what is made of bone, wood or steel is sculpted in `src/world/brought.ts`, which is the place for new ones), `each` for things that go on for longer than one cue, `foe` for the victim's poses and `faces` for the winner's. Give the winner a face for every beat, or they shout from beginning to end. Use at least four `shots`: a wide one, a close-up of a face, one that moves, and the kill from far enough back to see all of it. Give each finisher one moment that nobody expects and that no other fighter has. Players can skip a finisher (`skip` in `src/main.ts`), which runs its rules to the end without the cues, so keep anything that matters out of those. `q.foe.hollow = true` opens a hole right through a 3D body. `kit.ts` has ropes of guts, severed heads, backbones and eruptions. Score every blow as in an ultimate, and call `q.cry('foe', null)` when they can no longer scream. List it in `src/finishers/index.ts`.

Nothing in `src/fighters` depends on this file, so the looks can change completely without touching how a fighter plays.

## 3. Add them to the roster

- `src/moves.ts`: import `nova` and add it to `roster`. This sets the order on fighter select, which makes room by itself.
- `src/endings.ts`: what becomes of them after they win the arcade ladder, as three short lines and the props around them. A test fails without one. The ladder itself needs nothing.
- `src/heard.ts`: add them to `HEARD`: their size, what a step of theirs sounds like, what they wear or hold that is heard when an arm or leg swings, what a hand and a foot land with, moves that land with something else, and what everything they throw sounds like when it leaves and when it hits. Layers are sounds from `src/foley.ts`, with a volume, a delay in seconds and a speed (slower is lower and bigger). The weight behind a blow is added by itself, and is the same for everybody. `test/sound.test.ts` fails if two fighters share a step, a punch, a kick or a shot, or if light and heavy blows are too much alike.
- `src/voices.ts`: add a voice to `VOICES`: how their throat sounds, their name, their three finishers and at least one line of their own. Lines are spelled in the sounds listed in `src/voice.ts`, with 1 or 2 after the vowels to stress. Don't imitate a real person. Their cries of pain are recordings of a man, played at the pitch of `throat.size`; `cast` picks someone else's instead, such as `'woman'` or `'pig'`, and `share` says which part of the man's recordings are theirs. No two fighters may scream with the same ones: cut new ones with `scripts/cut-recordings.mjs`. The build fails if you forget.
- `src/looks/models.ts`: add the entry to `MODELS`. The build fails if you forget.

## 4. Check it

- `npm test` checks that the numbers make sense, for example that every beat ends before the kill.
- `npm run dev`, then **WATCH A SLAUGHTER** or a two player fight. For a closer look, add `?debug` to the URL and run `g.start('nova', 'gozan', 'demo'); g.screen = 'fight'` in the console.
- The recorded fights in `test/replays.json` should not change. If you changed a fighter or the rules on purpose, run `npm run test:record` and commit the result.

## 3D fighters

Every fighter is a 3D model, the boss included. Their looks are entries in `src/looks/models.ts`. `src/looks/model.ts` holds the poses they share, and `src/puppet.ts` does the 3D drawing.

Except for Folly's, Vesna's, Gozan's and Swine Divine's, the models are likenesses of real people, so they are not in this repository. They belong in `models/`, which git ignores. Without its model, or with one from an older version of the tool below, a fighter is left off fighter select and the game says so. The rest of the game runs as usual. A published game says nothing about it.

Nibbles is made up, so that model is here: `src/looks/nibbles.glb`, built from nothing by `tools/build-nibbles.py`. It needs Python with the packages named at its top. A creature that isn't built like a person has a few switches of its own in `src/looks/models.ts`: `coat` dyes all of the fur for the second player, `bust` frames the portrait, and `gape` and `ajar` in the model's face say how far the jaw drops. Without `gape`, a mouth as small as Vesna's opens less far by itself, or it would be a round hole.

**Small fighters.** Everyone else's throws and cutscenes are set up for people of about 300 high. So whoever is a lot shorter swells up to that while they are held, dizzy or being finished (`puff` in `src/fighterView.ts`). Give their own attacks a `leap`, so that short arms are seen to reach as far as the rules say.

To add one from a picture or a scan, export a textured GLB from Meshy in the A-pose (no rigging needed), then reduce and rig it with [Blender](https://www.blender.org):

```bash
/Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup -P tools/rig-model.py -- character.glb models/nova.glb models/nova.face.json
```

Every model gets the same 70 bones, so a pose, a hand shape or an expression made for one fits all. Fingers that Meshy left grown together are cut apart, the lips are cut open, and the model gets eyeballs, eyelids, teeth, gums and a tongue. Forearms, upper arms and thighs have extra bones that share out a twist.

`nova.face.json` says where the face is. Measure it on a front view of the original scaled to 1.9 units tall with its middle at 0, as `[x, height]`, where x grows towards the right of the picture:

```json
{
  "eyes": [
    {
      "left": [-0.051, 0.788],
      "right": [-0.021, 0.79],
      "top": [-0.035, 0.796],
      "low": [-0.036, 0.786],
      "iris": [-0.034, 0.791],
      "colour": "#3f2c20"
    },
    {
      "left": [0.02, 0.791],
      "right": [0.049, 0.792],
      "top": [0.034, 0.798],
      "low": [0.035, 0.788],
      "iris": [0.034, 0.794],
      "colour": "#3f2c20"
    }
  ],
  "brow": 0.81,
  "chin": 0.671,
  "mouth": [
    [-0.027, 0.717],
    [0, 0.718],
    [0.027, 0.718]
  ]
}
```

`mouth` follows the line between the lips from one corner to the other. A landmark that is off shows at once, so look at every expression and every hand shape close up: `strain`, `rage` and `yawn` show the teeth, and `terror` the whole eye.

Hands have shapes, listed in `src/hands.ts`: `fist`, `open`, `splay`, `grip`, `point`, `pinch` and `palm`. A pose or an attack names one for both hands (`hands: 'splay'`) or one for each (`hands: ['point', 'fist']`). Without one, the hands are fists that come undone when a fighter is hurt, and they grip whoever is being held. Mouths follow the sounds in `src/voice.ts` by themselves.

Then add `nova` to `src/fighters` and the roster as above, and to `MODELS` in `src/looks/models.ts`. Their punches and kicks are in `src/looks/basics.ts`, where `hands` gives the hands another shape than a fist. The poses they share cover the other specials, but give it `dsp` and `bsp` in `attacks`. A special with a `hold` also needs an entry in `holds`, which is posed like a throw.

### Real skin, cloth, leather and metal

Meshy exports only colours, so everything on a model shines the same. Two more steps work out what each part is made of and store it in the model. `src/surface.ts` then lights skin, hair, cloth, leather and metal each in their own way, adds pores and weave up close, and leaves out the ink outline and the print dots.

Single hairs need no step of their own. When a fighter loads, `src/world/strands.ts` grows them wherever the model is marked as hair, along the locks it finds there. Eyebrows grow where the skin near `brow` is painted much darker than the rest of the forehead, and lashes along the edges of the eyelids. Hair on something that has none, such as a hat, means that spot has the wrong kind. Long hair that is combed straight wants `"sleek": 1` in the face file, or it looks like fur. Fur all over wants `fur` there instead: the spot on the face it spreads out from, and the height where the face begins. `"powder": 1` in the surface file is for a face that hardly shines.

1. Work out where each part of the texture is on the body (about 90 seconds). The first file is the original Meshy export:

   ```bash
   /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup -P tools/bake-surface.py -- character.glb models/nova.glb nova.npz
   ```

2. Say what the fighter wears in `models/nova.surface.json`. It describes a real person, so it stays in `models/` too:

   ```json
   {
     "eyes": [0.035, 0.76],
     "chin": 0.6,
     "parts": [
       { "kind": "skin", "colours": ["#d9a080", "#a86850"], "up": [0.5, 0.85], "side": [0, 0.12] },
       { "kind": "denim", "colours": ["#22304a", "#55657f"], "up": [-0.9, 0.05] }
     ]
   }
   ```

   Each spot becomes the allowed `kind` with the nearest colour. The kinds are skin, hair, cotton, denim, suede, leather, metal, felt and silk. `up`, `side` (distance from the middle) and `front` limit where a kind may be, in the model's units: it is 1.9 tall and its middle is at 0. `eyes` is how far out and how high the eyes are.

3. Paint it, with Python and `numpy`, `scipy` and `pillow`:

   ```bash
   python tools/paint-surface.py models/nova.glb nova.npz models/nova.surface.json check.png
   ```

   The model also gets a second, lighter list of triangles (`tools/simplify.py`), which the game shows unless the camera comes close. The game refuses a model without it, so this step is needed for every fighter.

   `check.png` shows every material in its own colour. If a part is wrong, change the zones or colours, rig the model again and repeat this step.

### A fighter nobody modelled

Folly has no Meshy export: `tools/sculpt-folly.py` builds the body out of simple shapes melted together, unwraps it and paints it. It also saves what each spot is made of, and `"kinds"` in `models/folly.surface.json` points there instead of listing colours. Everything after that is the same as for the others:

```bash
B="/Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup -P"
$B tools/sculpt-folly.py -- models/folly/raw.glb models/folly/kinds.npz
$B tools/rig-model.py -- models/folly/raw.glb models/folly.glb models/folly.face.json
$B tools/bake-surface.py -- models/folly/raw.glb models/folly.glb models/folly/maps.npz
python tools/paint-surface.py models/folly.glb models/folly/maps.npz models/folly.surface.json
mv models/folly.glb models/folly/painted.glb
python tools/loosen.py models/folly/painted.glb models/folly.cloth.json models/folly.glb
```

It can start as a copy for the next made-up fighter. Keep the joints where they are, and the eyes and mouth close to where Folly has them, and the rig fits. Git ignores `models/`, so add a finished model that is nobody's likeness with `git add -f`.

Gozan was made the same way by `tools/sculpt-gozan.py`, but his build is his own, so `models/gozan.face.json` says where his joints are instead of having `rig-model.py` look for them. `"joints"` gives them as side, front and up, for the left of the body, and `"asis"` keeps the size and place he was sculpted at. Give `bake-surface.py` a fourth argument, `asis`, to match. With `"unwrap"` the texture is laid out on the finished body instead of on the sculpture, which has a hundred times as many faces, and the script paints it in a second run:

```bash
$B tools/sculpt-gozan.py -- models/gozan/raw.glb models/gozan/kinds.npz
$B tools/rig-model.py -- models/gozan/raw.glb models/gozan/rigged.glb models/gozan.face.json
$B tools/bake-surface.py -- models/gozan/raw.glb models/gozan/rigged.glb models/gozan/maps.npz asis
$B tools/sculpt-gozan.py -- models/gozan/maps.npz models/gozan/paint.npz paint
cp models/gozan/rigged.glb models/gozan/painted.glb
python tools/paint-surface.py models/gozan/painted.glb models/gozan/maps.npz models/gozan.surface.json
python tools/loosen.py models/gozan/painted.glb models/gozan.cloth.json models/gozan.glb
```

Other keys for unusual bodies: `"hand"`, how much bigger the hands are than most; `"limits"`, how far out arms and legs reach and where the head starts; `"rigid"`, armour that follows one bone without bending (for a plate on a shoulder, also set `plate` in `src/looks/models.ts`, so that a raised arm slides out from under it); `"tusk"`, a tooth that stands outside the lips; and `"fangs"`, how much longer the eye teeth are.

In `src/looks/models.ts`, `tones` recolours skin, warm colours and pale cloth for the second player, and `crust` places the slabs of hide of a fighter with the `plates` trait (`src/world/crust.ts`). What a script paints as `fire` glows and flickers.

Vesna is made the same way by `tools/sculpt-vesna.py`, which keeps only her own shapes and colours and leaves the rest to `tools/sculpt.py`. `$B tools/sculpt-vesna.py -- picture.jpg face` renders the head from four sides in under a minute, and `body` the whole figure, so shapes can be tuned without building the model. Her files use a few things the other fighters don't:

- `"joints"` in `vesna.face.json` puts the skeleton where the sculpture was built around it, as `[to the side, to the front, up]` for the left half, instead of guessing from the shape.
- `"groups"` points to the file that says which part of the sculpture each spot belongs to, and `"hangs"` ties whole parts to a bone: hair to the head, a skirt partly to the thighs.
- In `vesna.cloth.json`, `"groups"` and a `"group"` per piece pick what swings by part, so hair in front of a scarf doesn't get mixed up with it.
- `carries` in her look is her sword, from `src/world/katana.ts`. The last number of a pose is its angle, `both` hands hold it whenever the far one is close to the hilt, and `sheathe` in a scene puts it away.
- `dyes` gives the second player's clothes, trimmings, seams and hair a colour each, instead of one for everything.

Swine Divine, the boss, is `tools/sculpt-swine.py`. His shapes are put together by `tools/clay.py`, which also writes down which bone moves each spot. Build him with the same seven commands as Gozan, with `swine` for `gozan`. `$B tools/sculpt-swine.py -- - - picture.png` shows him from four sides in a minute. For a body as far from a person's as his:

- `"weights"` in `swine.face.json` points to the bones that the sculptor chose, and Blender doesn't have to guess.
- `"big"` is how many times bigger than a person's the head is. The mouth, the lids and everything the face does grow with it, here and in the game.
- `"ball"` is the size of the eyeballs, 0.021 if it isn't there, and `"lids"` makes the eyelids thicker. If an eye comes through its lid when it shuts, use a smaller ball and thicker lids.
- `"hooves"` says that there are no fingers. The hand bones are there, but the whole hoof goes with the wrist.
- `wears` in his look is his halo and nose ring (`src/world/regalia.ts`), which follow the head without being part of the body.

### Hair and clothes that swing

The last step cuts loose what should hang loose, and `src/cloth.ts` swings it in the fight. A fighter without this step works, but its clothes stay stiff. Keep the painted model somewhere else, because a loosened one can't be loosened again:

```bash
python tools/loosen.py painted.glb models/nova.cloth.json models/nova.glb
```

`nova.cloth.json` lists the loose parts. It describes a real person too, so it stays in `models/`:

```json
{
  "parts": [
    {
      "name": "hem",
      "kind": "shell",
      "box": { "up": [-0.02, 0.33], "side": [-0.235, 0.235] },
      "crease": [-0.02, 0.03],
      "axis": [
        [0, 0.3, 0],
        [0, 0.005, 0]
      ],
      "columns": [0, 45, 90, 135, 180, 225, 270, 315],
      "closed": true,
      "under": [0, -0.1, 0.14],
      "stiff": 0.2,
      "drag": 0.12,
      "limit": 20
    },
    {
      "name": "string",
      "kind": "cord",
      "path": [
        [-0.012, 0.578],
        [-0.008, 0.255]
      ],
      "radius": 0.0045,
      "links": 5
    }
  ]
}
```

| Kind    | For                                    | What it does                                                           |
| ------- | -------------------------------------- | ---------------------------------------------------------------------- |
| `shell` | Vests, shirt hems, wide sleeves, tails | Cut free along the hem, with an inside and a body under it             |
| `soft`  | Hair, hoods, long sleeves, trousers    | Stays joined on all sides and only sways                               |
| `cord`  | Drawstrings                            | A new string that hangs free. The painted one is wiped off the clothes |

- `box` (and `cloth` and `not`, colours that belong to it and colours that don't) says which part of the model it is, in the same units as above. `mirror` does the other side as well.
- `axis` runs from where the part hangs to its lower end. `columns` are the angles around it where a chain hangs: 0 is the front. `closed` means it goes all the way around. A model has room for 80 links.
- A shell needs its real edge. `crease` finds a hem that hangs over cloth of the same colour, between two heights. `hem` draws it by hand as `[angle, height]`, and `drawn` says between which angles that replaces the crease.
- `under` is a place on the body with the colour that should show under the cloth.
- `stiff` is how strongly it goes back to its shape, `drag` how much the air slows it, `limit` how many degrees each link can turn, and `weight` how much gravity it feels. The model file carries them, so run the step again after a change.
- `out` is the way out of the body, and `slack` how far the part may go in the other way, in metres, so 0.03 is plenty. Hair that hangs from the head and down the back needs `"behind": "chest"` too. Without it, it comes out through the chest when the body leans and the head doesn't.
- Keep soft parts away from hands, cuffs and watches, or they stretch.

When a fighter is cut up, only the triangles of the closed body get flesh. Linings, cords and what clothes hide are cut along with it and settle on the piece they belong to.

Look at a jump, a landing, a throw and a knockdown close up. A slow hem looks like a skirt: make it stiffer and lower its limit.

What to look for before a fighter is done:

- In front of a bright green background, no green shows through an open mouth, the eyelids or spread fingers. A dark arena hides such holes.
- At fight distance the fighter stands out from every arena without an outline.
- With the head filling the screen, skin has pores and a soft shine, and leather, cloth, metal and hair all look different.
- The likeness, moves, wounds, second player colours and power-up glow are as before.
- Clothes and hair trail behind a dash and settle within a second, no body shows through them, and strings end up hanging straight down.
- The same fighter on both sides holds 60 frames a second at 2560 x 1440.
- Nothing from `models/` but Folly, Vesna, Gozan and Swine Divine, and no picture of the fighters who are real people, is in the commit.
