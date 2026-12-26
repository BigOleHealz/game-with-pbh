// What fighters send across the arena, as solid things in the scene. Where each is and what it hits is in ../sim.ts.
import { Color, Group } from 'three';
import type { FighterView } from '../fighterView.ts';
import { moveOf, type CharId, type MoveId } from '../moves.ts';
import { Moons } from './moon.ts';
import { Slumber } from './slumber.ts';
import type { Proj } from '../sim.ts';
import type { Shared } from './materials.ts';
import { BIG, Flying } from './flying.ts';
import { Soft, type Puff } from './soft.ts';
import type { ThrownId } from './thrown.ts';
import { Traps, type TrapId } from './traps.ts';
import { Waves, type Ground } from './waves.ts';

/** Which specials run along the floor. */
const WAVES: Partial<Record<CharId, Ground>> = { gozan: 'fire' };
/** Which are thrown. */
const THROWS: Partial<Record<CharId, Partial<Record<MoveId, ThrownId>>>> = {
  dusty: { sp: 'horseshoe' },
  ace: { sp: 'baseball', bsp: 'baseball' },
  snooze: { sp: 'slipper' },
  folly: { sp: 'card' },
  nibbles: { sp: 'hairball' },
};
/** Which are set on the floor, to wait there. */
const TRAPS: Partial<Record<CharId, TrapId>> = { dusty: 'jaws', folly: 'box' };
const trapOf = (q: Pick<Proj, 'ch' | 'mv'>) => (q.mv === 'dsp' ? TRAPS[q.ch] : undefined);
/** Neither thrown nor set: a cut that leaves the sword, and a yawn. */
const OTHERS: Partial<Record<CharId, Partial<Record<MoveId, 'moon' | 'cloud'>>>> = {
  vesna: { sp: 'moon' },
  snooze: { bsp: 'cloud' },
};
export const shotOf = (q: Pick<Proj, 'ch' | 'mv'>) => OTHERS[q.ch]?.[q.mv];
/** What runs along the floor by itself. ../render.ts brings it as props. */
export const running = (q: Pick<Proj, 'ch' | 'mv'>) => q.ch === 'swine' && q.mv === 'sp';
/** Whether it is a solid thing in the scene. All of them have to be. */
export const solidShot = (q: Pick<Proj, 'ch' | 'mv'>) =>
  (q.mv === 'sp' && !!WAVES[q.ch]) || !!THROWS[q.ch]?.[q.mv] || !!trapOf(q) || !!shotOf(q) || running(q);

/** What a shot lights up around it. y is down, as in the fight rules. */
export interface Lit {
  x: number;
  y: number;
  power: number;
  tint: Color;
}

export class Shots {
  readonly root = new Group();
  private soft: Soft;
  private waves: Waves;
  private flying: Flying;
  private traps: Traps;
  private moons: Moons;
  private slumber = new Slumber();
  private tints = new Map<string, Color>();

  constructor(s: Shared) {
    this.soft = new Soft(s);
    this.waves = new Waves(s);
    this.flying = new Flying(s);
    this.traps = new Traps(s);
    this.moons = new Moons(s);
    this.root.add(this.waves.root, this.flying.root, this.traps.root, this.moons.root, this.soft.mesh);
  }

  /** The colour of what burns: between a fighter's two. */
  private tint({ glow, glow2 }: { glow: string; glow2: string }) {
    let c = this.tints.get(glow);
    if (!c) this.tints.set(glow, (c = new Color(glow).lerp(new Color(glow2), 0.35).multiplyScalar(1.35)));
    return c;
  }

  /** Put everything where it is on frame `t`, and say what gives light. The arena ends `half` from its middle. */
  update(proj: Proj[], views: Pick<FighterView, 'pal' | 'ankles'>[], t: number, half: number): Lit | null {
    const puffs: Puff[] = [],
      flying: Parameters<Flying['update']>[0] = [],
      set: Parameters<Traps['update']>[0] = [],
      moons: Parameters<Moons['update']>[0] = [],
      clouds: typeof moons = [];
    let lit: Lit | null = null;
    for (const q of proj) {
      const kind = q.mv === 'sp' && WAVES[q.ch],
        id = THROWS[q.ch]?.[q.mv],
        tint = this.tint(views[q.owner].pal);
      if (id) flying.push({ q, id, tint, big: q.amp ? BIG : 1 });
      const other = shotOf(q);
      if (other) (other === 'moon' ? moons : clouds).push({ q, tint, big: q.amp ? BIG : 1 });
      if (other === 'moon') lit = { x: q.x, y: q.y, power: q.amp ? 0.34 : 0.22, tint };
      const trap = trapOf(q);
      if (trap) {
        set.push({
          q,
          kind: trap,
          tint,
          big: q.amp ? BIG : 1,
          arm: moveOf(q.ch, q.mv, q.amp).proj!.arm!,
          ankles: views[q.owner ? 0 : 1].ankles,
        });
      }
      if (!kind) continue;
      this.waves.trail.run(q, q.x, { kind, dir: q.dir, born: t, big: q.amp ? 1.4 : 1, tint });
      if (kind === 'fire') lit = { x: q.x, y: -90, power: q.amp ? 0.4 : 0.28, tint };
    }
    this.flying.update(flying, t, half, puffs);
    this.traps.update(set, t);
    this.moons.update(moons, t, puffs);
    this.slumber.update(clouds, t, puffs);
    this.waves.trail.stop(proj, t);
    this.waves.update(t, puffs);
    this.soft.set(puffs);
    return lit;
  }

  /** The floor breaks open on both sides of `x`, as something very heavy comes down there. */
  crater(x: number, t: number, big: number, pal: { glow: string; glow2: string }) {
    const tint = this.tint(pal);
    for (const dir of [1, -1] as const)
      for (const [i, off] of [50, 105, 160].entries())
        this.waves.trail.vents.push({
          kind: 'rock',
          x: x + dir * off * big,
          dir,
          born: t + i * 2,
          big: big * (1.25 - i * 0.25),
          seed: 11 + i * 3 + dir,
          tint,
        });
  }

  /** A new round. */
  clear() {
    this.flying.clear();
    this.traps.clear();
    this.moons.clear();
    this.slumber.clear();
  }

  /** One of everything, so that the graphics card can get ready for it before the first fight. */
  sample() {
    const tint = this.tint({ glow: '#ff8a3a', glow2: '#ff2a2a' }),
      puffs: Puff[] = [];
    for (const kind of ['fire', 'rock'] as const)
      this.waves.trail.vents.push({ kind, x: 0, dir: 1, born: 0, big: 1, seed: 1, tint });
    this.flying.sample(tint);
    this.traps.sample();
    this.moons.sample(tint);
    this.waves.update(6, puffs);
    this.soft.set(puffs);
    this.waves.trail.vents = [];
  }
}
