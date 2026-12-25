// What fighters send across the arena, as solid things in the scene. Where each is and what it hits is in ../sim.ts.
import { Color, Group } from 'three';
import type { FighterView } from '../fighterView.ts';
import type { CharId } from '../moves.ts';
import type { Proj } from '../sim.ts';
import type { Shared } from './materials.ts';
import { Soft, type Puff } from './soft.ts';
import { Waves, type Ground } from './waves.ts';

/** Which specials run along the floor. */
const WAVES: Partial<Record<CharId, Ground>> = { gozan: 'fire', stache: 'rock' };
/** Whether something is drawn here, and not on the sheet in front of the scene. */
export const solidShot = (q: Pick<Proj, 'ch' | 'mv'>) => q.mv === 'sp' && !!WAVES[q.ch];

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
  private tints = new Map<string, Color>();

  constructor(s: Shared) {
    this.soft = new Soft(s);
    this.waves = new Waves(s);
    this.root.add(this.waves.root, this.soft.mesh);
  }

  /** The colour of what burns: between a fighter's two. */
  private tint({ glow, glow2 }: { glow: string; glow2: string }) {
    let c = this.tints.get(glow);
    if (!c) this.tints.set(glow, (c = new Color(glow).lerp(new Color(glow2), 0.35).multiplyScalar(1.35)));
    return c;
  }

  /** Put everything where it is on frame `t`, and say what gives light. */
  update(proj: Proj[], views: Pick<FighterView, 'pal'>[], t: number): Lit | null {
    const puffs: Puff[] = [];
    let lit: Lit | null = null;
    for (const q of proj) {
      const kind = q.mv === 'sp' && WAVES[q.ch];
      if (!kind) continue;
      const tint = this.tint(views[q.owner].pal);
      this.waves.trail.run(q, q.x, { kind, dir: q.dir, born: t, big: q.amp ? 1.4 : 1, tint });
      if (kind === 'fire') lit = { x: q.x, y: -90, power: q.amp ? 0.4 : 0.28, tint };
    }
    this.waves.trail.stop(proj, t);
    this.waves.update(t, puffs);
    this.soft.set(puffs);
    return lit;
  }

  /** One of everything, so that the graphics card can get ready for it before the first fight. */
  sample() {
    const tint = this.tint({ glow: '#ff8a3a', glow2: '#ff2a2a' }),
      puffs: Puff[] = [];
    for (const kind of ['fire', 'rock'] as const)
      this.waves.trail.vents.push({ kind, x: 0, dir: 1, born: 0, big: 1, seed: 1, tint });
    this.waves.update(6, puffs);
    this.soft.set(puffs);
    this.waves.trail.vents = [];
  }
}
