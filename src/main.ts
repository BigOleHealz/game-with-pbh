import { Vector3 } from 'three';
import { AI, CPU } from './ai.ts';
import { ANTIC_IDS, Antics, type AnticId } from './antics.ts';
import { Sound, swingOf } from './audio.ts';
import { BULKS, HEARD } from './heard.ts';
import { Awards, type Award } from './awards.ts';
import { BACKDROPS, type Scenery } from './backdrops.ts';
import { Camera, H, W, type Aim } from './camera.ts';
import { FighterView, PARTING, STRAIGHT } from './fighterView.ts';
import { STUFF, duckFor } from './blow.ts';
import { frame, reel, victor, type Reel } from './cinema.ts';
import { endingOf, LINES_AT, OVER } from './endings.ts';
import { Fx, type Drop } from './fx.ts';
import { CURTAIN, Hud } from './hud.ts';
import { blockFeel, hitFeel, impactFrames, type Feel } from './impact.ts';
import { clearQueue, held, listen, pressed, readPads, readPlayer, rumble, type Pad } from './input.ts';
import { LOOKS } from './looks/index.ts';
import { arenaOf, atTop, foe as nextFoe, levelOf, type Run } from './ladder.ts';
import { closeAll, key, padPress, rival, type ArenaPick, type Page, type Pick } from './menus.ts';
import { BOSS, CHARS, moveOf, ROSTER, type CharId, type MoveId } from './moves.ts';
import { tension } from './music.ts';
import type { PostState } from './post.ts';
import { HOME, met, pose, overlook, posing, shotOf, stands, type Bill } from './posing.ts';
import { ENTRANCES } from './entrances.ts';
import { TRIUMPHS } from './triumphs.ts';
import { placed, type Hand, type Turn } from './onstage.ts';
import { $, mk, arrange } from './render.ts';
import { PRIZE_AT } from './screens.ts';
import { Seats, type Mode } from './seats.ts';
import { Pace } from './pace.ts';
import { save, settings, type Action } from './settings.ts';
import { gnaw, mess, pull, scorch, type Mess } from './mess.ts';
import { noInput, OMEN, Sim, SPLAT, type Ev, type Input } from './sim.ts';
import { skin } from './touch.ts';
import { Speaker } from './speaker.ts';
import { Stage } from './stage.ts';
import { STAGES, type StageDef, type StageId } from './stages.ts';
import { Training } from './training.ts';
import type { Act, Angle, Cue, Show } from './ultimates/show.ts';
import type { Cry } from './voices.ts';
import { ahead } from './world/ahead.ts';
import { SHUT } from './world/inside.ts';
import { planId, type PlanId } from './world/plans.ts';
import { sculptPart } from './world/remains.ts';
import { World } from './world/world.ts';

const params = new URLSearchParams(location.search);
const STEP = 1000 / 60,
  /** How fast the game runs in slow motion. */
  SLOW = 0.38;
type Screen = 'title' | 'select' | 'arena' | 'versus' | 'ladder' | 'fight' | 'ending';
/** The menu music builds up towards the fight. */
const MENU = { title: 0.26, select: 0.4, arena: 0.6, versus: 0.75, ladder: 0.6, ending: 0.26 };

interface Scene {
  who: 0 | 1;
  cut: Reel['cut'];
  act: Act;
  part: 'omen' | 'scene' | 'fatal' | 'finale';
  n: number;
  /** While an ultimate is announced. */
  omen?: Show['omen'];
}

/** The camera when a match ends without a finisher. */
const LAST_BLOW: Angle[] = [
  { at: 0, zoom: 1.7, orbit: 0.35, on: 0.85, h: 200, cut: true, to: { zoom: 1.95, orbit: 0.15 } },
  { at: 42, zoom: 1.35, orbit: -0.3, on: 1, h: 90, rise: -40, cut: true, to: { zoom: 1.6, orbit: 0 } },
  { at: 112, zoom: 1.45, orbit: 0.3, on: 0, h: 220, rise: -120, cut: true, to: { orbit: 0.05 } },
];

/** What flies off things at the carnival. */
const SPLINTERS = ['#d9a35a', '#fff1d0', '#8a4a20', '#b81a24'],
  /** And in the operating theatre. */
  SPARKS = ['#fff', '#d8fff6', '#6fe0ff'],
  CONFETTI = ['#ffd98a', '#ff5a8a', '#4ad8c0', '#ffffff', '#ff9a30'];

/** Takes any call, and does nothing. It stands in for the sounds and the blood of a scene that is skipped. */
const NOTHING: unknown = new Proxy(() => {}, {
  get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : k === Symbol.iterator ? [][Symbol.iterator] : NOTHING),
  apply: () => NOTHING,
});

/** Ticks for which each arena is up while nobody knows which it will be. */
const TOUR = 90;

interface Swing {
  mv: MoveId;
  heavy: boolean;
}
export class Game {
  world = new World($('gl'));
  hudC = $('hud').getContext('2d')!;
  fx = new Fx();
  hud = new Hud();
  stageId: StageId = 'lake';
  stage!: Stage;
  /** Every arena that has been shown, since they take a moment to build. */
  private stages = new Map<StageDef, Stage>();
  snd = new Sound();
  speaker = new Speaker(this.snd);
  sim!: Sim;
  views!: [FighterView, FighterView];
  ais: [AI, AI] = [new AI(0), new AI(1)];
  screen: Screen = 'title';
  mode: Mode = 'demo';
  /** Which line of the current list is lit, and where to return to when a page on top of it closes. */
  menu = 0;
  under: number[] = [];
  page: Page = null;
  /** Whose controls are being changed, and the action waiting for its new key or button. */
  binds: { player: 0 | 1; pad: boolean } = { player: 0, pad: false };
  binding: Action | null = null;
  /** Reset has been chosen once, and needs choosing again. */
  sure = false;
  /** Whose moves the move list shows. */
  moveList: 0 | 1 = 0;
  /** What was used last, so that hints show the right buttons. */
  device: 'keys' | 'pad' = 'keys';
  pick: [Pick, Pick] = [ROSTER[0], ROSTER[1]];
  arenas = Object.keys(STAGES) as StageId[];
  arena: ArenaPick = this.arenas[0];
  /** Whether arenas use their hazards. Switched on the arena screen. */
  hazards = true;
  /** Blows on their way, which have not been heard yet. */
  private swings: [Swing | null, Swing | null] = [null, null];
  /** Which feet were on the floor a tick ago. */
  private feet = [
    [true, true],
    [true, true],
  ];
  locked = [false, false];
  seats = new Seats();
  /** A solo fight against a dummy, for practice. */
  practicing = false;
  training = new Training();
  /** Who is introduced before the first round, and for how many ticks that has been going on. */
  bill: Bill | null = null;
  /** What the winner of the match does with it, from tick n on. Its results are up as of `up`. `dir` is ahead. */
  encore: { turn: Turn; n: number; up: number; home: number; dir: 1 | -1 } | null = null;
  /** Ticks for which the results have been up. Below 0, they aren't yet. */
  get tally() {
    return this.encore ? this.encore.n - this.encore.up : this.sim.pt;
  }
  /** The ladder was chosen on the title, and the climb once it is under way. */
  climbing = false;
  run: Run | null = null;
  /** Ticks into the ending on screen, how many of its lines are up, and the camera's shot. */
  tale = { n: 0, lines: 0, shot: -1 };
  /** Counts down after each player's last press, to light up their name on the select screen. */
  lit = [0, 0];
  /** Reduced flashing. */
  get calm() {
    return settings.calm;
  }
  set calm(on: boolean) {
    settings.calm = on;
    save();
  }
  paused = false;
  /** Input overlay, toggled with the ` key. */
  showInput = false;
  /** What each fighter was told to do on the last step. */
  inp: [Input, Input] = [noInput(), noInput()];
  /** Milliseconds since the pause began. */
  pausedFor = 0;
  t = 0;
  cam = new Camera();
  scale = 2;
  slow = 0;
  acc = 0;
  /** Milliseconds that there has been time for another picture. */
  private due = 0;
  /** Whether there has been a tick since then, and how much of the last one has been shown. */
  private fresh = false;
  private shown = 1;
  /** Whether a fast screen gets more than 60 pictures a second right now. */
  pace = new Pace();
  p: PostState = {
    time: 0,
    trip: 0.2,
    gore: 0,
    spill: 0,
    shock: 0,
    glare: 0,
    kal: 0,
    cine: 0,
    show: 0,
    melt: 1,
    lime: [0, 0],
    lens: [],
    curtain: null,
    dye: [1, 1, 1],
    wash: 0,
    world: null,
    gone: 0,
    since: 0,
    beat: 0,
    turn: 0,
    calm: 0,
    blink: 0,
    look: [0, 0],
    ca: 0,
    impact: 0,
    flash: 0,
    fcol: [1, 1, 1],
    lines: 0,
    focus: [0.5, 0.5],
    dark: 0,
    waves: [],
  };
  /** Surprises in the background of a fight, and the ones players have had lately. */
  antics!: Antics;
  private had: AnticId[] = [];
  /** Counts what the prizes on the results screen are for. */
  awards = new Awards();
  prizes: Award[] = [];
  imp: number[] = [];
  tripKick = 0;
  /** Blood spilled this match, 0 to 1. `p.spill` follows it. */
  spilt = 0;
  /** Where the last violent thing happened, which the sky may look at. */
  shockAt = 0;
  kalT = 0;
  cineT = 0;
  /** The last frame of an ultimate whose sounds and gore have been set off. */
  private cued = 0;
  /** The camera is up close, on bones that break. Nothing may get in front of them. */
  xray = false;
  /** This tick belongs to a scene that has something planned for it, sound included, so the usual noises of a
   *  hit would only get in its way. */
  private staged = false;
  /** The hardest that a scene has shaken the controllers on this tick. */
  private felt = 0;
  hot = 0;
  /** Watching frame times, to lower the resolution if that helps. */
  private adapt = {
    on: true,
    last: 16,
    slow: 0,
    trial: null as { from: number; n: number; avg: number } | null,
  };
  /** Who rattles in the current hit pause, how far, and how many ticks of it there were. */
  private struck: { who: 0 | 1; by: number; of: number }[] = [];

  constructor() {
    this.snd.pace = () => (this.slow > 0 ? 1 / SLOW : 1);
    this.fx.landed = (p) => this.snd.land(p.kind, Math.min(1, Math.abs(p.vy) / 16));
    this.start(ROSTER[0], ROSTER[1], 'demo');
    this.screen = 'title';
    this.setQuality();
    this.world.warm(ROSTER);
    void ahead(sculptPart).then(() => this.furnish());
  }

  /** Apply the chosen graphics quality: a fixed resolution, or one that follows the frame rate. */
  setQuality() {
    const q = settings.quality;
    this.scale = { auto: 2, high: 2, medium: 1.5, low: 1 }[q];
    this.adapt = { on: q === 'auto', last: 16, slow: 0, trial: null };
    this.resize();
  }
  /** Drop internal resolution only if that really speeds things up. A browser capped at 30fps
   *  (low power mode, hidden window) looks slow too, but fewer pixels won't help it. */
  quality(dt: number) {
    const a = this.adapt;
    if (document.hidden || !a.on || dt >= 100) return;
    a.last += (dt - a.last) * 0.05;
    if (a.trial) {
      if (++a.trial.n < 90) return;
      if (a.last > a.trial.avg * 0.85) {
        this.scale = a.trial.from;
        this.resize();
        a.on = false;
      }
      a.trial = null;
      a.slow = 0;
      return;
    }
    a.slow = dt > 24 ? a.slow + 1 : Math.max(0, a.slow - 0.5);
    if (a.slow > 70 && this.scale > 1) {
      a.trial = { from: this.scale, avg: a.last, n: 0 };
      this.scale = this.scale > 1.5 ? 1.5 : 1;
      this.resize();
    }
  }

  start(a: CharId, b: CharId, mode: Mode) {
    this.pace.reset();
    this.mode = mode;
    this.encore = null;
    this.setStage(STAGES[this.stageId]);
    this.fx.clear(true);
    this.world.shots.clear();
    this.hud.call = null;
    this.snd.release();
    this.struck = [];
    this.p.gore = this.p.spill = this.spilt = this.p.shock = this.p.gone = this.p.beat = 0;
    this.imp = [];
    this.p.waves = [];
    this.world.set([]);
    const seed = params.has('seed') ? Number(params.get('seed')) : (Math.random() * 1e9) | 0;
    this.sim = new Sim(a, b, seed, this.stage.def, this.hazards);
    this.surprise(seed);
    this.views = [new FighterView(a, false), new FighterView(b, a === b)];
    this.world.setCast(this.views);
    this.fx.solids = [
      ...this.views.map((v, i) => ({
        holds: (x: number, y: number, z: number) => !this.sim.f[i].hidden && v.holds(x, y, z),
        take: (d: Drop) => v.take(d),
      })),
      ...this.stage.solids(this.sim, this.world.splashes),
    ];
    this.ais = [new AI(0, 0.6), this.opponent(mode)];
    this.snap();
    // to another place, except when practice only puts everyone back
    this.p.melt = this.practicing && this.screen === 'fight' ? 0 : 1;
  }
  /** Put someone else on side i of a menu that shows fighters off. The other one stays as they are. */
  swap(i: 0 | 1, ch: CharId, alt: boolean) {
    this.sim.f[i].ch = ch;
    this.views[i] = new FighterView(ch, alt);
    this.world.setCast(this.views);
    this.settle(i);
  }
  /** Both players choose again, with nothing left of the last fight. */
  lineUp() {
    const { mode, sim } = this;
    this.speaker.hush();
    this.start(sim.f[0].ch, sim.f[1].ch, 'demo');
    this.sim.ev.length = this.sim.arena.hazards.length = 0;
    this.mode = mode;
    this.screen = 'select';
  }
  /** Get the next match's surprises ready. All of them come round before any comes back. */
  private surprise(seed: number) {
    this.antics?.stop();
    this.had.push(...(this.antics?.done ?? []));
    if (this.had.length > ANTIC_IDS.length - 3) this.had = this.had.slice(-2);
    const { fx, snd } = this;
    this.antics = new Antics(
      seed,
      {
        gore: fx.gore,
        blood: (x, y, z, dir, n, pow) => fx.blood(x, y, dir, n, pow, 1.4, z),
        stain: (x, z, r) => fx.stains.push({ x, z, r, vx: 0, vz: 0 }),
        sound: (s) => snd.antic(s),
      },
      this.had,
    );
    this.awards = new Awards();
    this.prizes = [];
  }
  private opponent(mode: Mode) {
    return new AI(1, mode !== '1p' ? 0.5 : this.run ? levelOf(this.run) : CPU[settings.cpu]);
  }
  /** Whether what is on screen is a practice fight, and not the demo behind a menu. */
  get inPractice() {
    return this.practicing && this.screen === 'fight';
  }
  /** Back to the starting places, at once. The blood and the battle damage stay. */
  resetPractice() {
    clearQueue();
    this.training.reset(this.sim);
    this.ais[1] = this.opponent('1p');
    this.fx.clear();
    this.world.shots.clear();
    this.hud.call = null;
    this.struck = [];
    this.slow = 0;
    for (const i of [0, 1] as const) if (this.views[i].wounds.belly) this.gut(i);
    this.snap();
  }
  private build(def: StageDef, scenery?: Scenery) {
    if (!this.stages.has(def)) this.stages.set(def, new Stage(def, this.world.shared, scenery));
    return this.stages.get(def)!;
  }
  /** Get the other arenas ready on the title and while fighters are chosen. Otherwise the picture would stand still
   *  for a third of a second when each is first shown. */
  private async furnish() {
    const rest = async () => {
      do await new Promise((ok) => setTimeout(ok, 250));
      while (this.screen !== 'title' && this.screen !== 'select');
    };
    for (const def of Object.values(STAGES)) {
      await rest();
      // whoever was quicker has made it already
      if (this.stages.has(def)) continue;
      const scenery = BACKDROPS[def.backdrop].build(this.world.shared);
      await rest();
      if (this.stages.has(def)) continue;
      const stage = this.build(def, scenery);
      await rest();
      await this.world.prepare(stage, rest);
    }
  }
  private setStage(def: StageDef) {
    if (this.stage?.def === def) return;
    this.stage = this.build(def);
    this.fx.fit(def);
    this.world.setStage(this.stage);
  }
  snap() {
    for (const i of [0, 1] as const) this.settle(i);
  }
  /** Let a fighter who has just turned up get into their stance. */
  settle(i: 0 | 1) {
    for (let k = 0; k < 40; k++) this.views[i].update(this.sim.f[i], this.sim);
  }
  resize() {
    this.world.resize(W * this.scale, H * this.scale);
    const h = $('hud'),
      d = Math.min(2, devicePixelRatio || 1);
    h.width = W * d;
    h.height = H * d;
  }

  /** The air shakes in a ring round a place. `from` is how far out it starts, of 1. */
  wave(x: number, y: number, a: number, from = 0) {
    const [u, v] = this.cam.toScreen(x, y);
    // up close, a strong one would hide what it comes from
    if (this.fx.close) a *= 0.35;
    this.p.waves.push([u, v, from, a]);
    if (this.p.waves.length > 4) this.p.waves.shift();
    this.p.focus = [u, v];
    if (!this.calm) this.world.flash(x, y, a);
  }
  /** Something violent at x: the stage takes notice. `blood` is about how much health it cost. */
  shock(x: number, power: number, blood = 0) {
    // the stands at the carnival have a lot to say about it
    if (power > 0.42 && this.p.shock < 0.3 && this.stage.def.backdrop === 'carnival') this.snd.crowd();
    this.p.shock = Math.max(this.p.shock, power);
    if (power) this.shockAt = x;
    this.spilt = Math.min(1, this.spilt + blood / 260);
  }
  impact(seq: number[]) {
    // in a cutscene, this is the moment to see
    if (!this.calm && !this.fx.close) this.imp = [...seq];
  }
  flash(a: number, c: [number, number, number]) {
    this.p.flash = this.calm ? a * 0.2 : a;
    this.p.fcol = c;
  }

  on(e: Ev) {
    const { fx, hud, snd, sim } = this;
    switch (e.e) {
      case 'round':
        fx.clear();
        this.world.shots.clear();
        fx.lens.length = 0;
        this.views.forEach((v) => {
          v.bloody *= 0.6;
          // an ultimate that killed them may have taken their head and eaten the rest. For the next round they are whole
          Object.assign(v.warp, STRAIGHT);
          v.spent = v.hollow = false;
          v.gnawed = null;
        });
        // whoever had their guts hanging out still does
        for (const i of [0, 1] as const) if (this.views[i].wounds.belly) this.gut(i);
        hud.say(sim.f[0].wins + sim.f[1].wins === 2 ? 'FINAL ROUND' : `ROUND ${e.n}`);
        snd.gong();
        // a sudden death says so in sound and color
        if (sim.sudden) {
          snd.boom();
          this.flash(0.6, [1, 0.05, 0.1]);
        }
        break;
      case 'tick':
        snd.tick(e.n);
        break;
      case 'draw':
        snd.gong();
        break;
      case 'fight':
        hud.say('BLEED!', 38);
        snd.boom();
        this.wave(this.cam.x, -150, 0.9);
        break;
      case 'whoosh': {
        // hands that reach for somebody are there at once, and a blow is heard when it comes: see swing()
        const { st, mv } = sim.f[e.who];
        if (st === 'attack' && mv) this.swings[e.who] = { mv, heavy: e.heavy };
        else snd.whoosh(e.heavy);
        break;
      }
      case 'jump':
      case 'dash':
        fx.splash(e.x, 8);
        snd.leap(e.by?.ch);
        break;
      case 'land':
        fx.splash(e.x, 10);
        fx.gore.jolt(e.x, 110, 5);
        // a shot that hit nobody, or both feet at once
        if (e.by?.mv) snd.play(HEARD[e.by.ch].thrown?.[e.by.mv]?.land ?? []);
        else if (e.by) snd.step(e.by.ch, this.stage.def.wall, 0.45);
        break;
      case 'slam':
        fx.splash(e.x, 30, 1.5);
        fx.gore.jolt(e.x, 260, 9);
        this.stage.jolt(sim, e.x, 1);
        this.cam.shake = Math.max(this.cam.shake, 9);
        this.cam.kick(0, 12, -1);
        // 7 is a trip, and 24 is off somebody's shoulders
        snd.fall(e.hard ? Math.min(1, Math.max(0, (e.hard - 7) / 17)) : 0.7, e.by && HEARD[e.by.ch].size);
        fx.blood(e.x, -10, 1, 14, 0.6, 3);
        break;
      case 'shoot':
        snd.play(HEARD[e.ch].thrown?.[e.mv]?.out ?? [['wet', 0.4]]);
        fx.ring(e.x, e.y, 90, LOOKS[e.ch].pal[0].glow);
        break;
      case 'block':
        {
          // blue, metal and bloodless, so it can't be taken for a hit
          const feel = blockFeel(e.power);
          this.where(e, ({ x, y }) => {
            fx.sparks(x, y, -e.dir, feel.sparks, ['#8ff4ff', '#fff', '#36f0ff']);
            fx.guard(x, y, e.dir, 70 + feel.shake * 5);
          });
          snd.block(e.power, e.by);
          this.cam.shake = Math.max(this.cam.shake, feel.shake);
          this.cam.kick(e.dir, feel.kick);
          if (e.vic !== undefined) {
            this.land(e.vic, feel);
            this.views[e.vic].shove({
              ...e,
              force: { light: -0.15, heavy: 0.1, special: 0.2, kill: 0.3 }[e.power],
            });
          }
        }
        break;
      case 'hit': {
        const counter = !!e.counter,
          feel = hitFeel(e.power, counter),
          big = e.power !== 'light',
          live = sim.phase === 'fight' && e.power !== 'kill',
          g = Math.max(e.gore, feel.gore);
        // badly hurt, and hit hard: their guts start to hang out
        if (big && sim.f[e.vic].hp < 50) this.gut(e.vic);
        this.views[e.vic].wound(
          {
            x: e.x,
            y: e.y,
            dir: e.dir,
            force: { light: 0.12, heavy: 0.5, special: 0.7, kill: 1 }[e.power] + (counter ? 0.2 : 0),
            slash: e.kind === 'slash',
          },
          this.views[e.vic ? 0 : 1],
        );
        const { staged } = this,
          { armed } = this.views[e.vic ? 0 : 1].look,
          cut = -0.5 * e.dir + (Math.random() - 0.5);
        this.where(e, ({ x, y }) => {
          fx.blood(x, y, e.dir, 2 + g * 8, 0.7 + g * 0.1);
          fx.gutHit(x, y, e.dir, g);
          if (g > 1) fx.burst(x, y, e.dir, 90 + g * 42);
          if (g > 2) fx.blood(x, y, -e.dir, g * 3, 0.6);
          fx.mist(x, y, 1 + g, 0.7 + g * 0.1, live ? 30 : 55);
          // a scene knows what they were hit with, and what flies off it
          if (staged) {
            this.wave(x, y, 0.25 + g * 0.13);
            if (e.kind === 'slash') fx.slash(x, y, cut, 110 + g * 34, '#ff1f4b');
            return;
          }
          // the air shakes round the blow, and not on top of it
          this.wave(x, y, 0.25 + g * 0.13, 0.12);
          fx.sparks(x, y, e.dir, feel.sparks * 0.7, ['#ffe2c4', '#ff6a4a', '#ff2a30'], 0.5);
          // a blade leaves a glint, and claws and teeth only what they tear out
          if (e.kind === 'slash') {
            if (armed) fx.slash(x, y, cut, 60 + g * 16, '#a00020', 6);
            fx.burst(x, y, e.dir, 60 + g * 30);
          }
          if (counter) {
            fx.ring(x, y, 170, '#36f0ff');
            fx.sparks(x, y, -e.dir, 14, ['#36f0ff', '#fff']);
          }
        });
        this.cam.shake = Math.max(this.cam.shake, feel.shake, g * 3);
        const { vy } = sim.f[e.vic];
        if (!staged) this.cam.kick(e.dir, feel.kick, vy < -11 ? 0.8 : 0);
        this.p.ca = Math.max(this.p.ca, 0.35 + g * 0.22);
        this.tripKick = Math.min(1, this.tripKick + 0.04 * g);
        this.views[e.vic].bloody = Math.min(1, this.views[e.vic].bloody + g * 0.02);
        this.views[e.vic ? 0 : 1].bloody = Math.min(1, this.views[e.vic ? 0 : 1].bloody + g * 0.03);
        this.p.gore = Math.min(1, this.p.gore + g * 0.009);
        this.p.beat = Math.max(this.p.beat, Math.min(1, 0.3 + e.dmg * 0.09));
        this.shock(e.x, { light: 0, heavy: counter ? 0.7 : 0.35, special: 0.8, kill: 1 }[e.power], e.dmg);
        this.land(e.vic, feel);
        if (!this.staged) snd.hit(e.kind === 'slash', e.power, counter, e.by);
        if (counter) this.flash(0.35, [0.2, 0.9, 1]);
        const frames = impactFrames(e.power, counter);
        if (frames.length) {
          this.impact(frames);
          if (!fx.close) this.p.lines = 0.8;
        }
        if (big) fx.splatLens(g > 5 ? 5 : 1, 1, live);
        break;
      }
      case 'superStart':
        hud.say(CHARS[sim.f[e.who].ch].ultra.name);
        snd.omen(sim.f[e.who].ch);
        this.cued = 0;
        this.flash(0.5, [1, 1, 1]);
        break;
      case 'superEnd':
        this.cue(
          { act: this.views[e.who].look.ultra.scene },
          CHARS[this.views[e.who].ch].ultra.end.at,
          e.who,
        );
        this.cued = 0;
        if (!this.staged) snd.gore();
        fx.mist(e.x, e.y, 12, 1.6);
        fx.gutSpill(e.x, e.y, Math.random() < 0.5 ? 1 : -1, 2);
        this.wave(e.x, e.y, 1.6);
        this.slow = 16;
        break;
      case 'ko':
        sim.f.forEach((f, i) => {
          if (f.hp > 0) return;
          const { hip } = this.views[i].j;
          fx.gore.drop(i);
          fx.gutSpill(hip.x, hip.y - 20, -f.face, 2);
          if (this.last()) this.slay(i as 0 | 1);
        });
        hud.say('SLAIN');
        snd.gore();
        this.slow = 55;
        this.impact([1, 1, 2, 2, 3, 3]);
        break;
      case 'finishThem':
        hud.say('END THEM');
        snd.gong();
        this.slow = 30;
        this.tripKick = 1;
        break;
      case 'finisherStart':
        hud.call = null;
        this.cued = 0;
        this.tripKick = 1;
        snd.charge();
        fx.petals(sim.f[e.who].x, -200, 60);
        break;
      case 'blink': {
        // once is a shock. Again and again, it would only be a strobe
        const busy = !!this.ultimate() && (sim.phase !== 'finisher' || !!sim.ending),
          n = busy ? 3 : 6;
        for (const v of this.views) v.trail.length = 0;
        for (let i = 0; i < n; i++)
          fx.slash(
            e.x0 + (e.x1 - e.x0) * (i / n + 0.08),
            e.y + (Math.random() - 0.5) * 100,
            (Math.random() - 0.5) * 0.3,
            190,
            '#36f0ff',
            20,
          );
        if (!busy) this.impact([1, 1]);
        snd.whoosh(true);
        if (!busy) snd.ching();
        break;
      }
      case 'cut':
        fx.slash(e.x, e.y, (Math.random() - 0.5) * 2.4, 230, Math.random() < 0.5 ? '#ff1f4b' : '#36f0ff', 20);
        fx.blood(e.x, e.y, Math.random() < 0.5 ? 1 : -1, 6, 0.6);
        fx.gore.spill(e.x, e.y, Math.random() < 0.5 ? 1 : -1, 1, 0.8, ['strip', 'meat']);
        this.gut(e.vic);
        this.views[e.vic].wound({ x: e.x, y: e.y, dir: 1, force: 0.5, slash: true });
        if (!this.staged) snd.cut();
        this.cam.shake = 5;
        this.p.ca = 0.7;
        break;
      case 'strain':
        fx.blood(e.x, e.y, Math.random() < 0.5 ? 1 : -1, 7, 0.35, 3);
        fx.gutHit(e.x, e.y, Math.random() < 0.5 ? 1 : -1, 2);
        if (!this.staged) snd.strain();
        this.cam.shake = Math.max(this.cam.shake, 6);
        break;
      case 'dice': {
        const v = this.views[e.vic],
          w = sim.f[e.vic ? 0 : 1];
        if (e.style !== 'stays') fx.gore.drop(e.vic);
        // the scenes that leave these to be drawn make their own mess, and noise
        if (e.style !== 'stays' && e.style !== 'gone') {
          // a scene has a sound for the cut, and the fight has one for all of it
          fx.opened = this.staged ? () => snd.spill() : () => {};
          fx.dismember(v, e.style, w.face);
          if (!this.staged) snd.dismember();
        }
        snd.release();
        this.land(e.vic, hitFeel('kill'));
        this.impact([1, 1, 2, 2, 3, 3, 1, 2]);
        this.slow = 70;
        this.cam.shake = 34;
        this.p.ca = 2;
        this.p.gore = 1;
        this.wave(v.j.chest.x, v.j.chest.y, 2);
        this.shock(v.j.chest.x, 1, 40);
        this.tripKick = 1;
        this.seen(w.id);
        this.views[e.vic ? 0 : 1].bloody = 1;
        hud.say(sim.fatal ? 'OBLITERATED' : sim.finale.name);
        if (e.style === 'petals') fx.petals(v.j.hip.x, -200, 120);
        break;
      }
      case 'win':
        snd.gong();
        break;
      case 'lift':
        snd.scrape();
        fx.splash(e.x, 24, 1.3);
        break;
      case 'grab':
        snd.grab();
        fx.ring(e.x, e.y, 90, '#ffec3d');
        this.cam.shake = Math.max(this.cam.shake, 7);
        break;
      case 'part':
        fx.sparks(e.x, e.y, 1, 20, ['#8ff4ff', '#fff', '#ffe14a']);
        fx.sparks(e.x, e.y, -1, 20, ['#8ff4ff', '#fff', '#ffe14a']);
        fx.ring(e.x, e.y, 150, '#8ff4ff');
        snd.block('heavy');
        this.land(0, blockFeel('heavy'));
        snd.whoosh(true);
        this.cam.shake = Math.max(this.cam.shake, 8);
        break;
      case 'deflect':
        // white and gold where a plain block is blue, and it rings
        fx.guard(e.x, e.y, e.dir, 135);
        fx.ring(e.x, e.y, 130, '#ffffff');
        fx.ring(e.x, e.y, 230, '#ffe14a');
        fx.sparks(e.x, e.y, -e.dir, 34, ['#fff', '#ffe14a', '#8ff4ff']);
        this.flash(0.22, [1, 1, 0.8]);
        this.cam.shake = Math.max(this.cam.shake, 7);
        snd.block('heavy');
        snd.ching();
        this.land(e.who ? 0 : 1, blockFeel('heavy'));
        break;
      case 'breaker': {
        // they burst out of it, and the lake and everything lying in it is blown away from them
        const { glow, glow2 } = this.views[e.who].pal;
        for (const [r, col] of [
          [170, '#ffffff'],
          [300, glow],
          [460, glow2],
        ] as const)
          fx.ring(e.x, e.y, r, col);
        for (const d of [1, -1]) {
          fx.sparks(e.x, e.y, d, 36, ['#fff', glow, glow2]);
          fx.blood(e.x, e.y, d, 26, 1, 2);
        }
        fx.splash(e.x, 44, 1.8);
        fx.gore.jolt(e.x, 460, 17);
        this.wave(e.x, e.y, 1.7);
        this.flash(0.4, [0.8, 0.95, 1]);
        this.p.lines = 0.9;
        this.p.ca = Math.max(this.p.ca, 1);
        this.cam.shake = Math.max(this.cam.shake, 20);
        snd.boom();
        snd.crash(0.7);
        this.land(e.who ? 0 : 1, hitFeel('special'));
        break;
      }
      case 'roll':
        fx.splash(e.x, 18, 1.2);
        snd.whoosh(false);
        break;
      case 'amp': {
        const { glow, glow2 } = this.views[e.who].pal;
        fx.ring(e.x, e.y, 190, glow);
        fx.ring(e.x, e.y, 110, '#ffffff');
        fx.sparks(e.x, e.y, 1, 16, [glow, glow2, '#fff']);
        fx.sparks(e.x, e.y, -1, 16, [glow, glow2, '#fff']);
        this.flash(0.25, [1, 0.9, 0.6]);
        snd.ching();
        break;
      }
      case 'armor':
        fx.sparks(e.x, e.y, -e.dir, 26, ['#b9b2cc', '#fff', '#ff8a1f']);
        fx.rubble(e.x, e.y, 3);
        fx.guard(e.x, e.y, e.dir, 100);
        this.cam.shake = Math.max(this.cam.shake, 8);
        snd.knock();
        this.land(e.who, blockFeel('heavy'));
        break;
      case 'parry':
        this.views[e.who].parry();
        fx.ring(e.x, e.y, 210, '#ffec3d');
        fx.sparks(e.x, e.y, e.dir, 24, ['#ffec3d', '#fff']);
        this.flash(0.3, [1, 0.9, 0.4]);
        snd.ching();
        this.land(e.who, blockFeel('heavy'));
        break;
      case 'quake':
        this.world.shots.crater(e.x, this.t, e.big, this.views[e.who].pal);
        fx.splash(e.x, 60, 2.2);
        fx.rubble(e.x, -20, 10);
        fx.gore.jolt(e.x, 420, 14);
        this.wave(e.x, -30, 1.2);
        this.cam.shake = Math.max(this.cam.shake, 24);
        snd.boom();
        snd.crash(0.6);
        break;
      case 'bat':
        // the crack of the bat
        fx.ring(e.x, e.y, 150, '#ffffff');
        fx.sparks(e.x, e.y, e.dir, 26, ['#fff', '#ffe14a', this.views[e.who].pal.glow]);
        fx.slash(e.x, e.y, 0, 190, '#ffffff', 12);
        this.cam.shake = Math.max(this.cam.shake, 7);
        this.cam.kick(e.dir, 8);
        snd.play([
          ['knock', 1.1, 0, 0.95],
          ['wood', 0.7],
          ['swish', 0.8, 0.02, 1.2],
        ]);
        this.land(e.who, blockFeel('heavy'));
        break;
      case 'trait':
        this.payoff(e.who, e.x, e.y);
        break;
      case 'rest':
        fx.ring(e.x, -60, 160, this.views[e.who].pal.glow);
        break;
      case 'hurl':
        snd.hurl();
        this.cam.shake = Math.max(this.cam.shake, 6);
        break;
      case 'crush':
        hud.say(sim.ending ? sim.finale.name : 'FLATTENED');
        fx.gore.drop(e.vic);
        fx.crush(e.x);
        if (!this.staged) snd.crush();
        snd.release();
        this.land(e.vic, hitFeel('kill'));
        this.impact([1, 1, 2, 2, 3, 3, 1, 2]);
        this.slow = 70;
        this.cam.shake = 34;
        this.p.ca = 2;
        this.p.gore = 1;
        this.tripKick = 1;
        this.wave(e.x, -40, 2);
        this.shock(e.x, 1, 40);
        break;
      case 'gnaw': {
        const { chest, head } = this.views[e.vic].j,
          at = e.kind === 'fish' ? head : chest;
        gnaw(this.tools, e.kind, at.x, at.y);
        this.views[e.vic].wound({ x: at.x, y: at.y, dir: 1, force: 0.3, slash: true });
        break;
      }
      case 'pull':
        pull(this.tools, e.x, this.views[e.who].j.chest.y);
        this.gut(e.who);
        break;
      case 'scorch':
        scorch(this.tools, e.x);
        break;
      case 'object':
        if (e.st === 'land') this.stage.jolt(sim, e.x, 0.8);
        // whoever flew into it folds round it
        if (e.st === 'crack' || e.st === 'break')
          for (const f of sim.f)
            if (f.st === 'launched' && Math.abs(f.vx) > 4 && Math.abs(f.x - e.x) < 200)
              this.views[f.id].shove({ x: f.x, y: f.y - 95, dir: f.vx > 0 ? -1 : 1, force: 1 });
        if (mess(this.tools, e)) {
          if (e.st === 'break') this.shock(e.x, 0.6);
          break;
        }
        if (e.st === 'land') {
          fx.splash(e.x, 30, 1.6);
          fx.gore.jolt(e.x, 420, 12);
          fx.ring(e.x, 0, 110, '#ff5a8a');
          this.cam.shake = Math.max(this.cam.shake, 12);
          snd.play((BULKS[e.kind] ?? BULKS.rock).land);
          break;
        }
        if (e.st === 'break') {
          // meat is full of meat, rock of rock
          if (e.kind === 'hog' || e.kind === 'barrel') {
            fx.butcher(e.x, e.y, e.kind === 'barrel' ? 3 : 1);
            snd.gore();
            snd.chop();
          } else if (e.kind === 'horse' || e.kind === 'popcorn') {
            fx.butcher(e.x, e.y, 1);
            if (e.kind === 'popcorn')
              for (const s of [1, -1])
                fx.gore.spill(e.x, e.y - 80, s, 6, 1.3, ['eye', 'tooth', 'eye', 'tooth', 'brain', 'tooth']);
            fx.sparks(e.x, e.y - 60, 1, 30, SPLINTERS);
            fx.sparks(e.x, e.y - 60, -1, 30, SPLINTERS);
            snd.gore();
            snd.whack();
          } else if (e.kind === 'tank') {
            for (const s of [1, -1])
              fx.sparks(e.x, Math.min(e.y, -30) - 30, s, 44, ['#fff', '#ffd36a', '#ff7a1f']);
            fx.ring(e.x, Math.min(e.y, -30), 300, '#d8fff6');
            this.wave(e.x, e.y - 50, 1.4);
            snd.boom();
            snd.play([
              ['clang', 1, 0, 0.7],
              ['flame', 0.9, 0.03],
            ]);
          } else if (e.kind === 'jar') {
            // somebody was in there
            fx.butcher(e.x, e.y, 1);
            for (const s of [1, -1]) {
              fx.gore.spill(e.x, e.y - 60, s, 4, 1.1, ['eye', 'brain', 'eye', 'strip']);
              fx.sparks(e.x, e.y - 60, s, 34, ['#fff', '#d8fff6', '#b8d84a']);
            }
            fx.splash(e.x, 30, 1.4);
            snd.play([
              ['shatter', 0.8, 0, 1.3],
              ['clink', 1],
              ['splat', 0.9, 0.03],
              ['gush', 0.6, 0.06],
            ]);
          } else {
            if (e.kind !== 'gate') fx.rubble(e.x, e.y, 14);
            snd.crash();
          }
          this.shock(e.x, 0.8);
        }
        if (e.st === 'return') {
          fx.splash(e.x, 14);
          break;
        }
        fx.sparks(e.x, e.y - 60, 1, e.st === 'break' ? 40 : 16, ['#fff', '#ffd0a0', '#8a5a4a']);
        fx.ring(e.x, e.y, e.st === 'break' ? 160 : 80, '#ffd0a0');
        this.cam.shake = Math.max(this.cam.shake, e.st === 'break' ? 14 : 6);
        if (e.st === 'crack') snd.play((BULKS[e.kind] ?? BULKS.rock).crack);
        break;
      case 'hazard': {
        if (e.st === 'off') break;
        // seconds until it strikes, to be loudest when it does
        const due = (this.stage.def.hazards.find((h) => h.kind === e.kind)?.warn ?? 60) / 60;
        if (e.kind === 'glare') {
          if (e.st === 'warn') {
            snd.charge(due, 0.8);
            break;
          }
          fx.sparks(e.x, -30, 1, 40, ['#fff', '#ffd36a', '#ff5a2a']);
          fx.sparks(e.x, -30, -1, 40, ['#fff', '#ffd36a', '#ff5a2a']);
          fx.ring(e.x, -20, 210, '#ffb04a');
          fx.gore.jolt(e.x, 260, 14);
          this.cam.shake = Math.max(this.cam.shake, 14);
          this.p.ca = Math.max(this.p.ca, 0.8);
          this.flash(0.3, [1, 0.6, 0.3]);
          this.wave(e.x, -60, 1.3);
          snd.boom();
          snd.crash();
          break;
        }
        if (e.kind === 'saw') {
          if (e.st === 'on') snd.saw();
          else snd.scrape();
          fx.sparks(e.x, -10, e.x < 0 ? 1 : -1, 14, ['#fff', '#ffe14a', '#ff8a1f']);
          break;
        }
        if (e.kind === 'cleaver') {
          if (e.st === 'warn') {
            snd.poise('cleaver', due);
            break;
          }
          for (const s of [1, -1]) fx.sparks(e.x, -14, s, 44, ['#fff', '#9ff3ff', '#ffe14a']);
          fx.ring(e.x, -10, 230, '#9ff3ff');
          fx.gore.jolt(e.x, 300, 18);
          this.cam.shake = Math.max(this.cam.shake, 18);
          this.wave(e.x, -30, 1.4);
          this.shock(e.x, 0.7);
          snd.chop();
          snd.boom();
          break;
        }
        if (e.kind === 'jack') {
          if (e.st === 'warn') {
            // the two of them play it together
            if (e.x < 0) snd.windUp();
            break;
          }
          for (const s of [1, -1]) fx.sparks(e.x, -60, s, 30, CONFETTI);
          fx.ring(e.x, -10, 170, '#ffd98a');
          fx.gore.jolt(e.x, 170, 15);
          this.cam.shake = Math.max(this.cam.shake, 9);
          if (e.x < 0) snd.pop();
          break;
        }
        if (e.kind === 'paddles') {
          if (e.st === 'warn') {
            snd.charge(due, 0.7);
            break;
          }
          for (const s of [1, -1]) fx.sparks(e.x - s * 250, -24, s, 40, SPARKS);
          fx.ring(e.x - 250, -10, 150, '#6fe0ff');
          fx.ring(e.x + 250, -10, 150, '#6fe0ff');
          fx.gore.jolt(e.x, 300, 14);
          this.cam.shake = Math.max(this.cam.shake, 12);
          this.flash(0.22, [0.5, 0.9, 1]);
          this.shock(e.x, 0.5);
          snd.zap();
          break;
        }
        if (e.kind === 'syringe') {
          if (e.st === 'warn') {
            snd.poise('syringe', due);
            break;
          }
          for (const s of [1, -1]) fx.sparks(e.x, -14, s, 34, ['#fff', '#b8ff4a', '#4ad84a']);
          fx.ring(e.x, -10, 210, '#b8ff4a');
          fx.gore.jolt(e.x, 280, 15);
          this.cam.shake = Math.max(this.cam.shake, 16);
          this.wave(e.x, -30, 1.2);
          this.shock(e.x, 0.6);
          snd.inject();
          break;
        }
        if (e.kind === 'mallet') {
          if (e.st === 'warn') {
            snd.poise('mallet', due);
            break;
          }
          for (const s of [1, -1]) fx.sparks(e.x, -14, s, 40, SPLINTERS);
          fx.ring(e.x, -10, 230, '#ffd98a');
          fx.gore.jolt(e.x, 320, 20);
          this.cam.shake = Math.max(this.cam.shake, 20);
          this.wave(e.x, -30, 1.4);
          this.shock(e.x, 0.7);
          snd.whack();
          snd.boom();
          break;
        }
        fx.gore.jolt(e.x, 240, e.st === 'on' ? 16 : 5);
        fx.splash(e.x, e.st === 'on' ? 40 : 16, 1.5);
        this.cam.shake = Math.max(this.cam.shake, e.st === 'on' ? 12 : 5);
        if (e.st === 'on') snd.bite();
        else snd.poise('maw', due);
        break;
      }
      case 'splat': {
        const x = e.x - e.dir * 45,
          v = this.views[e.vic];
        fx.gutHit(x, e.y, -e.dir, 7);
        fx.gutSpill(x, e.y + 40, -e.dir, 1);
        fx.burst(x, e.y, -e.dir, 230);
        fx.blood(x, e.y, -e.dir, 34, 0.8, 1.8);
        if (this.stage.def.wall === 'steel') {
          fx.sparks(x, e.y, -e.dir, 46, ['#fff', '#9ff3ff', '#ffe14a']);
          if (this.stage.def.backdrop === 'theatre') snd.crash();
          else snd.chop();
        } else if (this.stage.def.wall === 'wood') {
          fx.sparks(x, e.y, -e.dir, 40, SPLINTERS);
          fx.sparks(x, e.y, -e.dir, 24, CONFETTI);
          snd.honk();
        } else fx.rubble(x, e.y, 7);
        fx.mist(x, e.y, 5, 1, 30);
        if (sim.f[e.vic].hp > 0) this.gut(e.vic);
        v.bloody = Math.min(1, v.bloody + 0.25);
        v.wound({ x, y: e.y, dir: -e.dir, force: 0.9, slash: false });
        this.stage.smear(this.world.splashes, e.dir, e.y);
        snd.splat();
        this.cam.shake = Math.max(this.cam.shake, 24);
        this.p.ca = Math.max(this.p.ca, 1.2);
        this.p.gore = Math.min(1, this.p.gore + 0.06);
        this.wave(x, e.y, 1.2);
        this.shock(x, 1, SPLAT.dmg);
        this.impact([1, 1, 3, 3, 2]);
        this.land(e.vic, hitFeel(sim.f[e.vic].hp > 0 ? 'special' : 'kill'));
        break;
      }
    }
    // what the announcer says out loud doesn't need to cover the screen too
    if (this.screen === 'fight' && this.speaker.on(e, sim, this.staged)) hud.call = null;
  }

  /** Blows are heard when the arm comes round, however long it was drawn back for. */
  private swing(who: 0 | 1) {
    const due = this.swings[who],
      f = this.sim.f[who];
    if (!due) return;
    if (f.st !== 'attack' || f.mv !== due.mv) {
      this.swings[who] = null;
      return;
    }
    const m = moveOf(f.ch, due.mv, f.amp),
      left = m.s - f.t;
    // lying down or sticking a chin out moves no air
    if (m.rest || m.parry) due.heavy = false;
    if (m.drop && f.t === 14) this.snd.plunge(left / 60);
    if (left > swingOf(due.heavy).lead) return;
    this.swings[who] = null;
    if (!m.rest && !m.parry) this.snd.swing(due.heavy, left, f.ch, due.mv);
    const floor = HEARD[f.ch].floor?.[due.mv];
    if (floor)
      this.snd.play(floor.map(([s, v, after = 0, rate]) => [s, v, after + Math.max(0, left) / 60, rate]));
  }
  /** Every foot that comes down where it means to is heard, softly. Standing about makes no noise. */
  private steps(who: 0 | 1) {
    const f = this.sim.f[who],
      feet = this.views[who].footing,
      down = this.feet[who];
    let landed = false;
    for (const i of [0, 1] as const) {
      const now = f.y >= 0 && !!feet?.down(i);
      landed ||= now && !down[i];
      down[i] = now;
    }
    if (landed && (f.st === 'walk' || f.st === 'dash'))
      this.snd.step(f.ch, this.stage.def.wall, f.st === 'dash' ? 0.3 : 0.18);
  }
  /** What a fighter's own trick looks like when it comes off. */
  private payoff(who: 0 | 1, x: number, y: number) {
    const { fx, snd } = this,
      foe = who ? 0 : 1,
      { glow, glow2 } = this.views[who].pal;
    switch (CHARS[this.views[who].ch].trait.kind) {
      case 'wounds':
        for (let i = 0; i < 5; i++) {
          const at = -50 - Math.random() * 230;
          fx.slash(x, at, (Math.random() - 0.5) * 2.6, 240, i % 2 ? '#ff1f4b' : glow, 20);
          fx.blood(x, at, i % 2 ? 1 : -1, 16, 0.9, 2);
        }
        fx.gutSpill(x, y, Math.random() < 0.5 ? 1 : -1, 1);
        this.gut(foe);
        snd.gore();
        break;
      case 'count':
        fx.ring(x, y, 300, '#ffffff');
        fx.ring(x, y, 190, glow);
        fx.sparks(x, y, this.sim.f[who].face, 40, ['#fff', glow, glow2]);
        fx.gore.spill(x, y, this.sim.f[who].face, 4, 1.2, ['tooth', 'tooth', 'eye', 'meat']);
        this.impact([1, 1, 3, 3]);
        snd.crash();
        break;
      case 'hunger':
        fx.ring(x, y, 150, glow);
        fx.blood(x, y, this.sim.f[who].face, 22, 0.8, 2);
        fx.gore.spill(x, y, this.sim.f[who].face, 2, 0.8, ['bone', 'tooth']);
        snd.play([['gulp', 1]]);
        break;
      case 'temper':
        fx.sparks(x, y, 1, 30, ['#fff', '#ff5a1f', '#ffd23a']);
        fx.sparks(x, y, -1, 30, ['#fff', '#ff5a1f', '#ffd23a']);
        this.cam.shake = Math.max(this.cam.shake, 10);
        snd.boom();
        break;
      default:
        fx.ring(x, y, 170, glow);
        snd.squelch(0.4);
    }
  }

  /** Whose ultimate or finisher is under way, from the announcement to the end of a killing. */
  ultimate(): Scene | null {
    const s = this.sim,
      r = s.phase === 'finisher' ? reel(s) : null;
    if (r) return r;
    const f = s.f.find((f) => f.lock > 0 || (f.mv === 'super' && !f.landed && (s.freeze > 0 || f.t < 12)));
    if (!f) return null;
    const { ultra: cut } = this.views[f.id].look;
    return f.lock
      ? { who: f.id, cut, act: cut.scene, part: 'scene', n: f.lock }
      : { who: f.id, cut, act: cut.scene, part: 'omen', n: OMEN - s.freeze, omen: cut.omen };
  }
  /** The match is over, and nobody did anything fancy. */
  private last = () => this.sim.phase === 'ko' && !this.sim.drawn && this.sim.f[this.sim.winner].wins >= 2;
  /** The last blow of a match without a finisher. They still come undone. */
  private slay(who: 0 | 1) {
    const { fx, snd, sim } = this,
      { head, chest, hip } = this.views[who].j,
      dir = -sim.f[who].face;
    for (const s of [1, -1]) {
      fx.blood(chest.x, chest.y, s, 60, 1.2, 2.2);
      fx.burst(chest.x, chest.y, s, 300);
    }
    fx.gore.spill(head.x, head.y, dir, 7, 1.3, ['jaw', 'tooth', 'eye', 'tooth', 'tooth', 'brain', 'tooth']);
    fx.gore.spill(chest.x, chest.y, dir, 7, 1.2, [
      'ribs',
      'lung',
      'heart',
      'liver',
      'meat',
      'spine',
      'strip',
    ]);
    for (let i = 0; i < 3; i++) fx.gore.rope(hip.x, hip.y - 30, 20, dir * (4 + i * 3), -6 - i * 3);
    fx.fountain(chest.x, chest.y, 70);
    fx.mist(chest.x, chest.y, 12, 1.6);
    fx.splatLens(8, 1.2);
    snd.crush();
    snd.dismember();
    this.views[who ? 0 : 1].bloody = 1;
    this.wave(chest.x, chest.y, 1.6);
    this.shock(chest.x, 0.8, 30);
    this.cam.shake = 28;
    this.p.gore = 1;
    this.tripKick = 1;
  }
  /** A secret finisher that somebody has pulled off is no longer a secret in the move list. */
  private seen(who: 0 | 1) {
    const { sim, mode } = this,
      { ch } = sim.f[who];
    if (sim.ending !== 'secret' || mode === 'demo' || (mode === '1p' && who) || settings.found.includes(ch))
      return;
    settings.found.push(ch);
    save();
  }
  /** Whether this tick belongs to a cutscene, up to and including the blow that ends it. */
  private filming(ev: Ev[]) {
    const u = this.ultimate();
    return (!!u && u.part !== 'omen') || ev.some((e) => e.e === 'superEnd');
  }
  /** Whether whoever wrote the scene that is on has planned something for this tick. */
  private planned(ev: Ev[]) {
    const end = ev.find((e) => e.e === 'superEnd'),
      u = ev.length && !end ? this.ultimate() : null;
    if (end) {
      const { ch, look } = this.views[end.who];
      return look.ultra.scene.cues.some(([at]) => at === CHARS[ch].ultra.end.at);
    }
    return !!u && u.part !== 'omen' && u.act.cues.some(([at]) => at === u.n);
  }
  /** How hard the sky glares at whoever is about to be fed to the arena. */
  private stare = 0;
  /** Set off whatever an ultimate has planned for frame n. `unseen` leaves only what it does to the fighters. */
  private cue({ act, cut }: { act: Act; cut?: Scene['cut'] }, n: number, who: 0 | 1, unseen = false) {
    const [own, foe] = who ? [this.views[1], this.views[0]] : this.views,
      { hip, chest } = foe.j,
      vic = who ? 0 : 1,
      q: Cue = {
        fx: this.fx,
        snd: this.snd,
        own,
        foe,
        gut: { x: (hip.x + chest.x) / 2, y: (hip.y + chest.y) / 2 },
        dir: this.sim.mark.dir,
        blow: (stuff, force, layers, at = q.gut) => {
          const s = STUFF[stuff],
            duck = duckFor(force),
            [strong, weak] = s.rumble;
          // the small ones hold back, so that cries can be heard over them and the last one towers above
          this.snd.play(layers, 0.5 + force / 2);
          if (duck) this.snd.dip(duck[0], duck[2], duck[1]);
          s.show(this.fx, at, q.dir, force);
          q.shake(s.shake * force);
          if (this.mode === 'demo' || force <= this.felt) return;
          this.felt = force;
          for (const p of [0, 1] as const)
            rumble(this.seats.padOf(this.mode, p), strong * force, 60 + force * 390, weak * force);
        },
        shake: (by) => (this.cam.shake = Math.max(this.cam.shake, by)),
        wave: (at, power) => this.wave(at.x, at.y, power),
        impact: (frames) => this.impact(frames),
        flash: (power, colour) => this.flash(power, colour),
        hang: () => this.gut(vic),
        wound: (at, force, slash = false) => foe.wound({ ...at, dir: this.sim.mark.dir, force, slash }),
        stare: (power) => (this.stare = power),
        slow: (ticks) => (this.slow = Math.max(this.slow, ticks)),
        inside: (spot, { breaks = 7, hold = 14, force = 1, size = 1, way = { x: q.dir, y: 0 } } = {}) => {
          // nobody should have to wait for the bones
          if (!foe.look.butcher().boned) return;
          const l = Math.hypot(way.x, way.y) || 1;
          foe.peek = {
            spot,
            t: 0,
            breaks,
            shuts: breaks + hold,
            way: new Vector3(way.x / l, -way.y / l, 0.25),
            force,
            size,
          };
        },
        cry: (side, c) => {
          const by = side === 'own' ? who : vic;
          if (c) this.speaker.act(by, this.sim.f[by].ch, c);
          else {
            this.speaker.silence(by);
            this.views[by].spent = true;
          }
        },
      };
    if (unseen) {
      const { cry, wound } = q;
      Object.assign(q, Object.fromEntries(Object.keys(q).map((k) => [k, NOTHING])), {
        own,
        foe,
        gut: q.gut,
        dir: q.dir,
        wound,
        cry: (side: 'own' | 'foe', c: Cry | null) => c || cry(side, c),
      });
    }
    for (const [at, go] of act.cues) if (at === n) go(q);
    cut?.each?.(q, n);
  }
  /** Where an ultimate has the camera: on the attacker as it is announced, then back far enough for both
   *  players to see the distance, then wherever the scene wants it. */
  private aim(): Aim | null {
    if (posing(this)) return stands(this);
    if (this.screen === 'arena') return overlook(this);
    const u = this.ultimate(),
      s = this.sim,
      close = this.closeUp();
    if (this.screen === 'ending') {
      const [a, b] = this.views;
      const { shots } = endingOf(s.f[0].ch),
        { tale } = this,
        // a line may have been skipped to
        shot = shots.filter((q) => q.at <= tale.n).length - 1,
        cut = shot !== tale.shot;
      tale.shot = shot;
      return { ...frame(shots, tale.n, a, b, [s.f[0].x, s.f[0].x], 1), cut };
    }
    if (close || this.xray) {
      const was = this.xray;
      this.xray = !!close;
      if (close) return { ...close, cut: !was };
      // and straight back to wherever the camera belongs
      const back = this.shot(u, s);
      return back && { ...back, cut: true };
    }
    return this.shot(u, s);
  }
  /** Right up to the bones that are about to break. */
  private closeUp(): Aim | null {
    const i = this.views.findIndex((v) => v.peek?.at && v.peek.t <= v.peek.shuts),
      p = this.views[i]?.peek,
      // with less motion, it stays where it is
      { at, wide } = p ?? {};
    if (!p || !at || !wide || this.calm || this.sim.f[i].hidden) return null;
    const towards = Math.sign(this.sim.f[i ? 0 : 1].x - this.sim.f[i].x) || 1,
      since = Math.max(0, p.t - p.breaks);
    return {
      x: at.x,
      h: at.y,
      zoom:
        (178 / wide) *
        (1 + Math.min(1, p.t / p.breaks) * 0.08 - (since ? 0.1 * (1 - Math.exp(-since * 0.2)) : 0)),
      orbit: towards * (0.34 + p.t * 0.004),
      rise: -48,
      roll: towards * 0.05,
      cut: false,
      // thrown about, they don't get to leave the picture
      ease: Math.min(1, 0.3 + Math.hypot(at.x - this.cam.x, p.fast ?? 0) / (wide * 1.2)),
    };
  }
  private shot(u: Scene | null, s: Sim): Aim | null {
    if (!u) {
      if (!this.last() || s.f[s.winner ? 0 : 1].flat) return null;
      const w = s.winner as 0 | 1,
        v = w ? 0 : 1;
      return frame(LAST_BLOW, s.pt, this.views[w], this.views[v], [s.f[w].x, s.f[v].x], s.f[w].face);
    }
    const own = s.f[u.who],
      foe = s.f[u.who ? 0 : 1],
      { omen } = u,
      // a finisher made of beats has no mark, but nobody turns round during one
      dir = omen || (u.part === 'finale' && !s.ending) ? own.face : s.mark.dir;
    if (omen) {
      const both = {
        x: (own.x + foe.x) / 2,
        zoom: Math.max(0.82, Math.min(1.24, 760 / (Math.abs(own.x - foe.x) + 330))),
      };
      return u.n < OMEN * 0.6
        ? {
            ...omen,
            x: own.x + dir * 24,
            orbit: dir * (omen.orbit ?? 0),
            rise: -50,
            roll: dir * -0.05,
            cut: false,
            ease: 0.2,
          }
        : { ...both, orbit: 0, rise: 0, roll: 0, cut: false, ease: 0.2 };
    }
    const [a, b] = [this.views[u.who], this.views[u.who ? 0 : 1]];
    return frame(u.act.shots, u.n, a, b, [own.x, foe.x], dir);
  }

  /** Pull a loop of guts out of a fighter's belly. It swings from them until they die or the round ends. */
  gut(who: 0 | 1) {
    const f = this.sim.f[who],
      v = this.views[who];
    v.wounds.belly = Math.min(1, Math.max(0.7, v.wounds.belly + 0.1));
    // out of the hole in the front of them
    const [z, out] = [26, 17];
    this.fx.hang(who, () => {
      const { hip, chest } = v.j,
        at = (a: number, b: number) => a + (b - a) * 0.42;
      return f.hidden ? null : { x: at(hip.x, chest.x) + v.face * out, y: at(hip.y, chest.y), z };
    });
  }

  private get tools(): Mess {
    const { fx, snd, cam } = this;
    return { fx, snd, shake: (k) => (cam.shake = Math.max(cam.shake, k)) };
  }

  /** What a blow sends flying, held back until both fighters have been posed and it is known where the skin is. */
  private marks: (() => void)[] | null = null;
  /** The last blow, for as long as whatever landed it could still be inside whoever it hit. */
  private contact: { who: 0 | 1; mv: MoveId; y: number; dir: number; t: number } | null = null;
  /** Do something at the place where a blow meets a body. */
  private where(
    { x, y, dir, vic }: { x: number; y: number; dir: number; vic?: 0 | 1 },
    go: (at: { x: number; y: number }) => void,
  ) {
    const { sim } = this;
    if (vic === undefined || !this.marks) return go({ x, y });
    const who = vic ? 0 : 1,
      f = sim.f[who],
      v = sim.f[vic],
      own =
        f.st === 'attack' && f.mv && f.mv !== 'super' && !f.lock && !v.rot && !moveOf(f.ch, f.mv, f.amp).proj;
    const { staged } = this;
    this.marks.push(() => {
      // a throw and a scene say themselves where they hit. Something that was thrown hits the nearest skin
      if (staged || v.rot || ['held', 'throw'].includes(v.st) || f.st === 'throw') return go({ x, y });
      if (!own) return go(skin(this.views[vic].j, y, x - dir * 150, dir, CHARS[v.ch].height / 300));
      this.contact = { who, mv: f.mv!, y, dir, t: 0 };
      go(this.views[who].meet(f, this.views[vic], v, y, dir));
    });
  }
  /** Both have been posed: bring fists and bodies together. */
  private meet() {
    const c = this.contact,
      f = c && this.sim.f[c.who];
    if (c && (f!.st !== 'attack' || f!.mv !== c.mv || ++c.t > PARTING)) this.contact = null;
    else if (c) {
      const vic = c.who ? 0 : 1;
      this.views[c.who].meet(f!, this.views[vic], this.sim.f[vic], c.y, c.dir, c.t);
    }
  }

  /** What the fighters and players feel of a hit on `vic`: the rattle, and both controllers. */
  private land(vic: 0 | 1, feel: Feel) {
    this.struck.push({ who: vic, by: feel.jolt, of: feel.stop });
    if (this.mode === 'demo' || this.staged) return;
    const [strong, weak, ms] = feel.rumble,
      at = (p: 0 | 1, k: number) => rumble(this.seats.padOf(this.mode, p), strong * k, ms * k, weak * k);
    at(vic, 1);
    at(vic ? 0 : 1, 0.45);
  }
  /** Shake whoever was hit from side to side while the pause lasts, less and less. */
  private rattle() {
    for (const v of this.views) v.jolt = 0;
    const left = this.sim.hitstop;
    if (left <= 0) this.struck = [];
    for (const { who, by, of } of this.struck)
      this.views[who].jolt = (left % 2 ? 1 : -1) * by * Math.min(1, left / of) * (this.calm ? 0.4 : 1);
  }

  inputs(): [Input, Input] {
    // on the ladder they only size each other up
    if (this.screen === 'ladder') return [noInput(), noInput()];
    if (this.mode === 'demo') return [this.ais[0].think(this.sim), this.ais[1].think(this.sim)];
    if (this.mode === '1p')
      return [
        readPlayer(this.seats, '1p', 0, this.pads),
        this.inPractice ? this.training.input(this.sim, this.ais[1]) : this.ais[1].think(this.sim),
      ];
    return [readPlayer(this.seats, '2p', 0, this.pads), readPlayer(this.seats, '2p', 1, this.pads)];
  }
  pads: Pad[] = [];

  /** Go straight to the end of a finisher. The rules still run all of it, so nothing comes out differently. */
  skip() {
    const s = this.sim,
      scene = this.ultimate(),
      all: Ev[] = [];
    // no scene is anywhere near this long
    for (let i = 0; i < 3000 && s.phase === 'finisher'; i++) {
      s.step([noInput(), noInput()]);
      all.push(...s.ev.splice(0));
      // whoever loses their head in a scene has lost it, whether or not anybody saw
      if (scene && s.phase === 'finisher' && s.pt !== this.cued)
        this.cue(scene, (this.cued = s.pt), scene.who, true);
    }
    // what is left of them has to be right. The blows are not needed
    s.ev.push(...all.filter(({ e }) => !['hit', 'cut', 'strain', 'blink', 'lift'].includes(e)));
  }
  /** Whether a player has had enough: their ultimate button, once a finisher is under way. */
  private bored() {
    if (this.sim.phase !== 'finisher' || this.sim.pt < 40 || this.mode === 'demo') return false;
    return this.inp[0].press === 'su' || (this.mode === '2p' && this.inp[1].press === 'su');
  }

  tick() {
    this.t++;
    const s = this.sim,
      p = this.p;
    if (this.slow > 0) this.slow--;
    const frozen = s.hitstop > 0 || s.freeze > 0;
    // on some menus they are only there to be looked at
    if (posing(this)) {
      if (this.screen === 'versus') this.introduce();
      pose(this);
    } else s.step((this.inp = this.inputs()));
    if (this.bored()) this.skip();
    const ev = s.ev.splice(0);
    this.staged = this.planned(ev);
    this.fx.close = this.filming(ev);
    this.felt = 0;
    this.marks = [];
    for (const e of ev) {
      if (this.screen === 'fight' || (e.e !== 'round' && e.e !== 'win')) this.on(e);
      this.awards.on(e, s);
      if (this.screen === 'fight' && !this.practicing) this.antics.on(e, s);
      if (e.e === 'win') {
        this.prizes = this.awards.give(s, this.antics.done);
        if (this.screen === 'fight') this.triumph();
      }
    }
    this.celebrate();
    if (!frozen) this.awards.tick(s);
    if (this.run && this.screen === 'fight' && s.phase !== 'end') this.run.ticks++;
    if (this.inPractice) this.training.after(s);
    const [v, w] = this.views;
    v.talk = this.speaker.mouth(0);
    w.talk = this.speaker.mouth(1);
    if (!frozen) {
      s.f.forEach((f, i) => this.views[i].update(f, s));
      for (const i of [0, 1] as const) {
        this.swing(i);
        this.steps(i);
      }
      this.meet();
      for (const go of this.marks.splice(0)) go();
      v.yield(s.f[0], w);
      w.yield(s.f[1], v);
      v.hold(s.f[0], w, s);
      w.hold(s.f[1], v, s);
    } else if (s.freeze > 0)
      // only whoever is about to strike moves
      s.f.forEach((f, i) => {
        if (f.mv !== 'super') return this.views[i].still(f, s);
        this.views[i].update(f, s);
      });
    else s.f.forEach((f, i) => this.views[i].still(f, s));
    for (const go of this.marks) go();
    this.marks = null;
    const ult = this.ultimate();
    // the arena would like them, if nobody else does
    this.stare = s.phase === 'dizzy' && s.arena.def.finisher ? 0.35 : this.stare * 0.93;
    if (ult && ult.part !== 'omen' && ult.n !== this.cued && ult.n)
      this.cue(ult, (this.cued = ult.n), ult.who);
    // open wounds drip, more the more there are
    for (const f of s.f) {
      const v = this.views[f.id ? 0 : 1];
      if (frozen || !f.pips || CHARS[f.ch].trait.kind !== 'wounds' || this.t % (30 / f.pips) >= 1) continue;
      this.fx.blood(v.j.chest.x, v.j.chest.y + 30, this.t % 4 < 2 ? 1 : -1, 2, 0.25, 2);
    }
    this.rattle();
    if (!frozen) for (const v of this.views) this.snapBones(v);
    if (!frozen || this.t % 4 === 0) this.fx.update();
    if (!frozen) this.antics.update();
    // the prizes are nailed up one by one
    if (this.screen === 'fight' && s.phase === 'ko' && s.pt === CURTAIN.from && !this.last())
      this.snd.play([['gush', 0.5]]);
    if (this.screen === 'fight' && s.phase === 'end' && this.prizes[PRIZE_AT.indexOf(this.tally)])
      this.snd.nail();
    this.hud.update(this.slow > 0 ? 1 / SLOW : 1);
    if (this.screen === 'ending') this.tell();
    else if (this.screen === 'arena' && this.arena === 'random' && this.t % TOUR === 0) this.preview();
    else if (this.screen !== 'fight' && s.phase === 'end' && s.pt > 150) {
      if (this.screen === 'arena') this.preview();
      else if (this.screen === 'ladder') this.toLadder(true);
      else {
        const a = ROSTER[Math.floor(Math.random() * ROSTER.length)];
        this.start(a, rival(a), 'demo');
      }
    }
    const [a, b] = s.f,
      fin = s.phase === 'finisher' || s.phase === 'dizzy',
      bow = this.encore && this.tally < 0 ? this.encore : null,
      over = this.screen === 'fight' && s.phase === 'end' && !bow,
      win = this.views[s.winner],
      shot = bow
        ? frame(bow.turn.shots, bow.n, win, win, [bow.home, bow.home], bow.dir)
        : over
          ? victor(s, win, this.cam.x)
          : this.aim(),
      cx = this.cam.follow(s, this.t, this.calm, shot);
    this.cam.aside = over ? this.cam.aside + (1 - this.cam.aside) * 0.08 : 0;
    for (const v of this.views) v.cheatTo(shot && !over ? shot.orbit : null, !!shot?.cut);
    // another camera, which nobody has bled on yet
    if (shot?.cut) this.fx.lens.length = 0;
    // mind-bending
    this.kalT = Math.max(0, this.kalT - 1);
    this.cineT = Math.max(0, this.cineT - 1);
    this.tripKick *= 0.988;
    const m = this.calm ? 0.45 : 1;
    const base = 0.16 + p.gore * 0.2 + (this.screen !== 'fight' ? 0.12 : 0);
    p.trip += (Math.min(1, base + this.tripKick * 0.62) * m - p.trip) * 0.08;
    p.kal += ((ult ? ult.cut.kal * m : this.kalT > 0 ? 0.92 * m : 0) - p.kal) * 0.07;
    p.cine +=
      ((this.screen === 'versus'
        ? shotOf(this.bill!).shot < 2
          ? 0.5
          : 0
        : posing(this)
          ? this.screen === 'title'
            ? 0.3
            : 0.55
          : ult || this.cineT > 0
            ? 0.4
            : bow
              ? 0.4
              : 0) -
        p.cine) *
      0.14;
    const lit = posing(this) && !(this.screen === 'versus' && shotOf(this.bill!).shot === 2);
    p.melt = Math.max(0, p.melt - 1 / 16);
    p.show += ((lit || this.screen === 'ending' || over ? 1 : 0) - p.show) * 0.2;
    p.lime = p.lime.map(
      (v, i) => v + ((lit && this.screen !== 'title' && !s.f[i].hidden ? 1 : 0) - v) * 0.15,
    ) as [number, number];
    // the world turns the colour of whoever's ultimate this is
    if (ult) p.dye = ult.cut.dye;
    p.wash += ((ult?.cut.wash ?? 0) - p.wash) * 0.16;
    // and the arena makes way for a world of their own. It is back at once if that was all for nothing
    const lunge = s.f.find(
        (f) =>
          f.st === 'attack' &&
          f.mv === 'super' &&
          !f.landed &&
          f.t <= moveOf(f.ch, 'super').s + moveOf(f.ch, 'super').a,
      ),
      world = ult
        ? ult.part !== 'fatal' || ult.cut.world?.fatal
          ? ult.cut.world
          : undefined
        : lunge && this.views[lunge.id].look.ultra.world;
    if (world) {
      if (p.world !== world.id) p.gone = 0;
      p.world = world.id;
      p.gone = Math.min(1, p.gone + 1 / 30);
      p.since = !ult || ult.part === 'omen' ? 0 : ult.part === 'fatal' ? 1e3 : ult.n;
      p.turn += ((world.turns && p.since >= world.turns ? 1 : 0) - p.turn) * 0.16;
    } else p.gone = Math.max(0, p.gone - 1 / (s.f.some((f) => f.landed) || fin ? 26 : 12));
    p.calm = this.calm ? 1 : 0;
    p.beat *= 0.9;
    p.time = this.t / 60;
    // colours that come apart are for blows in a fight. Here, they would blur what there is to see
    p.ca = Math.min(p.ca * 0.9, this.fx.close ? 0.5 : 9);
    p.flash *= 0.8;
    if (p.flash < 0.01) p.flash = 0;
    p.lines *= 0.88;
    if (s.freeze > 0) p.lines = 0.5;
    p.dark += ((fin ? 0.3 : 0) - p.dark) * 0.05;
    p.gore = Math.max(0, p.gore - 0.00008);
    p.waves = p.waves
      .map(([x, y, q, w]) => [x, y, q + 0.028, w] as [number, number, number, number])
      .filter((w) => w[2] < 1);
    p.impact = this.imp.shift() ?? 0;
    if (this.xray) {
      p.impact = p.lines = 0;
      p.flash *= 0.4;
      p.dark = 0.5;
    }
    const bl = this.t % 420;
    p.blink = bl < 14 && p.shock < 0.1 && p.glare < 0.05 ? Math.sin((bl / 14) * Math.PI) : 0;
    // the sky watches the fight, turns to anything violent, and stares at whatever hazard is waking
    p.spill += (this.spilt - p.spill) * 0.012;
    p.shock *= 0.972;
    const danger = s.phase === 'fight' ? s.arena.hazards.find((h) => h.st !== 'rest') : undefined,
      aim = danger?.spec.kind === 'glare' ? danger : null;
    p.glare += ((aim ? (aim.st === 'on' ? 1 : 0.5) : this.stare) - p.glare) * (aim?.st === 'on' ? 0.5 : 0.06);
    const meal = this.stare > 0.1 ? this.views[s.winner ? 0 : 1].j.chest : null,
      keen = danger || meal ? 0.14 : p.shock > 0.2 ? 0.22 : 0.05,
      at = danger ? danger.x : meal ? meal.x : this.shockAt,
      lk =
        keen > 0.05
          ? (at - this.cam.x) / 420
          : (cx - this.cam.x) / 300 + Math.sin(this.t * 0.011) * 0.4 + (a.x + b.x) / 1400,
      down = meal
        ? Math.max(-1.1, Math.min(0.2, -meal.y / 330 - 1.4))
        : keen > 0.05
          ? -1.1
          : -0.6 + Math.sin(this.t * 0.017) * 0.25;
    p.look = [
      p.look[0] + (Math.max(-1, Math.min(1, lk)) - p.look[0]) * keen,
      p.look[1] + (down - p.look[1]) * keen,
    ];
  }

  /** Bones that a scene is showing break, and the skin closes over them again. */
  private snapBones(v: FighterView) {
    const p = v.peek;
    if (!p) return;
    p.t++;
    if (p.t === p.breaks) {
      this.snd.play([
        ['crack', 0.5 + p.force * 0.5],
        ['pop', p.force * 0.6, 0.02],
        ['grind', p.force * 0.5, 0.05],
      ]);
      this.cam.shake = Math.max(this.cam.shake, 8 + p.force * 14);
      this.slow = Math.max(this.slow, p.shuts - p.breaks);
    }
    if (p.t > p.shuts + SHUT) v.peek = null;
  }

  /** One whole picture. */
  render() {
    arrange(this);
    this.world.draw(this.p);
  }

  begin(a: CharId, b: CharId, mode: Mode, stage = this.stageId) {
    clearQueue();
    this.snd.boom();
    this.stageId = stage;
    this.speaker.hush();
    this.start(a, b, mode);
    this.sharpen();
    this.screen = 'fight';
    this.paused = false;
    closeAll(this);
    this.moveList = 0;
    // practice starts at once, with no round to announce
    if (this.practicing) this.resetPractice();
    else for (const e of this.sim.ev.splice(0)) this.on(e);
  }
  /** Show who is about to fight, each on their own. Any button goes straight to the fight. `late` is only for player 2. */
  present(a: CharId, b: CharId, mode: Mode, stage: StageId, late = false) {
    this.stageId = stage;
    this.speaker.hush();
    this.start(a, b, 'demo');
    this.sim.ev.length = 0;
    this.mode = mode;
    this.bill = { n: -1, cast: [a, b], stage, late };
    this.screen = 'versus';
    closeAll(this);
  }
  /** One tick of that. */
  private introduce() {
    const bill = this.bill!,
      { shot, t } = (bill.n++, shotOf(bill));
    if (shot === 2) {
      if (!t) this.snd.whoosh(true);
      return;
    }
    const turn = ENTRANCES[bill.cast[shot]];
    if (!t) {
      this.snd.boom();
      this.speaker.hush();
      // whatever the last one left behind
      this.fx.clear(true);
    }
    if (t === turn.says) this.speaker.boast(shot, bill.cast[shot]);
    this.stagehand(turn, t, shot, shot ? HOME : -HOME, shot ? -1 : 1);
  }
  /** Set off whatever a turn on stage has planned for tick n. */
  private stagehand({ cues = [] }: Turn, n: number, who: 0 | 1, home: number, dir: number) {
    const q: Hand = {
      fx: this.fx,
      snd: this.snd,
      v: this.views[who],
      f: this.sim.f[who],
      home,
      dir,
      shake: (by) => (this.cam.shake = Math.max(this.cam.shake, by)),
      wave: (at, power) => this.wave(at.x, at.y, power),
      flash: (power, colour) => this.flash(power, colour),
    };
    for (const [at, go] of cues) if (at === n) go(q);
  }
  /** The match is won. Unless the finisher has left the stage full, the winner has something to add. */
  private triumph() {
    const s = this.sim,
      w = s.f[s.winner],
      { half } = this.stage.def,
      wall = half - Math.abs(w.x) < 260;
    if (reel(s) || w.st !== 'win' || w.y) return;
    const turn = TRIUMPHS[w.ch],
      most = half - (turn.off ?? 0);
    // with their back to a wall, or a nose against it, there is only one way to go
    this.encore = {
      turn,
      n: -1,
      up: turn.ends,
      home: turn.off ? Math.min(most, Math.max(-most, w.x)) : w.x,
      dir: wall ? (w.x > 0 ? -1 : 1) : w.face,
      ...(turn.room && this.beside(turn.room)),
    };
  }
  /**
   * The nearest place with this much room on both sides, clear of the boss. He is a hill when he is dead, and anyone
   * else is flat enough. What there is less of lies behind them, where things come from.
   */
  private beside(room: number): { home: number; dir: 1 | -1 } | undefined {
    const s = this.sim,
      { x, ch } = s.f[s.winner ? 0 : 1],
      at = s.f[s.winner].x;
    if (CHARS[ch].half < 60) return;
    const { head, hip } = this.views[s.winner ? 0 : 1].j,
      parts = this.fx.gore.pieces.flatMap(({ part }) => part?.limp.solids ?? []),
      // where he lies, and how far from there it is clear
      lies: [number, number][] = parts.length
        ? parts.map((o) => [o.at.x, room + (o.limb === 'chest' || o.limb === 'pelvis' ? 110 : 50)])
        : [head.x, hip.x, x].map((x) => [x, room + 110]),
      clear = (home: number) => lies.every(([x, far]) => Math.abs(home - x) >= far - 1);
    if (clear(at)) return;
    const [home] = lies
      .flatMap(([x, far]) => [x - far, x + far])
      .filter((x) => Math.abs(x) + room < this.stage.def.half && clear(x))
      .sort((a, b) => Math.abs(a - at) - Math.abs(b - at));
    if (home === undefined) return;
    const left = lies.filter(([x]) => x < home).length;
    return { home, dir: left * 2 > lies.length ? -1 : 1 };
  }
  /** One tick of that. It goes on beside the results. */
  private celebrate() {
    const { encore: c, sim: s } = this;
    if (!c) return;
    c.n++;
    placed(s.f[s.winner], c.turn, c.n, c.home, c.dir, 'win');
    this.views[s.winner].show = { act: 'turn', turn: c.turn, t: c.n };
    this.stagehand(c.turn, c.n, s.winner as 0 | 1, c.home, c.dir);
  }
  /** Straight to the results. */
  curtsy() {
    if (this.encore) this.encore.up = Math.min(this.encore.up, this.encore.n);
  }
  /** On to the fight itself. */
  met() {
    const { cast, stage } = this.bill!;
    this.begin(...cast, this.mode, stage);
    // the camera is there already
    this.p.melt = 0;
  }
  /** Every way in which this fight can end someone in pieces, worked out before anyone needs it. */
  private sharpen() {
    const all = new Map<CharId, PlanId[]>();
    this.views.forEach((v, i) => {
      const { finisher, endings, ultra } = CHARS[this.views[i ? 0 : 1].ch],
        kills = [finisher, endings.second, endings.secret, ultra.fatal, STAGES[this.stageId].finisher],
        ids = kills.flatMap((k): PlanId[] => {
          const style = k?.kill.style;
          if (!style || style === 'flat') return [];
          // scenes that do it themselves may still want the head
          return style === 'gone' || style === 'stays' ? ['head torn'] : [planId(style)];
        });
      // something heavy can fall on anyone
      all.set(v.ch, [...(all.get(v.ch) ?? []), ...ids, 'burst crushed']);
    });
    for (const [ch, ids] of all) {
      const { butcher } = LOOKS[ch];
      butcher().keep(ids);
      butcher().prepare(ids);
      butcher().bone();
    }
  }
  /** The same fight from the top. */
  again() {
    const [a, b] = this.sim.f;
    this.begin(a.ch, b.ch, this.mode);
  }
  home() {
    this.practicing = this.paused = this.climbing = false;
    this.run = null;
    closeAll(this);
    this.speaker.hush();
    this.screen = 'title';
    this.start(ROSTER[0], ROSTER[1], 'demo');
    this.sim.ev.length = 0;
  }
  /** Show the arena under the cursor, with the chosen fighters in it. */
  preview() {
    const { mode } = this,
      [a, b] = this.pick,
      p = a === 'random' ? ROSTER[0] : a;
    // for a random one, whichever is next: they all go by. See TOUR
    this.stageId =
      this.arena === 'random'
        ? this.arenas[(this.arenas.indexOf(this.stageId) + 1) % this.arenas.length]
        : this.arena;
    this.start(p, b === 'random' ? rival(p) : b, 'demo');
    this.sim.ev.length = 0;
    this.mode = mode;
  }

  /** The screen between the fights of the ladder, with the two of them waiting behind it. */
  toLadder(quiet = false) {
    const run = this.run!,
      { mode } = this;
    this.speaker.hush();
    this.stageId = arenaOf(run);
    this.start(run.you, nextFoe(run), 'demo');
    this.sim.ev.length = this.sim.arena.hazards.length = 0;
    this.mode = mode;
    if (quiet) return;
    closeAll(this);
    this.screen = 'ladder';
    this.speaker.boast(1, nextFoe(run), 0.5);
  }
  /** The next fight of the ladder, or the same one again. */
  climb() {
    const run = this.run!;
    // a god makes an entrance, but not every time
    if (atTop(run) && !run.falls) this.present(run.you, nextFoe(run), '1p', arenaOf(run), true);
    else this.begin(run.you, nextFoe(run), '1p', arenaOf(run));
  }
  /** What the winner of the ladder does with the rest of their life. */
  toEnding() {
    const ch = this.run!.you,
      { mode } = this;
    this.speaker.hush();
    this.stageId = endingOf(ch).arena;
    this.start(ch, BOSS, 'demo');
    this.mode = mode;
    const s = this.sim,
      [f, v] = s.f;
    s.ev.length = 0;
    s.phase = 'end';
    s.pt = 0;
    s.winner = 0;
    f.st = 'win';
    f.t = f.x = 0;
    f.face = 1;
    v.x = 300;
    v.hidden = true;
    this.snap();
    this.tale = { n: 0, lines: 0, shot: -1 };
    closeAll(this);
    this.screen = 'ending';
  }
  private tell() {
    const { tale } = this,
      { sounds = [], every } = endingOf(this.sim.f[0].ch);
    tale.n++;
    if (tale.n === LINES_AT[tale.lines]) this.nextLine();
    for (const [at, s] of sounds) if (at === tale.n) this.snd.antic(s);
    if (every && tale.n < OVER && tale.n % every[0] === 0) this.snd.antic(every[1]);
  }
  /** Bring up the next line of the ending. Returns whether there was one. */
  nextLine() {
    const { tale } = this;
    if (tale.lines === LINES_AT.length) return false;
    // the scene keeps up with whoever reads fast
    tale.n = Math.max(tale.n, LINES_AT[tale.lines++]);
    this.snd.nail();
    return true;
  }

  /** Players whose controller is gone. */
  missing() {
    return this.seats.missing(this.mode);
  }
  /** Stop the fight when a controller drops out. */
  checkLost() {
    const gone = this.missing();
    if (gone.length) this.binding = null;
    if (this.screen === 'arena' && this.mode === '2p' && gone.length) this.screen = 'select';
    if (this.screen === 'select' && this.mode === '2p') for (const i of gone) this.locked[i] = false;
    if (!gone.length || this.paused || this.screen !== 'fight' || this.sim.phase === 'end') return;
    this.paused = true;
    closeAll(this);
    clearQueue();
    this.snd.ui();
  }

  frame(dt: number) {
    this.pausedFor = this.paused ? this.pausedFor + dt : 0;
    this.pads = readPads();
    this.seats.sync(this.pads.map((p) => p.index));
    this.checkLost();
    for (const p of this.pads) for (const n of p.hits) padPress(this, p, n);
    for (const k of pressed.splice(0)) key(this, k);
    // Frame times wobble by a fraction of a millisecond. Rounding them to the screen's rhythm keeps a
    // 60Hz screen at one step per frame, instead of now and then none (a late press) and then two.
    const beat = Math.round(dt / (STEP / 2)) * (STEP / 2),
      { t } = this;
    if (Math.abs(dt - beat) < 0.5) dt = beat;
    const step = dt * (this.slow > 0 ? SLOW : 1),
      halted = this.sim.hitstop > 0;
    if (!this.paused) {
      this.acc = Math.min(this.acc + step, 100);
      if (this.acc >= STEP) this.world.settle();
      const m = this.mode;
      if (this.screen !== 'fight' && !posing(this)) this.mode = 'demo';
      while (this.acc >= STEP) {
        this.acc -= STEP;
        this.tick();
      }
      this.mode = m;
      if (this.screen === 'versus' && met(this.bill!)) this.met();
    }
    if (this.screen === 'fight')
      this.snd.music(this.stage.def.music, tension(this.sim, this.spilt, !!this.ultimate()), this.paused);
    else this.snd.music('menu', MENU[this.screen]);
    // a cutscene has its own sounds
    this.snd.place(this.screen === 'fight' ? this.stageId : null, this.paused ? 0 : this.staged ? 0.3 : 1);
    // The fight moves 60 times a second. A faster screen, or slow motion, gets pictures in between, which go from the
    // last tick to this one. The first of them comes as soon as it would without. See docs/performance.md.
    this.due += dt;
    this.fresh ||= this.t !== t;
    const slow = step < dt,
      gap = this.pace.smooth && !this.paused ? STEP / 2 : STEP,
      // a blow lands at once
      hit = !halted && this.sim.hitstop > 0,
      k = (this.pace.smooth || slow) && !hit && !this.paused ? Math.min(1, (this.acc + step) / STEP) : 1;
    // a new step never waits. The others only come when there is time for them, on a screen of any speed
    if (!this.fresh && (this.due < gap - 0.5 || (!this.paused && k <= this.shown))) return;
    this.due = Math.max(-gap, Math.min(this.due - gap, gap));
    this.show(k);
  }
  /** Draw what is `k` of the way from the last tick to this one. */
  private show(k: number) {
    if (this.fresh || this.paused) arrange(this);
    this.fresh = false;
    this.shown = this.world.draw(this.p, k);
  }
}

const g = new Game();
listen(
  () => g.snd.start(),
  (pad) => g.seats.drop(pad),
);
g.snd.warm();
g.speaker.warm();
// whoever accepted the warning, on any device, has already allowed sound
if (navigator.userActivation?.hasBeenActive) g.snd.start();
// some systems pause sound while the game is in the background
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && g.snd.ctx) g.snd.start();
});
addEventListener('resize', () => g.resize());

let last = performance.now();
function loop(now: number) {
  // the first frame can be stamped earlier than the end of loading, and time never runs backwards
  const dt = Math.min(100, Math.max(0, now - last));
  last = now;
  g.frame(dt);
  g.quality(dt);
  g.pace.mark(dt);
  requestAnimationFrame(loop);
}
if (params.has('debug')) Object.assign(window, { g, held, noInput, settings }); // drive by hand: g.tick(); g.render()
if (params.has('debug'))
  Object.assign(window, {
    /** Contact sheet: run the game and overlay n frames, one every `every` ticks. */
    sheet(n: number, every: number, cols = 3) {
      const k = mk();
      k.id = 'sheet';
      document.getElementById('sheet')?.remove();
      k.width = 1920;
      k.height = 1080;
      k.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;z-index:9';
      const c = k.getContext('2d')!,
        w = 1920 / cols,
        h = (w * 9) / 16;
      for (let i = 0; i < n; i++) {
        for (let j = 0; j < every; j++) {
          g.tick();
          g.render();
        }
        const x = (i % cols) * w,
          y = Math.floor(i / cols) * h;
        c.drawImage($('gl'), x, y, w, h);
        c.drawImage($('hud'), x, y, w, h);
      }
      document.body.append(k);
      return [g.sim.phase, ...g.sim.f.map((f) => `${f.st} ${f.hp.toFixed(0)}`)].join(' | ');
    },
  });
if (!params.has('step')) requestAnimationFrame(loop);
