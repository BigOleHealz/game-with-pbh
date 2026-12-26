// Blood, sparks and dismemberment. The solid gore lives in gore.ts, and world/gore3d.ts draws it and the blood.
import { Vector3 } from 'three';
import type { FighterView } from './fighterView.ts';
import { Gore, INNARDS, severed, type Anchor, type Piece } from './gore.ts';
import type { DiceStyle } from './moves.ts';
import type { Pt } from './rig.ts';
import type { StageDef } from './stages.ts';
import type { How } from './world/cutting.ts';
import { planId } from './world/plans.ts';
import { Part } from './world/ragdoll.ts';
import { hide, slab, thickness } from './world/slab.ts';
type C2 = CanvasRenderingContext2D;
const R = (a: number, b: number) => a + Math.random() * (b - a);
const pick = <T>(a: readonly T[]) => a[Math.floor(Math.random() * a.length)];
/** The most drops, strings and unpainted stains at once. */
export const MAX_DROPS = 620;
export const MAX_STRANDS = 30;
const MAX_STAINS = 900;
/** Drops that may land on fighters and scenery in one tick. The rest fly past. */
const CATCH = 5;
/** The picture that a body is cut out of: its size, and how many pixels there are to a world unit. */
const FRAME = 1000,
  SHARP = 1.5;
const hash = (n: number) => {
  const s = Math.sin(n * 127.1) * 43758.5453;
  return s - Math.floor(s);
};

/** Blood in the air. x and y are as in the fight rules, and z is toward the camera. */
export interface Drop {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  r: number;
  /** Which of the solids it is inside of, and so can't land on until it has left them. -1 before its first tick. */
  in: number;
}
/** A string of blood, which stretches until it tears. */
export interface Strand {
  p: { x: number; y: number; z: number; vx: number; vy: number; vz: number; down: boolean }[];
  r: number;
  t: number;
}
/** Blood that has reached the floor and is waiting to be painted there. */
export interface Stain {
  x: number;
  z: number;
  r: number;
  /** The way it was going, which it is drawn out in. */
  vx: number;
  vz: number;
}
/** Something that blood can land on. */
export interface Solid {
  holds(x: number, y: number, z: number): boolean;
  /** Returns whether it left a mark. */
  take(d: Drop): boolean;
}
export interface Bit {
  x: number;
  y: number;
  z?: number;
  vx: number;
  vy: number;
  t: number;
  life: number;
  r: number;
  c: string;
  k: 'spark' | 'mist' | 'ring' | 'splash' | 'petal' | 'slash' | 'guard';
  a: number;
}
interface Lens {
  x: number;
  y: number;
  r: number;
  t: number;
  drip: number;
  seed: number;
}
export class Fx {
  drops: Drop[] = [];
  bits: Bit[] = [];
  lens: Lens[] = [];
  /** A cutscene is on, so nothing drawn flat goes over the middle of it. */
  close = false;
  strands: Strand[] = [];
  /** Emptied by whoever paints the floor. */
  stains: Stain[] = [];
  /** All blood that has landed should be wiped off everything. */
  wiped = false;
  /** Fighters, walls and objects. */
  solids: Solid[] = [];
  /** Told of every piece that hits the floor. main.ts gives it a sound. */
  landed: (p: Piece) => void = () => {};
  /** Told when a body that was cut clean through comes open, a moment after the cut. main.ts gives it a sound. */
  opened: () => void = () => {};
  /** Organs, bones, severed parts and intestines. */
  gore = new Gore({
    stain: (x, z, r, vx, vz) => this.stain(x, z, r, vx, vz),
    drip: (x, y, z, vx, vy, vz, r = R(2, 6)) => {
      if (this.drops.length < MAX_DROPS) this.drops.push({ x, y, z, vx, vy, vz, r, in: -1 });
    },
    smack: (p) => {
      if (p.wait === 0 && p.y < -40) this.blood(p.x, p.y, Math.sign(p.vx) || 1, 6, 1, 1, p.z);
      else {
        this.landed(p);
        this.blood(p.x, -6, 1, severed(p) ? 6 : 2, 0.45, 3, p.z);
        this.stain(p.x, p.z, severed(p) ? 22 : 11);
      }
    },
    slap: (p, side) => {
      // one too many, and the graphics card draws none of them
      if (this.drops.length >= MAX_DROPS) this.drops.shift();
      this.drops.push({ x: p.x, y: p.y, z: p.z, vx: side * 9, vy: 0, vz: 0, r: R(9, 13), in: 0 });
    },
  });
  /** What happens in a moment. */
  private due: { t: number; go: () => void }[] = [];
  fountains: { x: number; y: number; t: number; dir: number }[] = [];
  private splashes: string[] = [];

  /** Fit the gore between a stage's walls. */
  fit(stage: StageDef) {
    this.gore.half = stage.half;
    this.splashes = stage.splash;
  }

  /** Between rounds, the blood and guts on the floor stay. `all` wipes those too. */
  clear(all = false) {
    this.gore.clear(all);
    this.fountains = [];
    this.due = [];
    this.strands = [];
    if (all) {
      this.drops = [];
      this.bits = [];
      this.lens = [];
      this.stains = [];
      this.wiped = true;
    }
  }

  blood(x: number, y: number, dir: number, n: number, pow = 1, spread = 1, z = 6) {
    for (let i = 0; i < n && this.drops.length < MAX_DROPS; i++) {
      const a = R(-0.75, 0.6) * spread,
        v = R(3, 21) * pow,
        out = Math.cos(a) * v;
      this.drops.push({
        x: x + R(-8, 8),
        y: y + R(-8, 8),
        z: z + R(-14, 14),
        vx: out * dir + R(-1, 1),
        vy: Math.sin(a) * v - R(2, 8) * pow,
        vz: v * R(-0.34, 0.46),
        r: Math.random() < 0.16 ? R(7, 14) : R(1.8, 6),
        in: -1,
      });
    }
  }
  /** Strings and sheets of blood that follow a cut. `r` is about how far they reach. */
  burst(x: number, y: number, dir: number, r: number) {
    const n = Math.min(9, Math.round(1.5 + r / 55));
    for (let i = 0; i < n; i++)
      this.strand(x, y, R(-0.95, 0.4), dir, r * R(0.045, 0.1), R(2.6, 4.4) + r * 0.006);
    this.blood(x, y, dir, n * 2, 0.6 + r * 0.0014);
  }
  /** One string, thrown at angle `a` over the horizontal. */
  private strand(x: number, y: number, a: number, dir: number, v: number, r: number) {
    const side = R(-0.65, 0.75),
      out = Math.cos(a) * Math.cos(side) * v * dir,
      up = Math.sin(a) * v,
      z = R(-8, 22);
    if (this.strands.length >= MAX_STRANDS) this.strands.shift();
    this.strands.push({
      r,
      t: 0,
      // its end is faster than its start, so it is drawn out
      p: Array.from({ length: 7 }, (_, i) => {
        const k = 0.25 + i * 0.125;
        return {
          x: x + out * k,
          y: y + up * k,
          z,
          vx: out * k + R(-0.5, 0.5),
          vy: up * k + R(-0.5, 0.5),
          vz: Math.sin(side) * v * k + R(-0.5, 0.5),
          down: false,
        };
      }),
    });
  }
  /** `life` is how long it hangs in the air at most. */
  mist(x: number, y: number, n: number, s = 1, life = 55) {
    for (let i = 0; i < n; i++)
      this.bits.push({
        x: x + R(-30, 30),
        y: y + R(-30, 30),
        z: R(-40, 60),
        vx: R(-2, 2),
        vy: R(-2, 1),
        t: 0,
        life: R(0.45, 1) * life,
        r: R(50, 120) * s,
        c: '',
        k: 'mist',
        a: R(0, 6),
      });
  }
  sparks(x: number, y: number, dir: number, n: number, c: string[], size = 1) {
    for (let i = 0; i < n; i++) {
      const a = R(-1.4, 1.4),
        v = R(5, 24);
      this.bits.push({
        x,
        y,
        vx: Math.cos(a) * v * dir,
        vy: Math.sin(a) * v,
        t: 0,
        life: R(8, 22),
        r: R(2, 5) * size,
        c: pick(c),
        k: 'spark',
        a: 0,
      });
    }
  }
  ring(x: number, y: number, r: number, c: string) {
    if (this.close) return;
    this.bits.push({ x, y, vx: 0, vy: 0, t: 0, life: 11, r, c, k: 'ring', a: 0 });
  }
  slash(x: number, y: number, a: number, len: number, c: string, life = 14) {
    if (this.close) return;
    this.bits.push({ x, y, vx: 0, vy: 0, t: 0, life, r: len, c, k: 'slash', a });
  }
  /** A blocked hit: a curved plate of light on the side it came from. */
  guard(x: number, y: number, dir: number, r: number) {
    this.bits.push({
      x,
      y,
      vx: 0,
      vy: 0,
      t: 0,
      life: 12,
      r,
      c: '#8ff4ff',
      k: 'guard',
      a: dir < 0 ? 0 : Math.PI,
    });
  }
  splash(x: number, n: number, pow = 1) {
    for (let i = 0; i < n; i++)
      this.bits.push({
        x: x + R(-30, 30),
        y: 0,
        vx: R(-5, 5) * pow,
        vy: R(-9, -2) * pow,
        t: 0,
        life: 30,
        r: R(1.2, 3.2),
        c: pick(this.splashes),
        k: 'splash',
        a: 0,
      });
  }
  /** Chunks of broken stone, which stay on the floor until the next round. */
  rubble(x: number, y: number, n: number) {
    for (let i = 0; i < n; i++)
      this.gore.add('stone', x + R(-35, 35), y - R(10, 100), R(-13, 13), -R(4, 17), {
        s: R(0.4, 1.4),
        bleed: 0,
      });
  }
  /** A carcass or a drum of guts bursts: all of its insides, `coils` of them still joined up. */
  butcher(x: number, y: number, coils: number) {
    for (const s of [1, -1]) {
      this.gutHit(x, y - 40, s, 6);
      this.gutSpill(x, y - 40, s, coils);
      this.blood(x, y - 40, s, 34, 0.9, 1.6);
      this.burst(x, y - 40, s, 220);
    }
    this.gore.add('ribs', x, y - 40, R(-6, 6), -R(9, 15), { s: 1.3 });
    this.mist(x, y - 50, 6, 1.2);
  }
  /** Someone has been squashed flat at x: eyes pop out, blood goes everywhere. */
  crush(x: number) {
    const { gore } = this;
    for (const s of [1, -1]) {
      gore.add('eye', x, -20, s * 5, -22, { s: 1.9 });
      gore.spill(x, -20, s, 9, 1.35);
      gore.rope(x, -16, 20, s * R(11, 16), -R(5, 9));
      gore.rope(x, -16, 14, s * R(5, 9), -R(9, 13));
    }
    gore.add('brain', x, -20, R(-3, 3), -19, { s: 1.4 });
    gore.add('jaw', x, -20, R(-7, 7), -15);
    for (let i = 0; i < 7; i++) gore.add('tooth', x, -20, R(-10, 10), -R(8, 20), { bleed: 0 });
    for (const d of [1, -1]) {
      this.blood(x, -20, d, 80, 1.2, 1.3);
      this.burst(x, -20, d, 380);
      this.burst(x, -40, d, 260);
    }
    for (let i = 0; i < 26; i++) this.stain(x + R(-170, 170), R(-70, 130), R(14, 34));
    this.mist(x, -60, 14, 2);
    this.splatLens(11, 1.2);
    this.fountains.push({ x, y: -10, t: 45, dir: 0 });
  }
  /**
   * Solid gore for a hit. `g` is how gory the move is: light hits cost a scrap of meat,
   * heavy ones bring out teeth and bone, and specials organs.
   */
  gutHit(x: number, y: number, dir: number, g: number) {
    if (g < 2) return;
    this.gore.spill(x, y, dir, Math.min(5, 1 + (g >> 1)), 0.75, ['meat', 'strip']);
    if (g > 2) this.gore.spill(x, y, dir, 1 + (g >> 2), 0.9, [pick(['tooth', 'bone', 'eye']), 'tooth']);
    if (g > 3) this.gore.spill(x, y, dir, g - 3, 0.95, [pick(INNARDS), pick(INNARDS), pick(INNARDS)]);
    if (g > 5) this.gore.rope(x, y, 13, dir * R(6, 11), -R(5, 9));
  }
  /** A belly opens: organs and a long coil or two pour out. */
  gutSpill(x: number, y: number, dir: number, coils: number) {
    this.gore.spill(x, y, dir, 4 + coils * 2, 0.7);
    for (let i = 0; i < coils; i++) this.gore.rope(x, y, 18, dir * R(2, 8), -R(2, 8));
  }
  /** Guts hang out of a living fighter until `gore.drop`. */
  hang(who: number, a: Anchor) {
    this.gore.hang(who, a);
  }
  petals(x: number, y: number, n: number) {
    for (let i = 0; i < n; i++)
      this.bits.push({
        x: x + R(-500, 500),
        y: y - R(0, 500),
        vx: R(-2, 2),
        vy: R(0.6, 2.4),
        t: 0,
        life: R(120, 260),
        r: R(5, 11),
        c: pick(['#ff1f4b', '#ff7aa8', '#ffd1e4', '#a0002c']),
        k: 'petal',
        a: R(0, 6),
      });
  }
  /** Blood on the camera. While the fight is `live` it stays small, brief and in the upper corners. */
  splatLens(n: number, big = 1, live = false) {
    if (this.close) {
      // a few flecks at the very edge, which run off soon
      for (let i = 0; i < Math.min(4, n); i++)
        this.lens.push({
          x: pick([R(-10, 80), R(1200, 1290)]),
          y: R(10, 420),
          r: R(8, 26),
          t: 110,
          drip: R(20, 90),
          seed: R(0, 99),
        });
      return;
    }
    for (let i = 0; i < n; i++)
      this.lens.push(
        live
          ? {
              x: pick([R(0, 110), R(1170, 1280)]),
              y: R(120, 250),
              r: R(14, 38),
              t: 120,
              drip: R(20, 70),
              seed: R(0, 99),
            }
          : {
              // the middle is where the gore is
              x: pick([R(0, 340), R(940, 1280)]),
              y: R(20, 520),
              r: R(14, 62) * big,
              t: 0,
              drip: R(20, 190),
              seed: R(0, 99),
            },
      );
    if (this.lens.length > 22) this.lens.splice(0, this.lens.length - 22);
  }

  private stain(x: number, z: number, r: number, vx = 0, vz = 0) {
    if (this.stains.length < MAX_STAINS) this.stains.push({ x, z, r, vx, vz });
  }

  /** A picture of a fighter as they are now, `S` pixels to a world unit, and what is in the middle of it. */
  private photograph(v: FighterView, S: number, size: number) {
    const ctr = { x: (v.j.hip.x + v.j.chest.x) / 2, y: (v.j.hip.y + v.j.chest.y) / 2 },
      src = document.createElement('canvas');
    src.width = src.height = size;
    // kept in ordinary memory, since it is read back to see where the body is
    const c = src.getContext('2d', { willReadFrequently: true })!;
    c.translate(size / 2, size / 2);
    c.scale(S, S);
    c.translate(-ctr.x, -ctr.y);
    v.draw(c);
    return { src, ctr, picture: c.getImageData(0, 0, size, size) };
  }
  private posed = new Set<string>();
  /** The first picture of a fighter takes a while to get ready. Take it now, and not in the middle of a kill. */
  rehearse(v: FighterView) {
    // 3D ones are cut up by world/remains.ts
    if (v.look.actor || this.posed.has(v.ch)) return;
    this.posed.add(v.ch);
    this.photograph(v, SHARP, FRAME);
  }

  /** Take a fighter apart. `how` says what did it: a blade, being pulled, or being smashed. */
  dismember(v: FighterView, style: DiceStyle, dir: number, how?: How) {
    const { hip, chest, head } = v.j,
      ctr = { x: (hip.x + chest.x) / 2, y: (hip.y + chest.y) / 2 },
      beheaded = style === 'head' || style === 'pop',
      made = this.sever(v, style, dir, how) ?? this.slice(v, style, dir),
      late = style === 'petals' ? 20 : style === 'cubes' ? 16 : style === 'split' ? 26 : 0,
      [a, b] = made;
    if (beheaded) {
      this.behead(between(chest, head, 0.3), style === 'pop', dir, !!a?.part);
      return;
    }
    // a clean cut shows for a moment before anything comes out of it
    if (late) this.due.push({ t: late, go: () => (this.opened(), this.empty(ctr, style, dir, a, b)) });
    else this.empty(ctr, style, dir, a, b);
  }
  /** Everything that was in a body, around its middle. a and b are its first two pieces. */
  private empty(ctr: Pt, style: DiceStyle, dir: number, a?: Piece, b?: Piece) {
    const { gore } = this;
    if ((style === 'tear' || style === 'waist' || style === 'split') && a && b)
      // the halves stay tied together by the guts until those snap
      for (let k = 0; k < 4; k++) gore.rope(ctr.x, ctr.y, 22 + k * 3, 0, 0, { a: end(a, b), b: end(b, a) });
    else
      for (let k = 0; k < 4; k++)
        gore.rope(ctr.x, ctr.y + R(-20, 20), 18 + k * 2, (k % 2 ? 1 : -1) * R(3, 12), -R(6, 15));
    const kinds = [...INNARDS, 'brain', 'eye', 'eye', 'jaw'] as const,
      n = style === 'burst' ? 30 : 22;
    for (let i = 0; i < n; i++)
      gore.add(
        kinds[i % kinds.length],
        ctr.x + R(-20, 20),
        ctr.y + R(-60, 60),
        R(-10, 10) + (style === 'burst' ? dir * 5 : 0),
        -R(5, 20),
      );
    const boom = style === 'petals' || style === 'cubes' ? 110 : 200;
    this.blood(ctr.x, ctr.y, 1, boom / 2, 1.25, 2.4);
    this.blood(ctr.x, ctr.y, -1, boom / 2, 1.25, 2.4);
    if (style !== 'cubes')
      for (const s of [1, -1, 1, -1]) this.burst(ctr.x, ctr.y + R(-60, 60), s, R(260, 420));
    this.mist(ctr.x, ctr.y, 16, 2);
    this.splatLens(style === 'petals' ? 6 : 13, 1.25);
    // real wounds bleed by themselves
    if (!a?.part)
      this.fountains.push({
        x: ctr.x,
        y: style === 'tear' ? ctr.y : -70,
        t: style === 'burst' ? 50 : style === 'waist' ? 70 : 105,
        dir: 0,
      });
  }

  /** Cut up a 3D body. Returns nothing for drawn fighters. */
  private sever(v: FighterView, style: DiceStyle, dir: number, how?: How): Piece[] | null {
    const remains = v.carve?.(planId(style, how));
    if (!remains) return null;
    const made: Piece[] = [];
    remains.names.forEach((name, i) => {
      if (!remains.chunks.some((c) => c.part === i)) return;
      // there is nothing left of it that anyone would recognise
      if (style === 'pop' && name === 'head') return remains.hide(i);
      const part = new Part(remains, i),
        { x, y, z } = part.limp.middle(MID),
        G = this.gore.add('body', x, -y, 0, 0, { part, z, vz: R(-1.5, 3), s: 1, bleed: R(70, 130) });
      this.send(G, v, style, dir);
      G.gush = style === 'cubes' ? 0.6 : style === 'petals' || style === 'burst' ? 1 : 2;
      if (style === 'head' || style === 'pop') {
        if (G.wait) {
          // the knees give way
          G.wait = 34;
          G.spin.multiplyScalar(0.3);
          G.gush = 5;
        }
      } else if (style === 'burst') G.vz = R(-5, 7);
      else if (G.wait && style !== 'waist') G.dry = true;
      made.push(G);
    });
    return made;
  }

  /** Decide where a piece of a body goes, by where on it that was. */
  private send(G: Piece, v: FighterView, style: DiceStyle, dir: number) {
    const { hip, chest, head } = v.j,
      ctr = { x: (hip.x + chest.x) / 2, y: (hip.y + chest.y) / 2 },
      { x: wx, y: wy } = G;
    G.turn.identity();
    /** Turn like the hands of a clock, and tumble a little. */
    const whirl = (by: number) => G.spin.set(R(-0.2, 0.2) * by, R(-0.5, 0.5) * by, -by);
    whirl(0);
    const out = (wx - ctr.x) * 0.05,
      up = (ctr.y - wy) * 0.03;
    if (style === 'petals') {
      G.wait = 16 + Math.floor((wy - ctr.y + 200) * 0.04);
      G.vx = out + R(-3.5, 3.5);
      G.vy = -R(3, 9) - up;
      whirl(R(-0.11, 0.11));
    } else if (style === 'tear') {
      const s = Math.sign(wx - v.j.hip.x) || 1;
      G.vx = s * R(5, 7);
      G.vy = -R(4, 7);
      whirl(s * R(0.03, 0.06));
      G.bleed = 190;
    } else if (style === 'cubes') {
      // it holds together for a moment, and then the top slides off, and the next
      G.wait = 12 + Math.floor((wy - ctr.y + 200) * 0.11);
      G.vx = out * 0.9 + R(-1.5, 1.5);
      G.vy = -R(0, 3);
      whirl(R(-0.07, 0.07));
    } else if (style === 'waist') {
      const top = Math.hypot(wx - chest.x, wy - chest.y) < Math.hypot(wx - hip.x, wy - hip.y);
      G.wait = top ? 0 : 44;
      G.vx = dir * (top ? 5 : 1);
      G.vy = top ? -9 : 0;
      whirl(dir * (top ? 0.075 : -0.07));
      G.bleed = 190;
    } else if (style === 'thirds') {
      // three strikes, and each part goes its own way
      const part = Math.hypot(wx - head.x, wy - head.y) < 60 ? 2 : wy < (hip.y + chest.y) / 2 + 20 ? 1 : 0;
      G.vx = dir * [-3, 9, 5][part];
      G.vy = [-6, -15, -25][part];
      whirl(dir * [-0.05, 0.11, 0.42][part]);
      G.bleed = 190;
    } else if (style === 'split') {
      // it stands there for a moment, and then the halves peel apart
      const s = Math.sign(wx - ctr.x) || 1;
      G.wait = 26;
      G.vx = s * R(3, 4);
      G.vy = -R(2, 3);
      whirl(s * 0.035);
      G.bleed = 190;
    } else if (style === 'head' || style === 'pop') {
      const lying = Math.abs(chest.y - hip.y) < 50;
      if (Math.hypot(wx - head.x, wy - head.y) < 60) {
        // out of the park
        G.vx = dir * 15;
        G.vy = -21;
        whirl(dir * 0.38);
      } else if (!lying) {
        // the rest hasn't been told yet
        G.wait = 46;
        whirl(dir * 0.068);
      }
      G.bleed = 190;
    } else {
      G.vx = out * 2 + R(-10, 10) + dir * 6;
      G.vy = -R(8, 21);
      whirl(R(-0.3, 0.3));
    }
  }

  /** Take a picture of a drawn fighter, and cut that into real pieces. */
  private slice(v: FighterView, style: DiceStyle, dir: number): Piece[] {
    const S = SHARP,
      W = FRAME,
      H = FRAME,
      { src, ctr, picture } = this.photograph(v, S, FRAME),
      { data } = picture,
      thick = thickness(picture, S);
    let polys: Pt[][] = [
      [
        { x: 0, y: 0 },
        { x: W, y: 0 },
        { x: W, y: H },
        { x: 0, y: H },
      ],
    ];
    const cuts: [Pt, number][] = [];
    const { hip, chest, head } = v.j,
      at = (a: Pt, b: Pt, k: number) => ({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k }),
      neck = at(chest, head, 0.3),
      /** A cut square across the line from a to b. */
      across = (o: Pt, a: Pt, b: Pt): [Pt, number] => [
        { x: (o.x - ctr.x) * S + W / 2, y: (o.y - ctr.y) * S + H / 2 },
        Math.atan2(b.y - a.y, b.x - a.x) + Math.PI / 2 + R(-0.12, 0.12),
      ],
      beheaded = style === 'head' || style === 'pop';
    if (style === 'tear') cuts.push([{ x: (hip.x - ctr.x) * S + W / 2, y: H / 2 }, Math.PI / 2 + 0.12]);
    else if (style === 'waist') cuts.push(across(at(hip, chest, 0.35), hip, chest));
    else if (style === 'thirds')
      cuts.push(across(at(hip, chest, 0.3), hip, chest), across(neck, chest, head));
    // from the top of the head to between the legs
    else if (style === 'split')
      cuts.push([{ x: W / 2, y: H / 2 }, Math.atan2(head.y - hip.y, head.x - hip.x) + R(-0.05, 0.05)]);
    else if (beheaded) cuts.push(across(neck, chest, head));
    else if (style === 'cubes') {
      for (let i = 0; i < 7; i++) cuts.push([{ x: W / 2, y: H / 2 - 215 + i * 74 }, R(-0.07, 0.07)]);
      for (const x of [-34, 34]) cuts.push([{ x: W / 2 + x, y: H / 2 }, Math.PI / 2 + R(-0.06, 0.06)]);
    } else {
      const n = style === 'petals' ? 6 : 8;
      for (let i = 0; i < n; i++)
        cuts.push([
          { x: W / 2 + R(-20, 20), y: H / 2 - 230 + (i / (n - 1)) * 430 },
          (i % 2 ? 1 : -1) * R(0.15, 0.75),
        ]);
      if (style === 'burst') cuts.push([{ x: W / 2, y: H / 2 }, Math.PI / 2 + R(-0.2, 0.2)]);
    }
    for (const [o, a] of cuts) polys = polys.flatMap((p) => split(p, o, { x: Math.cos(a), y: Math.sin(a) }));
    polys = polys.map(ragged);
    const skin = hide(carve(src, polys)),
      made: Piece[] = [];
    for (const p of polys) {
      const xs = p.map((q) => q.x),
        ys = p.map((q) => q.y),
        x0 = Math.floor(Math.min(...xs)),
        y0 = Math.floor(Math.min(...ys)),
        w = Math.ceil(Math.max(...xs)) - x0,
        h = Math.ceil(Math.max(...ys)) - y0;
      if (w < 6 || h < 6) continue;
      const within = inside(p),
        flesh = (x: number, y: number, least: number) =>
          data[(Math.floor(y) * W + Math.floor(x)) * 4 + 3] > least && within(x, y);
      let sx = 0,
        sy = 0,
        k = 0;
      for (let y = Math.max(0, y0); y < Math.min(H, y0 + h); y += 6)
        for (let x = Math.max(0, x0); x < Math.min(W, x0 + w); x += 6)
          if (flesh(x, y, 200)) {
            sx += x;
            sy += y;
            k++;
          }
      if (k < 45) continue;
      sx /= k;
      sy /= k;
      const wx = ctr.x + (sx - W / 2) / S,
        wy = ctr.y + (sy - H / 2) / S;
      const G = this.gore.add('body', wx, wy, 0, 0, {
        shape: slab(
          skin,
          {
            x: x0,
            y: y0,
            w,
            h,
            solid: (x, y) => x >= 0 && y >= 0 && x < W && y < H && flesh(x, y, 128),
          },
          { x: sx, y: sy },
          S,
          thick,
        ),
        z: 0,
        vz: R(-1.5, 3),
        s: 1,
        bleed: R(60, 130),
      });
      this.send(G, v, style, dir);
      if (style === 'pop' && Math.hypot(wx - head.x, wy - head.y) < 60) {
        this.gore.pieces.splice(this.gore.pieces.indexOf(G), 1);
        continue;
      }
      made.push(G);
    }
    return made;
  }

  /** Blood keeps coming out of here for t ticks, straight up or towards `dir`. */
  fountain(x: number, y: number, t: number, dir = 0) {
    this.fountains.push({ x, y, t, dir });
  }
  /** What comes out of a neck, and out of a head that has burst. */
  private behead({ x, y }: Pt, burst: boolean, dir: number, real: boolean) {
    const { gore } = this;
    if (burst) {
      gore.add('brain', x, y, dir * 3, -17, { s: 1.5 });
      gore.add('jaw', x, y, dir * 8, -13);
      for (const s of [1, -1]) {
        gore.add('eye', x, y, s * 7, -20, { s: 1.6 });
        gore.spill(x, y, s, 7, 1.2, ['meat', 'bone', 'strip', 'meat']);
      }
      for (let i = 0; i < 9; i++) gore.add('tooth', x, y, R(-11, 11), -R(6, 20), { bleed: 0 });
    } else {
      gore.add('spine', x, y, dir * 3, -11);
      gore.spill(x, y, dir, 5, 1, ['meat', 'strip', 'tooth']);
    }
    for (const s of [1, -1]) {
      this.blood(x, y, s, burst ? 90 : 55, 1.15, 2.2);
      this.burst(x, y, s, burst ? 380 : 260);
    }
    this.mist(x, y, 12, 1.6);
    this.splatLens(burst ? 11 : 7, 1.2);
    if (!real) this.fountains.push({ x, y, t: 58, dir: 0 });
  }

  update() {
    for (const d of this.due) if (--d.t < 0) d.go();
    if (this.due.length) this.due = this.due.filter((d) => d.t >= 0);
    for (const f of this.fountains) {
      f.t--;
      const k = 0.55 + 0.45 * Math.sin(f.t * 0.7);
      for (let i = 0; i < 4; i++)
        if (this.drops.length < MAX_DROPS)
          this.drops.push({
            x: f.x + R(-14, 14),
            y: f.y,
            z: R(-12, 12),
            vx: R(-4.5, 4.5),
            vy: -R(8, 23) * k,
            vz: R(-3.6, 4.6),
            r: R(2, 9),
            in: -1,
          });
      if (f.t % 5 === 0)
        this.strand(f.x, f.y, -R(1.1, 1.5), Math.random() < 0.5 ? 1 : -1, R(13, 24) * k, R(3, 5));
    }
    this.fountains = this.fountains.filter((f) => f.t > 0);
    let left = CATCH;
    this.drops = this.drops.filter((d) => {
      d.vy += 0.72;
      d.vx *= 0.992;
      d.vz *= 0.992;
      d.x += d.vx;
      d.y += d.vy;
      d.z += d.vz;
      if (d.y > 0 && d.vy > 0) {
        this.stain(d.x, d.z, d.r, d.vx, d.vz);
        return false;
      }
      const born = d.in < 0;
      let inside = 0;
      for (let i = 0; i < this.solids.length; i++) {
        const s = this.solids[i];
        if (!s.holds(d.x, d.y, d.z)) continue;
        if (!born && left > 0 && !(d.in & (1 << i))) {
          left--;
          if (s.take(d)) return false;
        }
        inside |= 1 << i;
      }
      d.in = inside;
      return true;
    });
    this.strands = this.strands.filter((s) => {
      let flying = 0;
      s.p.forEach((q, i) => {
        if (q.down) return;
        flying++;
        q.vy += 0.6;
        q.vx *= 0.975;
        q.vz *= 0.975;
        const n = s.p[i + 1];
        if (n) {
          // it holds together for a while
          const [dx, dy, dz] = [n.x - q.x, n.y - q.y, n.z - q.z],
            l = Math.hypot(dx, dy, dz);
          if (l > 16 && l < 60) {
            const k = 0.035;
            q.vx += dx * k;
            q.vy += dy * k;
            q.vz += dz * k;
            n.vx -= dx * k;
            n.vy -= dy * k;
            n.vz -= dz * k;
          }
        }
        q.x += q.vx;
        q.y += q.vy;
        q.z += q.vz;
        if (q.y < 0) return;
        this.stain(q.x, q.z, s.r * 1.5, q.vx * 1.5, q.vz * 1.5);
        q.y = 0;
        q.down = true;
      });
      return flying > 0 && ++s.t < 90;
    });
    this.bits = this.bits.filter((b) => {
      b.t++;
      b.x += b.vx;
      b.y += b.vy;
      if (b.k === 'spark') {
        b.vx *= 0.88;
        b.vy = b.vy * 0.88 + 0.3;
      } else if (b.k === 'splash') {
        b.vy += 0.5;
        if (b.y > 20) return false;
      } else if (b.k === 'petal') {
        b.x += Math.sin(b.t * 0.06 + b.a) * 1.6;
        if (b.y > 60) return false;
      }
      return b.t < b.life;
    });
    this.gore.update();
    this.lens = this.lens.filter((l) => ++l.t < 260);
  }

  drawBits(c: C2) {
    c.save();
    c.lineCap = 'round';
    for (const b of this.bits) {
      const k = b.t / b.life;
      if (b.k === 'spark') {
        c.globalCompositeOperation = 'lighter';
        c.strokeStyle = b.c;
        c.lineWidth = b.r * (1 - k);
        c.beginPath();
        c.moveTo(b.x, b.y);
        c.lineTo(b.x - b.vx * 2.4, b.y - b.vy * 2.4);
        c.stroke();
      } else if (b.k === 'ring') {
        c.globalCompositeOperation = 'lighter';
        // a shimmer that is gone before it could hide anything
        const r = b.r * (0.25 + 0.75 * Math.sqrt(k));
        c.strokeStyle = b.c;
        for (const [w, al] of [
          [15, 0.09],
          [7, 0.13],
          [2, 0.3],
        ]) {
          c.globalAlpha = al * (1 - k) ** 1.5;
          c.lineWidth = w * (1 - k * 0.5);
          c.beginPath();
          c.arc(b.x, b.y, r, 0, 7);
          c.stroke();
        }
        c.globalAlpha = 1;
      } else if (b.k === 'guard') {
        c.globalCompositeOperation = 'lighter';
        c.strokeStyle = b.c;
        for (const [w, al, r] of [
          [22, 0.35, 1],
          [8, 1, 1],
          [4, 0.6, 1.25],
        ]) {
          c.globalAlpha = al * (1 - k);
          c.lineWidth = w * (1 - k * 0.6);
          c.beginPath();
          c.arc(b.x - Math.cos(b.a) * b.r, b.y, b.r * r * (1 + k * 0.25), b.a - 0.85, b.a + 0.85);
          c.stroke();
        }
        c.globalAlpha = 1;
      } else if (b.k === 'splash') {
        c.globalCompositeOperation = 'source-over';
        c.strokeStyle = b.c;
        c.lineCap = 'round';
        c.globalAlpha = 1 - k * k;
        // a drop in flight is long and thin
        c.lineWidth = b.r;
        c.beginPath();
        c.moveTo(b.x, b.y);
        c.lineTo(b.x - b.vx * 1.4, b.y - b.vy * 1.4);
        c.stroke();
        c.globalAlpha = 1;
      } else if (b.k === 'petal') {
        c.globalCompositeOperation = 'source-over';
        c.save();
        c.translate(b.x, b.y);
        c.rotate(b.a + b.t * 0.05);
        c.scale(1, Math.sin(b.t * 0.09 + b.a));
        c.fillStyle = b.c;
        c.beginPath();
        c.moveTo(-b.r, 0);
        c.quadraticCurveTo(0, -b.r, b.r, 0);
        c.quadraticCurveTo(0, b.r, -b.r, 0);
        c.fill();
        c.restore();
      } else if (b.k === 'slash') {
        c.globalCompositeOperation = 'source-over';
        c.save();
        c.translate(b.x, b.y);
        c.rotate(b.a);
        const w = 13 * (1 - k) ** 1.5,
          L = b.r * (0.75 + 0.35 * k);
        for (const [col, m] of [
          [b.c, 1.9],
          ['#ffffff', 1],
        ] as const) {
          c.fillStyle = col;
          c.beginPath();
          c.moveTo(-L, 0);
          c.quadraticCurveTo(0, -w * m, L, 0);
          c.quadraticCurveTo(0, w * m, -L, 0);
          c.fill();
        }
        c.restore();
      }
    }
    c.restore();
  }

  /** Blood hitting the "camera". Drawn in screen space. */
  drawLens(c: C2) {
    for (const l of this.lens) {
      const pop = Math.min(1, l.t / 4),
        a = l.t > 170 ? 1 - (l.t - 170) / 90 : 1,
        len = l.drip * Math.min(1, l.t / 130);
      c.globalAlpha = a * 0.86;
      for (const [col, g] of [
        ['#3a0010', 4],
        ['#b80024', 0],
      ] as const) {
        c.fillStyle = col;
        c.beginPath();
        for (let i = 0; i < 48; i++) {
          const q = (i / 48) * Math.PI * 2,
            n =
              0.62 +
              0.16 * Math.sin(q * 3 + l.seed) +
              0.1 * Math.sin(q * 7 + l.seed * 3) +
              0.75 * hash(Math.floor(i / 2) + l.seed) ** 6 * (i % 2 ? 1 : 0.35),
            r = (l.r * n + g) * pop;
          c.lineTo(l.x + Math.cos(q) * r, l.y + Math.sin(q) * r);
        }
        for (let i = 0; i < 7; i++) {
          const q = hash(l.seed + i) * 7,
            D = l.r * (0.95 + hash(l.seed * 2 + i) * 1.1) * pop,
            r = l.r * 0.13 * hash(l.seed * 3 + i) + 1.5 + g * 0.6;
          c.moveTo(l.x + Math.cos(q) * D + r, l.y + Math.sin(q) * D);
          c.arc(l.x + Math.cos(q) * D, l.y + Math.sin(q) * D, r, 0, 7);
        }
        c.fill();
        c.beginPath();
        c.moveTo(l.x - l.r * 0.3 - g, l.y);
        c.quadraticCurveTo(l.x - 4 - g, l.y + len * 0.5, l.x - 5 - g, l.y + len);
        c.arc(l.x, l.y + len, 6 + g, Math.PI, 0, true);
        c.quadraticCurveTo(l.x + 4 + g, l.y + len * 0.5, l.x + l.r * 0.3 + g, l.y);
        c.fill();
      }
      c.fillStyle = '#ff6f86';
      c.beginPath();
      c.ellipse(l.x - l.r * 0.3, l.y - l.r * 0.3, l.r * 0.2 * pop, l.r * 0.1 * pop, -0.6, 0, 7);
      c.fill();
    }
    c.globalAlpha = 1;
  }
}

/** Where a rope of guts comes out of one half of a body: out of the cut that faces the other half. */
function end(p: Piece, other: Piece): Anchor {
  const { part } = p;
  if (!part?.mouths.length) return () => p;
  let on = 0,
    near = Infinity;
  part.mouths.forEach((_, i) => {
    part.mouth(i, MID, WAY);
    const d = Math.hypot(MID.x - other.x, MID.y + other.y);
    if (d < near) [on, near] = [i, d];
  });
  return () => {
    part.mouth(on, MID, WAY);
    return { x: MID.x - WAY.x * 6, y: -MID.y + WAY.y * 6, z: MID.z - WAY.z * 6 };
  };
}
const MID = new Vector3(),
  WAY = new Vector3(),
  between = (a: Pt, b: Pt, k: number) => ({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k });

/** The picture of a body with raw flesh along every cut. */
function carve(src: HTMLCanvasElement, polys: Pt[][]) {
  const img = document.createElement('canvas');
  img.width = src.width;
  img.height = src.height;
  const g = img.getContext('2d')!;
  g.drawImage(src, 0, 0);
  // only where there is any body
  g.globalCompositeOperation = 'source-atop';
  g.lineJoin = 'round';
  for (const [col, lw] of [
    ['#3a000c', 27],
    ['#6e0614', 20],
    ['#b02a35', 9],
    ['#d8b48c', 3.5],
  ] as const) {
    g.strokeStyle = col;
    g.lineWidth = lw;
    if (lw === 3.5) g.setLineDash([7, 5, 3, 40]);
    for (const p of polys) {
      g.beginPath();
      for (const q of p) g.lineTo(q.x, q.y);
      g.closePath();
      g.stroke();
    }
  }
  return img;
}

/** A test for whether a place is inside a shape. Quickest when asked row by row. */
export function inside(p: Pt[]) {
  let row = NaN,
    xs: number[] = [];
  return (x: number, y: number) => {
    if (y !== row) {
      row = y;
      xs = [];
      for (let i = 0; i < p.length; i++) {
        const a = p[i],
          b = p[(i + 1) % p.length];
        if (a.y > y !== b.y > y) xs.push(a.x + ((y - a.y) / (b.y - a.y)) * (b.x - a.x));
      }
    }
    let odd = false;
    for (const at of xs) if (at > x) odd = !odd;
    return odd;
  };
}

/** Roughen straight cuts so they read as torn meat. Shared edges get the same noise on both sides. */
function ragged(p: Pt[]): Pt[] {
  return p.flatMap((q, i) => {
    const n = p[(i + 1) % p.length],
      fwd = q.x < n.x || (q.x === n.x && q.y < n.y),
      [a, b] = fwd ? [q, n] : [n, q],
      L = Math.hypot(b.x - a.x, b.y - a.y),
      k = Math.floor(L / 24),
      o: Pt[] = [];
    for (let j = 1; j < k; j++) {
      const t = j / k,
        w = (hash(Math.round(a.x + b.y) + j * 1.7) - 0.5) * 9;
      o.push({
        x: a.x + (b.x - a.x) * t - ((b.y - a.y) / L) * w,
        y: a.y + (b.y - a.y) * t + ((b.x - a.x) / L) * w,
      });
    }
    return [q, ...(fwd ? o : o.reverse())];
  });
}

function split(p: Pt[], o: Pt, d: Pt): Pt[][] {
  const side = (q: Pt) => (q.x - o.x) * d.y - (q.y - o.y) * d.x,
    A: Pt[] = [],
    B: Pt[] = [];
  p.forEach((q, i) => {
    const n = p[(i + 1) % p.length],
      a = side(q),
      b = side(n);
    (a >= 0 ? A : B).push(q);
    if (a >= 0 !== b >= 0) {
      const t = a / (a - b),
        m = { x: q.x + (n.x - q.x) * t, y: q.y + (n.y - q.y) * t };
      A.push(m);
      B.push(m);
    }
  });
  return [A, B].filter((q) => q.length > 2);
}
