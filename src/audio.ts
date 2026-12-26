// Plays the sounds of foley.ts in layers, and the music. Everything is synthesised, except for what
// recordings.ts lists.
import { Air } from './air.ts';
import type { AnticSound } from './antics.ts';
import { Band } from './band.ts';
import { FOLEY, RATE, render, takesOf, type Foley } from './foley.ts';
import { FLOORS, HEARD, KICKS, lands, swung } from './heard.ts';
import type { PieceKind } from './gore.ts';
import type { Power } from './impact.ts';
import type { CharId, MoveId } from './moves.ts';
import type { TrackId } from './music.ts';
import { CRY_RECORDINGS, RECORDINGS } from './recordings.ts';
import { MAX_VOLUME, save, settings, type Channel } from './settings.ts';
import { OMEN, type By } from './sim.ts';
import type { StageId } from './stages.ts';

/** Above everything there is to hear in the music, in Hz. */
const OPEN = 18000;
type Note = [number, number];
/** A sound, how loud, how many seconds after the hit, and how fast it is played: slower is lower, and bigger. */
export type Layer = [sound: Foley, volume: number, after?: number, rate?: number];

/** What each kind of piece sounds like on the floor, by how hard it lands, from 0 to 1. */
const soft = (hard: number): Layer[] => [[hard > 0.5 ? 'squish' : 'wet', 1]],
  LANDS: Record<PieceKind, (hard: number) => Layer[]> = {
    body: () => [
      ['fall', 1.7],
      ['squish', 1, 0.02],
    ],
    stone: () => [['crack', 0.8]],
    tooth: () => [['teeth', 0.7]],
    bone: () => [
      ['crack', 0.8],
      ['wet', 0.5, 0.01],
    ],
    jaw: () => [
      ['crack', 0.7],
      ['teeth', 0.6, 0.03],
    ],
    spine: () => [
      ['spine', 0.7],
      ['wet', 0.4, 0.01],
    ],
    ribs: () => [
      ['crunch', 0.7],
      ['wet', 0.4, 0.02],
    ],
    // some are full of something, some of air, and an eye just goes
    heart: () => [
      ['squish', 0.9],
      ['pop', 0.4, 0.01],
    ],
    stomach: (hard) => [['slurp', 0.6], ...(hard > 0.5 ? ([['splat', 0.5]] as Layer[]) : [])],
    lung: () => [
      ['wet', 0.9],
      ['stretch', 0.4, 0.02],
    ],
    liver: (hard) => [[hard > 0.5 ? 'splat' : 'wet', 0.8]],
    kidney: soft,
    fat: () => [['wet', 0.8, 0, 0.85]],
    tongue: () => [['slurp', 0.6]],
    windpipe: () => [
      ['wet', 0.7],
      ['crunch', 0.3, 0.01, 1.3],
    ],
    brain: () => [
      ['chew', 0.6],
      ['wet', 0.6],
    ],
    eye: () => [['pop', 0.9]],
    meat: soft,
    strip: () => [['wet', 1]],
  };

const BLUNT: Record<Power, Layer[]> = {
  light: [
    ['smack', 0.8],
    ['wet', 0.2, 0.01],
  ],
  heavy: [
    ['smack', 0.6],
    ['thud', 0.85],
    ['crack', 0.6, 0.012],
    ['wet', 0.35, 0.03],
  ],
  special: [
    ['smack', 0.65],
    ['thud', 1],
    ['sub', 0.7],
    ['crack', 0.8, 0.012],
    ['wet', 0.5, 0.03],
  ],
  kill: [
    ['smack', 0.7],
    ['thud', 1],
    ['sub', 1],
    ['crunch', 1, 0.03],
    ['splat', 0.7, 0.07],
  ],
};
const BLADE: Record<Power, Layer[]> = {
  light: [
    ['slice', 0.75],
    ['wet', 0.42, 0.015],
  ],
  heavy: [
    ['cleave', 1],
    ['thud', 0.7],
    ['wet', 0.6, 0.03],
  ],
  special: [
    ['cleave', 0.85],
    ['thud', 0.75],
    ['sub', 0.6],
    ['wet', 0.75, 0.03],
    ['crack', 0.45, 0.04],
  ],
  kill: [
    ['cleave', 1],
    ['thud', 0.8],
    ['sub', 0.95],
    ['splat', 0.95, 0.04],
    ['crunch', 0.6, 0.06],
  ],
};
/** Each step up keeps what the one below has and adds something of its own, so that you can hear which it
 *  was: a slap, then a thump with a crack in it, then a deep drop, then a skull caving in. */
export const hitLayers = (slash: boolean, power: Power): Layer[] => (slash ? BLADE : BLUNT)[power];
/** The same from somebody in particular: what they hit with in place of the fist or blade, and their weight behind it. */
export function blowLayers(slash: boolean, power: Power, { ch, mv }: By): Layer[] {
  const [[first, v], ...rest] = hitLayers(slash, power),
    own = lands(ch, mv) ?? [[first, 1]],
    // twice the size is not twice as slow
    deep = HEARD[ch].size ** -0.5;
  return [
    ...own.map(([s, k, after = 0, rate]): Layer => [s, v * k, after, rate]),
    ...rest.map(([s, k, after, rate = 1]): Layer => [s, k, after, HEAVY.has(s) ? rate * deep : rate]),
  ];
}
const HEAVY = new Set<Foley>(['thud', 'sub']);
export const blockLayers = (power: Power): Layer[] =>
  power === 'light'
    ? [['clink', 0.75]]
    : power === 'heavy'
      ? [
          ['clang', 0.6],
          ['clink', 0.25],
          ['thud', 0.4],
        ]
      : [
          ['clang', 0.85],
          ['clang', 0.4, 0.035],
          ['clink', 0.3],
          ['thud', 0.8],
        ];
/** Nothing on a guard bleeds or bites. */
const WET = new Set<Foley>(['claw', 'teeth', 'chew', 'splat', 'squish', 'crunch', 'slurp', 'fall', 'slice']);
/** How long into a swing it is at its loudest, in ticks: the moment it should meet something. */
const PEAK = { whoosh: 5, heave: 11 };
/** The swing of a blow, and how many ticks before it lands that starts. */
export const swingOf = (heavy: boolean): { layer: Layer; lead: number } =>
  heavy ? { layer: ['heave', 0.4], lead: PEAK.heave } : { layer: ['whoosh', 0.2], lead: PEAK.whoosh };

export class Sound {
  ctx: AudioContext | null = null;
  private out!: GainNode;
  private mus!: GainNode;
  private sfx!: GainNode;
  /** For the announcer and fighters. speaker.ts plays on it. */
  voice!: GainNode;
  /** The music goes through here, so that big hits can push it down for a moment. */
  private duck!: GainNode;
  /** Takes the pitches of speech out of the music while someone is talking. */
  private talk!: BiquadFilterNode;
  /** From when to when that is. */
  private talked = { from: 0, end: 0 };
  /** Muffles the music while the game is paused. */
  private lid!: BiquadFilterNode;
  private shut = false;
  private band!: Band;
  private readonly air = new Air();
  private noise!: AudioBuffer;
  private takes = new Map<string, AudioBuffer>();
  /** The take of each sound that played last, when it started and how loud. */
  private last = new Map<Foley, { take: number; at: number; v: number }>();
  /** The latest duck: how low, when it began, and when the music is back to full. */
  private ducked = { to: 1, at: 0, hold: 0, end: 0 };
  /** How many recordings have replaced the takes of a sound. */
  private recorded = new Map<Foley, number>();
  /** Recorded cries, by who and which: 'man scream'. */
  cries = new Map<string, AudioBuffer[]>();
  /** The rumble before a killing blow. */
  private dread: { gain: GainNode; all: AudioScheduledSourceNode[]; end: number } | null = null;
  /** Seconds that pass for each second of the fight: more than one in slow motion. */
  pace = () => 1;
  /** When a piece of somebody last landed. */
  private landed = 0;
  /** When sound was first asked for. */
  private asked = 0;
  /** Make the sounds ahead of time, one every few milliseconds so that nothing stutters. */
  warm() {
    const todo = FOLEY.flatMap((s) => Array.from({ length: takesOf(s) }, (_, n) => [s, n] as const)),
      next = () => {
        const one = todo.shift();
        if (!one) return;
        this.take(...one);
        setTimeout(next, 8);
      };
    setTimeout(next, 8);
  }
  private take(s: Foley, n: number) {
    const id = `${s}${n}`;
    let b = this.takes.get(id);
    if (!b) {
      const d = render(s, n);
      b = new AudioBuffer({ length: d.length, sampleRate: RATE });
      b.copyToChannel(d, 0);
      this.takes.set(id, b);
    }
    return b;
  }
  /** Fetch the recordings, and use each sound as soon as all of its files are in. */
  private async record(c: AudioContext) {
    const get = async (files: string[], done: (all: AudioBuffer[]) => void) => {
      try {
        done(
          await Promise.all(files.map(async (f) => c.decodeAudioData(await (await fetch(f)).arrayBuffer()))),
        );
      } catch {
        // the generated one will do
      }
    };
    await Promise.all([
      ...Object.entries(RECORDINGS).map(([s, files]) =>
        get(files, (all) => {
          all.forEach((b, n) => this.takes.set(`${s}${n}`, b));
          this.recorded.set(s as Foley, all.length);
        }),
      ),
      ...Object.entries(CRY_RECORDINGS).flatMap(([cast, cries]) =>
        Object.entries(cries).map(([cry, files]) =>
          get(files, (all) => this.cries.set(`${cast} ${cry}`, all)),
        ),
      ),
    ]);
  }
  /** Turn sound on. Browsers refuse until the player has done something, so this is called on every click,
   *  key and controller press, and picks up again after the system has paused the sound. */
  start() {
    if (this.on) return;
    if (this.ctx) {
      this.ctx.resume().catch(() => {});
      return;
    }
    this.asked = performance.now();
    const c = (this.ctx = new AudioContext());
    const comp = c.createDynamicsCompressor();
    comp.threshold.value = -14;
    // the compressor is a moment late for sudden peaks, so round those off instead of letting them crackle
    const half = c.createGain(),
      round = c.createWaveShaper(),
      soft = new Float32Array(1025);
    half.gain.value = 0.5; // the curve covers -1 to 1, and peaks reach nearly 2
    for (let i = 0; i < 1025; i++) {
      const x = (i / 512 - 1) * 2,
        over = Math.max(0, Math.abs(x) - 0.6);
      soft[i] = Math.sign(x) * (Math.min(0.6, Math.abs(x)) + 0.38 * Math.tanh(over / 0.38));
    }
    round.curve = soft;
    comp.connect(half).connect(round).connect(c.destination);
    this.out = c.createGain();
    this.out.connect(comp);
    this.mus = c.createGain();
    this.sfx = c.createGain();
    this.voice = c.createGain();
    this.duck = c.createGain();
    this.talk = c.createBiquadFilter();
    this.talk.type = 'peaking';
    this.talk.frequency.value = 1100;
    this.talk.Q.value = 0.4;
    this.lid = c.createBiquadFilter();
    this.lid.frequency.value = OPEN;
    this.shut = false;
    this.mus.connect(this.talk).connect(this.lid).connect(this.duck).connect(this.out);
    this.band = new Band(c, this.mus);
    for (const bus of [this.sfx, this.voice]) bus.connect(this.out);
    this.level();
    this.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    void this.record(c);
  }
  get on() {
    return this.ctx?.state === 'running';
  }
  /** The browser was asked for sound and hasn't given it. */
  get refused() {
    return !!this.ctx && !this.on && performance.now() - this.asked > 500;
  }
  get muted() {
    return settings.muted;
  }
  toggle() {
    settings.muted = !settings.muted;
    save();
    this.level();
  }
  /** Set every bus to the chosen volume. */
  level() {
    if (!this.ctx) return;
    // squared, so that each step down sounds like about the same step
    const v = (c: Channel) => (settings.volume[c] / MAX_VOLUME) ** 2;
    this.out.gain.value = settings.muted ? 0 : 0.7 * v('master');
    this.mus.gain.value = 0.34 * v('music');
    this.sfx.gain.value = v('effects');
    this.voice.gain.value = v('voices');
  }
  private env(g: GainNode, v: number, t: number, d: number) {
    g.gain.setValueAtTime(v, t);
    g.gain.exponentialRampToValueAtTime(0.0008, t + d);
  }
  private hiss(
    type: BiquadFilterType,
    f0: number,
    f1: number,
    q: number,
    v: number,
    d: number,
    at = 0,
    to?: AudioNode,
  ) {
    const c = this.ctx;
    if (!c || !this.on) return;
    const t = Math.max(c.currentTime, at),
      s = c.createBufferSource(),
      f = c.createBiquadFilter(),
      g = c.createGain();
    s.buffer = this.noise;
    f.type = type;
    f.Q.value = q;
    f.frequency.setValueAtTime(f0, t);
    f.frequency.exponentialRampToValueAtTime(f1, t + d);
    this.env(g, v, t, d);
    s.connect(f)
      .connect(g)
      .connect(to ?? this.sfx);
    s.start(t, Math.random());
    s.stop(t + d);
  }
  private tone(type: OscillatorType, [f0, f1]: Note, v: number, d: number, at = 0, to?: AudioNode) {
    const c = this.ctx;
    if (!c || !this.on) return;
    const t = Math.max(c.currentTime, at),
      o = c.createOscillator(),
      g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(f1, t + d);
    this.env(g, v, t, d);
    o.connect(g).connect(to ?? this.sfx);
    o.start(t);
    o.stop(t + d);
  }
  /** Play layers together. Each one is a different take from last time, at a slightly different pitch and
   *  volume, so the same hit never sounds the same twice. `k` is how loud all of them are, and `skip` leaves out
   *  the first seconds. */
  play(layers: Layer[], k = 1, skip = 0) {
    const c = this.ctx;
    if (!c || !this.on) return;
    for (const [s, v, after = 0, rate = 1] of layers) {
      const vol = v * k,
        // layers of one hit belong together, but what comes later waits for slow motion
        at = c.currentTime + after * (after > 0.15 ? this.pace() : 1),
        was = this.last.get(s);
      // one event often sets off another; the same sound twice at once is only louder
      if (was && Math.abs(at - was.at) < 0.03 && was.v >= vol) continue;
      const n = this.recorded.get(s) ?? takesOf(s),
        take = was ? (was.take + 1 + Math.floor(Math.random() * (n - 1))) % n : Math.floor(Math.random() * n),
        src = c.createBufferSource(),
        g = c.createGain();
      this.last.set(s, { take, at, v: vol });
      src.buffer = this.take(s, take);
      src.playbackRate.value = rate * (0.93 + Math.random() * 0.14);
      const loud = vol * (0.88 + Math.random() * 0.12);
      g.gain.value = loud;
      if (skip) {
        // straight into the middle would click
        g.gain.setValueAtTime(0, at);
        g.gain.linearRampToValueAtTime(loud, at + 0.012);
      }
      src.connect(g).connect(this.sfx);
      src.start(at, skip);
    }
  }
  whoosh(h: boolean) {
    this.play([h ? ['heave', 0.4] : ['whoosh', 0.2]]);
  }
  squelch(v = 0.5) {
    this.play([['wet', v]]);
  }
  /** Drop the music to `to` of its volume, keep it there for `hold` seconds, then let it back over `back`. A
   *  smaller hit during a bigger one's duck doesn't bring the music back early. */
  dip(to: number, back: number, hold = 0) {
    if (!this.ctx || !this.on) return;
    const t = this.ctx.currentTime,
      { gain } = this.duck,
      now = gain.value,
      was = this.ducked;
    // several at once: the deepest counts, and so does one that is still being held
    if (t - was.at < 0.03 || was.hold > t) to = Math.min(to, was.to);
    const held = Math.max(t + 0.015, t + hold, was.hold);
    this.ducked = { to, at: t, hold: held, end: Math.max(was.end, held + back) };
    gain.cancelScheduledValues(t);
    gain.setValueAtTime(now, t);
    gain.linearRampToValueAtTime(Math.min(now, to), t + 0.015); // a sudden jump would click
    gain.setValueAtTime(Math.min(now, to), held);
    gain.linearRampToValueAtTime(1, this.ducked.end);
  }
  hit(slash: boolean, power: Power, counter = false, by?: By) {
    this.play(by ? blowLayers(slash, power, by) : hitLayers(slash, power));
    if (power === 'heavy') this.dip(0.7, 0.25);
    if (power === 'special') this.dip(0.4, 0.6);
    if (power === 'kill') this.dip(0.08, 1.6);
    if (counter) {
      // the only hit with notes that go up
      this.tone('square', [520, 1560], 0.16, 0.16);
      this.tone('triangle', [1560, 3120], 0.3, 0.3);
      this.hiss('highpass', 6000, 9000, 1, 0.35, 0.18);
      if (power !== 'kill') this.dip(0.3, 0.6);
    }
  }
  /** Metal, and nothing wet. Heavier hits ring lower, with a thud behind them. */
  block(power: Power, by?: By) {
    const own = (by && lands(by.ch, by.mv)) ?? [];
    this.play([
      ...blockLayers(power),
      ...own.filter(([s]) => !WET.has(s)).map(([s, k, after, rate]): Layer => [s, k * 0.3, after, rate]),
    ]);
  }
  /** A foot put down, `hard` from 0 to 1. */
  step(ch: CharId, wall: keyof typeof FLOORS, hard: number) {
    this.play([...HEARD[ch].step, ...FLOORS[wall]], hard);
  }
  /** A body thrown into something solid that holds. */
  knock() {
    this.play([
      ['knock', 0.8],
      ['smack', 0.4],
    ]);
  }
  /** Stone breaking, or landing hard. */
  crash(v = 0.9) {
    this.play([
      ['shatter', v],
      ['sub', v * 0.6],
    ]);
    this.dip(0.4, 0.7);
  }
  /** Stone dragged off the floor. */
  scrape() {
    this.play([['drag', 0.7]]);
  }
  /** Something heavy leaves a fighter's hands. */
  hurl() {
    this.play([
      ['heave', 0.7],
      ['grab', 0.4],
    ]);
  }
  /** Hands close on someone to throw them. */
  grab() {
    this.play([
      ['grab', 0.9],
      ['smack', 0.35],
    ]);
  }
  /** Off the floor, or across it. */
  leap(ch?: CharId) {
    const h = ch && HEARD[ch];
    this.play([
      ['whoosh', 0.16, 0, h ? h.size ** -0.5 : 1],
      ...(h ? (h.leg ?? h.arm ?? []).map(([s, v, after, rate]): Layer => [s, v * 0.8, after, rate]) : []),
    ]);
  }
  /** A swing that is at its loudest when the blow lands, `ticks` from now. */
  swing(heavy: boolean, ticks: number, ch: CharId, mv: MoveId) {
    const { layer, lead } = swingOf(heavy),
      [s, v] = layer;
    // a leg is slower and heavier than an arm
    const leg = !heavy && KICKS.includes(mv);
    this.play(
      [[s, leg ? v * 1.4 : v, 0, HEARD[ch].size ** -0.5 * (leg ? 0.85 : 1)]],
      1,
      Math.max(0, lead - ticks) / 60,
    );
    // what they wear or hold is quicker than the air
    const wait = Math.max(0, ticks - PEAK.whoosh) / 60;
    this.play((swung(ch, mv) ?? []).map(([s, k, , rate]) => [s, heavy ? k : k * 0.6, wait, rate]));
  }
  /** A body hits the floor. `hard` is how fast, from 0 to 1: tripped up, thrown down, or driven into it. */
  fall(hard = 0.5, size = 1) {
    const deep = size ** -0.5;
    this.play(
      (
        [
          ['fall', 0.55 + 0.5 * hard],
          ...(hard > 0.4 ? ([['thud', hard * 0.8]] as Layer[]) : []),
          ...(hard > 0.75
            ? ([
                ['crack', 0.55, 0.012],
                ['sub', 0.6],
              ] as Layer[])
            : []),
          // and comes to rest
          ['fall', 0.1 + 0.18 * hard, 0.19],
        ] as Layer[]
      ).map(([s, v, after, rate = 1]) => [s, v * Math.min(1.2, size ** 0.4), after, rate * deep]),
    );
  }
  /** Thrown into the wall hard enough to stick to it. */
  splat() {
    this.play([
      ['knock', 0.9],
      ['fall', 0.8],
      ['crunch', 0.7, 0.03],
      ['splat', 0.8, 0.06],
    ]);
    this.dip(0.3, 0.8);
  }
  /** Heavy steel through meat, into the block under it. */
  chop() {
    this.play([
      ['clang', 0.55],
      ['smack', 0.6],
      ['crunch', 0.5, 0.02],
    ]);
  }
  /** A saw running from one side of the arena to the other. */
  saw() {
    this.play([['saw', 0.5]]);
  }
  /** A jack-in-the-box is wound up, and pops. */
  windUp() {
    this.play([['weasel', 0.75]]);
  }
  pop() {
    this.play([
      ['springs', 1],
      ['pop', 0.8],
      ['honk', 0.5, 0.06],
      ['smack', 0.6],
    ]);
  }
  /** A mallet the size of a barrel, on boards. */
  whack() {
    this.play([
      ['wood', 1],
      ['knock', 0.9],
      ['splat', 0.4, 0.04],
      ['springs', 0.3, 0.05],
    ]);
  }
  honk() {
    this.play([
      ['honk', 0.9],
      ['wood', 0.8],
      ['springs', 0.5, 0.05],
    ]);
  }
  /** Two plates the size of a table, with everything that was in them. */
  zap() {
    this.play([
      ['sub', 0.9],
      ['smack', 0.9],
      ['flame', 0.5],
      ['clang', 0.4, 0.01],
    ]);
    this.hiss('bandpass', 5200, 900, 2, 0.5, 0.32, this.ctx?.currentTime ?? 0);
    this.tone('sawtooth', [120, 58], 0.2, 0.34, this.ctx?.currentTime ?? 0);
  }
  /** A needle as long as an arm, and what comes out of it. */
  inject() {
    this.play([
      ['stab', 1],
      ['clang', 0.6, 0.01],
      ['squirt', 0.9, 0.05],
    ]);
  }
  /** The stands like that. */
  crowd() {
    this.play([['crowd', 0.35]]);
  }
  /** Something heavy let down on chains. */
  chains() {
    this.play([
      ['chains', 0.6],
      ['drag', 0.3],
    ]);
  }
  /** A mouth of rock shutting on someone. */
  bite() {
    this.play([
      ['shatter', 0.7],
      ['sub', 0.9],
      ['crunch', 0.9],
      ['splat', 0.7, 0.05],
    ]);
  }
  /** Meat and bone under strain. */
  strain() {
    this.play([
      ['wet', 0.7],
      ['crack', 0.5, 0.02],
    ]);
  }
  /** One of the many cuts of a finisher. */
  cut() {
    this.play([
      ['slice', 0.6],
      ['wet', 0.5, 0.02],
    ]);
  }
  boom() {
    this.play([
      ['sub', 1],
      ['thud', 0.9],
      ['splat', 0.5],
    ]);
  }
  /** A lot of blood at once. */
  gore() {
    this.play([
      ['sub', 0.9],
      ['splat', 0.9, 0.02],
      ['crunch', 0.5, 0.05],
    ]);
    this.dip(0.1, 1.6);
  }
  /** Someone comes apart: the joints go, the meat tears, and the pieces come down. */
  dismember() {
    this.play([
      ['crunch', 1],
      ['rip', 1, 0.03],
      ['sub', 1, 0.05],
      ['splat', 1, 0.5],
      ['wet', 0.8, 0.95],
      ['wet', 0.6, 1.25],
      ['fall', 0.5, 1.1],
    ]);
    this.dip(0.05, 2.4);
  }
  /** Someone goes flat under a boulder. */
  crush() {
    this.play([
      ['shatter', 0.9],
      ['crunch', 1],
      ['sub', 1],
      ['splat', 1, 0.05],
    ]);
    this.dip(0.05, 2);
  }
  charge(seconds = 0.95, v = 1) {
    const c = this.ctx;
    if (!c || !this.on) return;
    const t = c.currentTime,
      end = t + seconds,
      g = c.createGain(),
      low = c.createOscillator(),
      high = c.createOscillator(),
      air = c.createBufferSource(),
      f = c.createBiquadFilter();
    // louder and higher all the way, and gone the moment it breaks
    g.gain.setValueAtTime(0.02 * v, t);
    g.gain.exponentialRampToValueAtTime(0.6 * v, end - 0.02);
    g.gain.linearRampToValueAtTime(0, end + 0.03);
    g.connect(this.sfx);
    low.type = high.type = 'sawtooth';
    low.frequency.setValueAtTime(35, t);
    low.frequency.exponentialRampToValueAtTime(70, end);
    high.frequency.setValueAtTime(70, t);
    high.frequency.exponentialRampToValueAtTime(700, end);
    air.buffer = this.noise;
    air.loop = true;
    f.type = 'bandpass';
    f.Q.value = 1.5;
    f.frequency.setValueAtTime(200, t);
    f.frequency.exponentialRampToValueAtTime(4500, end);
    const half = c.createGain();
    half.gain.value = 0.35;
    high.connect(half).connect(g);
    low.connect(g);
    air.connect(f).connect(g);
    for (const s of [low, high, air]) {
      s.start(t);
      s.stop(end + 0.05);
    }
  }
  /** The whistle of something enormous on its way down, louder and lower until it lands. */
  plunge(seconds: number) {
    const c = this.ctx;
    if (!c || !this.on) return;
    const t = c.currentTime,
      end = t + seconds,
      g = c.createGain(),
      whistle = c.createOscillator(),
      wobble = c.createOscillator(),
      depth = c.createGain();
    g.gain.setValueAtTime(0.03, t);
    g.gain.exponentialRampToValueAtTime(0.3, end - 0.03);
    g.gain.linearRampToValueAtTime(0, end);
    g.connect(this.sfx);
    whistle.type = 'triangle';
    whistle.frequency.setValueAtTime(1500, t);
    whistle.frequency.exponentialRampToValueAtTime(420, end);
    wobble.frequency.value = 11;
    depth.gain.value = 22;
    wobble.connect(depth).connect(whistle.frequency);
    whistle.connect(g);
    for (const s of [whistle, wobble]) {
      s.start(t);
      s.stop(end + 0.02);
    }
  }
  /** The world stops while somebody draws on everything they have, and does it their way. */
  omen(ch: CharId) {
    this.charge(OMEN / 60 + 0.05, 0.7);
    this.play(HEARD[ch].omen);
  }
  /** What the place itself sounds like. Null is nowhere. `k` is how much of it is let through. */
  place(at: StageId | null, k = 1) {
    if (this.ctx && this.on) this.air.update(this.ctx, this.sfx, this.noise, at, k, (l) => this.play(l));
  }
  /** Something with a mallet or a blade on the end of it, `seconds` before it comes down. */
  poise(kind: 'mallet' | 'cleaver' | 'maw' | 'syringe', seconds: number) {
    const last = seconds - PEAK.heave / 60;
    if (kind === 'maw')
      this.play([
        ['drag', 0.4],
        ['grind', 0.16, 0.4, 0.6],
        ['drag', 0.6, 0.75, 0.8],
      ]);
    else if (kind === 'cleaver')
      this.play([
        ['chains', 0.6],
        ['drag', 0.3],
        ['slide', 0.6, last - 0.1, 0.6],
        ['heave', 0.7, last, 0.9],
      ]);
    else if (kind === 'syringe')
      this.play([
        ['slide', 0.6],
        ['squirt', 0.35, seconds * 0.45, 1.2],
        ['heave', 0.75, last, 1.1],
      ]);
    // twice for practice
    else
      this.play([
        ['heave', 0.3],
        ['whoosh', 0.3, seconds * 0.3, 0.75],
        ['whoosh', 0.35, seconds * 0.54, 0.75],
        ['heave', 0.75, last, 0.85],
      ]);
  }
  /** A ring bell, struck n times. */
  bell(n: number) {
    for (let i = 0; i < n; i++) {
      const at = (this.ctx?.currentTime ?? 0) + i * 0.17;
      for (const [f, v] of [
        [830, 0.4],
        [1245, 0.22],
        [2230, 0.16],
        [3320, 0.08],
      ])
        this.tone('sine', [f, f * 0.995], v, 1.3, at);
      this.hiss('highpass', 5000, 3000, 1, 0.2, 0.03, at);
    }
  }
  /** One burst of a cheap alarm clock. */
  alarm() {
    const t = this.ctx?.currentTime ?? 0;
    for (let i = 0; i < 4; i++) this.tone('square', [2080, 2070], 0.12, 0.045, t + i * 0.032);
    for (let i = 0; i < 5; i++) this.tone('triangle', [3100, 3000], 0.14, 0.03, t + i * 0.026);
  }
  /** Wood on something that used to be a person. */
  bat() {
    this.play([
      ['knock', 1],
      ['crack', 1, 0.005],
      ['crunch', 0.9, 0.02],
      ['sub', 0.8],
    ]);
    this.tone('triangle', [1250, 820], 0.5, 0.12);
    this.dip(0.15, 1.2);
  }
  /** A rope snaps tight. */
  whip() {
    this.play([['whoosh', 0.5]]);
    this.hiss('bandpass', 1200, 7000, 2, 0.7, 0.07, (this.ctx?.currentTime ?? 0) + 0.05);
  }
  /** Two fingers in the mouth. */
  whistle() {
    const t = this.ctx?.currentTime ?? 0;
    this.tone('sine', [1500, 2500], 0.22, 0.2, t);
    this.tone('sine', [2500, 1300], 0.26, 0.42, t + 0.24);
  }
  /** Red-hot iron on skin. */
  sizzle() {
    this.hiss('highpass', 3800, 7500, 0.8, 0.5, 0.75);
    this.hiss('bandpass', 2400, 900, 3, 0.3, 0.5);
    this.play([
      ['flame', 0.35],
      ['stretch', 0.3, 0.05],
    ]);
  }
  /** A piece of someone meets the floor. `hard` is how fast, from 0 to 1. */
  land(kind: PieceKind, hard: number) {
    const t = this.ctx?.currentTime ?? 0,
      v = 0.12 + 0.3 * hard;
    if (t - this.landed < 0.045) return; // it rains sometimes
    this.landed = t;
    this.play(LANDS[kind](hard).map(([s, k, after = 0]): Layer => [s, v * k, after]));
  }
  /** Everything that was in somebody, coming out at once. */
  spill() {
    this.play([
      ['gush', 0.9],
      ['splat', 0.8, 0.03],
      ['slurp', 0.6, 0.12],
    ]);
  }
  /** The music holds its breath for this many seconds. */
  hush(seconds: number) {
    this.dip(0.04, 0.5, seconds * this.pace());
  }
  /** The music stops, and something low and very large comes closer for this many seconds. Then nothing at
   *  all, until the blow it was about. */
  build(seconds: number) {
    const c = this.ctx;
    if (!c || !this.on) return;
    this.release();
    const long = seconds * this.pace(),
      t = c.currentTime,
      end = t + long,
      gain = c.createGain(),
      low = c.createBiquadFilter(),
      hum = c.createOscillator(),
      growl = c.createOscillator(),
      air = c.createBufferSource();
    // longer than needed, because every hit on the way there freezes the picture for a moment
    this.dip(0.04, 0.6, long + 1);
    gain.gain.setValueAtTime(0.012, t);
    gain.gain.exponentialRampToValueAtTime(0.5, end - 0.05);
    gain.gain.linearRampToValueAtTime(0, end);
    low.type = 'lowpass';
    low.frequency.setValueAtTime(110, t);
    low.frequency.exponentialRampToValueAtTime(420, end);
    hum.type = 'triangle';
    hum.frequency.setValueAtTime(41, t);
    hum.frequency.exponentialRampToValueAtTime(58, end);
    // a little out of tune with the other, so that the two beat against each other, slower and then faster
    growl.type = 'sawtooth';
    growl.frequency.setValueAtTime(42.5, t);
    growl.frequency.exponentialRampToValueAtTime(64, end);
    air.buffer = this.noise;
    air.loop = true;
    const all = [hum, growl, air];
    for (const s of all) {
      s.connect(low);
      s.start(t);
      s.stop(end + 0.05);
    }
    low.connect(gain).connect(this.sfx);
    this.dread = { gain, all, end };
  }
  /** The blow has come, or never will. */
  release() {
    const was = this.dread,
      t = this.ctx?.currentTime ?? 0;
    this.dread = null;
    if (!was || was.end <= t) return;
    was.gain.gain.cancelScheduledValues(t);
    was.gain.gain.setTargetAtTime(0, t, 0.008);
    for (const s of was.all) s.stop(t + 0.06);
  }
  /** Something falling from a great height, landing after this many seconds. */
  drop(seconds: number) {
    this.tone('sine', [2300, 420], 0.2, seconds);
    this.dip(0.1, seconds);
  }
  snore() {
    const t = this.ctx?.currentTime ?? 0;
    for (let i = 0; i < 9; i++) this.hiss('bandpass', 190 + i * 14, 150, 5, 0.9, 0.05, t + i * 0.045);
    this.tone('sine', [900, 420], 0.06, 0.4, t + 0.48);
  }
  /** The noises of whatever has turned up uninvited. Quieter than any hit, which players have to hear. */
  antic(s: AnticSound) {
    const t = this.ctx?.currentTime ?? 0;
    switch (s) {
      case 'caw':
        for (const after of [0, 0.24, 0.46])
          for (let i = 0; i < 5; i++) {
            this.tone('sawtooth', [760 - i * 34, 620 - i * 30], 0.07, 0.05, t + after + i * 0.028);
            this.hiss('bandpass', 1500, 1000, 3, 0.2, 0.04, t + after + i * 0.028);
          }
        break;
      case 'flap':
        this.hiss('lowpass', 900, 200, 1, 0.22, 0.09);
        break;
      case 'step':
        this.hiss('bandpass', 700, 300, 1.5, 0.2, 0.05);
        break;
      case 'wet':
        this.squelch(0.35);
        break;
      case 'pop':
        this.tone('sine', [260, 980], 0.28, 0.07);
        this.squelch(0.3);
        break;
      case 'burst':
        this.play([
          ['splat', 0.55],
          ['wet', 0.5, 0.05],
          ['fall', 0.3, 0.02],
        ]);
        break;
      case 'punch':
        this.play([
          ['smack', 0.4],
          ['wet', 0.2, 0.01],
        ]);
        break;
      case 'chatter':
        for (let i = 0; i < 3; i++) this.tone('square', [1900 - i * 90, 1200], 0.05, 0.014, t + i * 0.036);
        break;
      case 'bite':
        this.play([
          ['crack', 0.35],
          ['wet', 0.35, 0.02],
        ]);
        break;
      case 'bones':
        for (let i = 0; i < 9; i++)
          this.tone('triangle', [700 + ((i * 317) % 900), 420], 0.2, 0.05, t + i * 0.05 + (i % 3) * 0.018);
        this.play([
          ['fall', 0.45],
          ['crack', 0.4, 0.05],
        ]);
        break;
      case 'squeak':
        this.tone('sine', [1900, 3100], 0.12, 0.07, t);
        this.tone('sine', [2900, 2100], 0.1, 0.08, t + 0.08);
        break;
      case 'quack':
        for (const after of [0, 0.2]) {
          this.tone('sawtooth', [520, 330], 0.12, 0.13, t + after);
          this.hiss('bandpass', 1300, 800, 4, 0.3, 0.12, t + after);
        }
    }
  }
  /** A prize is nailed up. */
  nail() {
    this.play([
      ['knock', 0.55],
      ['wet', 0.2, 0.03],
    ]);
  }
  /** A stadium on its feet. */
  cheer() {
    const t = this.ctx?.currentTime ?? 0;
    for (const [f, after] of [
      [900, 0.05],
      [1500, 0.12],
      [650, 0.2],
    ])
      this.hiss('bandpass', f, f * 0.8, 0.7, 0.4, 2, t + after);
  }
  /** One heartbeat. */
  beat() {
    const t = this.ctx?.currentTime ?? 0;
    for (const [after, v] of [
      [0, 1.1],
      [0.14, 0.7],
    ])
      this.tone('sine', [95, 38], v, 0.16, t + after);
  }
  ching() {
    for (const f of [3100, 4200, 6300]) this.tone('sine', [f, f * 0.98], 0.06, 1.1);
    this.hiss('highpass', 7000, 5000, 1, 0.1, 0.1);
  }
  gong() {
    for (const f of [82, 123, 197, 311]) this.tone('triangle', [f, f * 0.97], 0.35, 2.2);
    this.hiss('lowpass', 900, 100, 1, 0.4, 0.5);
  }
  /** A second gone at the end of the clock. Higher and harder for the last three. */
  tick(n: number) {
    const late = n <= 3;
    this.tone('square', late ? [1500, 900] : [900, 600], late ? 0.16 : 0.09, 0.06);
    this.tone('sine', [110, 45], late ? 0.7 : 0.45, 0.16);
  }
  ui() {
    this.tone('square', [500, 900], 0.08, 0.08);
  }
  /** Make room in the music for someone who talks from `after` seconds from now, for `seconds`. The drums and
   *  bass carry on. */
  makeRoom(after: number, seconds: number) {
    if (!this.ctx || !this.on) return;
    const t = this.ctx.currentTime,
      { gain } = this.talk,
      was = this.talked,
      from = was.end > t ? Math.min(was.from, t + after) : t + after,
      end = Math.max(was.end, t + after + seconds);
    this.talked = { from, end };
    gain.cancelScheduledValues(t);
    gain.setTargetAtTime(-18, Math.max(t, from), 0.03);
    gain.setTargetAtTime(0, end, 0.15);
  }
  /** Keep the music going, as hard as `tension` (0 to 1) says. Called on every frame. */
  music(track: TrackId, tension: number, paused = false) {
    if (!this.ctx || !this.on) return;
    if (paused !== this.shut) {
      this.shut = paused;
      if (paused) this.release();
      this.lid.frequency.setTargetAtTime(paused ? 420 : OPEN, this.ctx.currentTime, 0.06);
    }
    this.band.play(track, tension);
  }
}
