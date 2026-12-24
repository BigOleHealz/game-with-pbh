import { ComboPlayer } from './combos.ts';
import { CHARS, type Combo, type ComboLevel } from './moves.ts';
import type { Hazard, StageObject } from './arena.ts';
import { ESCAPE, GRAB, noInput, SLAM_RANGE, type Fighter, type Input, type Sim } from './sim.ts';

/** CPU player: picks a short plan based on range, reacts to attacks with some probability. */
export class AI {
  t = 0;
  plan: Input = noInput();
  /** The combo under way, if any. */
  combo = new ComboPlayer([]);
  /** How much the opponent has been blocking lately, from 0 to 1. */
  wall = 0;
  /** Has decided whether to escape the throw it is in. */
  tried = false;
  /** The hazard they are standing in, and whether they have noticed. */
  private fled: Hazard | null = null;
  private wary = false;
  id: 0 | 1;
  skill: number;
  constructor(id: 0 | 1, skill = 0.55) {
    this.id = id;
    this.skill = skill;
  }

  think(s: Sim): Input {
    const f = s.f[this.id],
      o = s.f[this.id ? 0 : 1];
    const d = Math.abs(o.x - f.x),
      fwd = o.x >= f.x ? 'r' : 'l',
      back = fwd === 'r' ? 'l' : 'r';
    if (s.phase !== 'fight' && s.phase !== 'dizzy') return noInput();
    // a block that works makes a throw more tempting, and one that ends makes it less so
    this.wall =
      o.st === 'block'
        ? Math.min(1, this.wall + 0.02)
        : this.wall * (o.st === 'attack' || o.reel ? 0.985 : 0.998);
    if (f.st === 'held') {
      const i = noInput();
      if (o.st === 'throw' && !this.tried && o.t >= 5 && o.t < ESCAPE) {
        this.tried = true;
        if (s.rnd() < this.skill * 0.6) i.press = 'th';
      }
      return i;
    }
    this.tried = false;
    if (!this.combo.done) {
      // keep going while it works: a hit still has them reeling, or this one is on its way
      if (o.reel || (f.st === 'attack' && !f.landed)) {
        const i = s.hitstop > 0 || s.freeze > 0 ? noInput() : this.combo.think(f);
        // weaker players drop theirs
        if (i.press && s.rnd() > 0.72 + this.skill * 0.3) this.combo = new ComboPlayer([]);
        return i;
      }
      this.combo = new ComboPlayer([]);
    }
    // out of the way of a hazard that is about to strike, if they notice it
    const trap = s.arena.hazards.find(
      (h) => h.st !== 'rest' && Math.abs(f.x - h.spec.x) < h.spec.half + CHARS[f.ch].half + 25,
    );
    if (trap && s.phase === 'fight' && !['attack', 'lift', 'hurl', 'smash', 'grab', 'throw'].includes(f.st)) {
      if (this.fled !== trap) this.wary = s.rnd() < 0.3 + this.skill * 0.7;
      this.fled = trap;
      if (this.wary) {
        const i = noInput(),
          side = f.x === trap.spec.x ? (this.id ? 1 : -1) : Math.sign(f.x - trap.spec.x);
        i[side > 0 ? 'r' : 'l'] = true;
        return i;
      }
    } else if (!trap) this.fled = null;
    if (f.st === 'attack' || f.st === 'grab' || f.st === 'throw') return noInput();
    if (f.st === 'lift' || f.st === 'hurl' || f.st === 'smash') return noInput();
    if (--this.t > 0) {
      const p = { ...this.plan };
      this.plan.press = null;
      return p;
    }
    const r = () => s.rnd();
    const i = noInput();
    this.t = (this.skill < 0.5 ? 15 : 7) + Math.floor(r() * 12); // weaker players hesitate
    if (s.phase === 'dizzy') {
      this.t = 6;
      if (s.pt < 70) return (this.plan = i);
      if (d > 190) i[fwd] = true;
      else i.press = 'hp';
      this.plan = { ...i, press: null };
      return i;
    }
    if (f.st === 'carry') {
      if (d < SLAM_RANGE - 20 || (d < 620 && r() < 0.45)) i.press = 'gr';
      else i[fwd] = true;
      this.plan = { ...i, press: null };
      return i;
    }
    if (o.st === 'splat' && d < 420 && r() < 0.35 + this.skill * 0.5) {
      // stuck to the wall: one free hit
      i[fwd] = true;
      if (d < 170) i.press = 'hp';
      this.t = 3;
      this.plan = { ...i, press: null };
      return i;
    }
    const rock = s.arena.objects.find((q) => q.hot === o.id);
    const crush =
      (rock && Math.abs(rock.x - f.x) < 330) || (o.st === 'smash' && d < 240) || (o.st === 'hurl' && d < 330);
    const m = o.mv ? CHARS[o.ch].moves[o.mv] : null;
    const danger =
      crush ||
      (o.st === 'attack' && m && o.t < m.s + m.a && d < 290) ||
      s.proj.some((p) => p.owner !== this.id && Math.abs(p.x - f.x) < 260);
    if (danger && r() < this.skill) {
      i[back] = true;
      i.d = m?.lvl !== 'over';
      this.t = 16;
    } else if (o.y < -90 && d < 170 && r() < this.skill) {
      i.d = true;
      i.press = 'hp';
    } else if (f.meter >= 100 && d < 330 && r() < 0.4) i.press = 'su';
    else if (d > 260 && s.reachable(f) && r() < 0.6) i.press = 'gr';
    else if (d > 260 && this.fetch(s, f, d) && r() < 0.35) {
      i[this.fetch(s, f, d)!.x > f.x ? 'r' : 'l'] = true;
      this.t += 12;
    } else if (d > 480) {
      if (r() < 0.3) i.press = 'sp';
      else {
        i[fwd] = true;
        this.t += 8;
      }
    } else if (d > 230) {
      const k = r();
      if (k < 0.5) i[fwd] = true;
      else if (k < 0.62) {
        i[fwd] = true;
        i.press = 'sp';
      } else if (k < 0.74) i.press = 'sp';
      else if (k < 0.86) {
        i.u = true;
        i[fwd] = true;
        this.t = 4;
      } else i[back] = true;
    } else if (f.st === 'jump') {
      if (f.vy > 0 && o.y - f.y < 200) {
        i.press = r() < 0.5 ? 'hp' : r() < 0.6 ? 'lk' : 'lp';
        this.combo = new ComboPlayer(this.pick(f, r));
      }
    } else if (o.y >= 0 && r() < 0.05 + this.wall * (0.3 + this.skill * 0.5)) {
      // walk up, wait for the block to end, then throw. Sometimes to the other side
      const near = d < CHARS[f.ch].half + CHARS[o.ch].half + GRAB.reach;
      if (near && !(o.st === 'block' && o.stun > GRAB.from)) {
        i.press = 'th';
        if (r() < 0.4) i[back] = true;
      } else {
        i[fwd] = true;
        this.t = 4;
      }
    } else {
      const k = r();
      if (k < 0.34) {
        i.press = 'lp';
        this.combo = new ComboPlayer(['lk', 'hp']);
        const c = this.pick(f, r);
        if (c[0] === 'lp') this.combo = new ComboPlayer(c.slice(1));
      } else if (k < 0.52) i.press = 'hp';
      else if (k < 0.64) i.press = 'lk';
      else if (k < 0.75) {
        i.d = true;
        i.press = 'lk';
      } else if (k < 0.83) {
        i.d = true;
        i.press = 'hp';
        this.combo = new ComboPlayer(CHARS[f.ch].combos.medium.slice(1));
      } else {
        i[back] = true;
      }
    }
    this.plan = { ...i, press: null };
    return i;
  }

  /** Better players go for harder combos. */
  private pick(f: Fighter, r: () => number): Combo {
    const k = r(),
      level: ComboLevel = k < this.skill * 0.35 ? 'hard' : k < this.skill ? 'medium' : 'easy';
    return CHARS[f.ch].combos[level];
  }

  /** Something to pick up that is closer than the opponent. */
  private fetch(s: Sim, f: Fighter, d: number): StageObject | undefined {
    return s.arena.objects.find(
      (q) => q.spec.lift && !q.gone && q.by === null && q.y === 0 && Math.abs(q.x - f.x) < Math.min(380, d),
    );
  }
}
