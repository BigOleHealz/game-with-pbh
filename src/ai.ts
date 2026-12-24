import { CHARS } from './moves.ts';
import type { StageObject } from './arena.ts';
import { noInput, SLAM_RANGE, type Btn, type Fighter, type Input, type Sim } from './sim.ts';

/** CPU player: picks a short plan based on range, reacts to attacks with some probability. */
export class AI {
  t = 0;
  plan: Input = noInput();
  chain: Btn[] = [];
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
    if (f.st === 'attack') {
      const i = noInput();
      if (f.landed && this.chain.length && s.hitstop === 0 && s.freeze === 0) {
        i.press = this.chain.shift()!;
        if (i.press === 'sp') i[fwd] = true;
      }
      return i;
    }
    if (f.st === 'lift' || f.st === 'hurl' || f.st === 'smash') return noInput();
    if (--this.t > 0) {
      const p = { ...this.plan };
      this.plan.press = null;
      return p;
    }
    const r = () => s.rnd();
    const i = noInput();
    this.t = (this.skill < 0.5 ? 15 : 7) + Math.floor(r() * 12); // weaker players hesitate
    this.chain = [];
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
      if (o.y - f.y < 200) i.press = 'hp';
    } else {
      const k = r();
      if (k < 0.34) {
        i.press = 'lp';
        this.chain = r() < this.skill ? ['lk', 'sp'] : ['hp'];
      } else if (k < 0.52) i.press = 'hp';
      else if (k < 0.64) i.press = 'lk';
      else if (k < 0.75) {
        i.d = true;
        i.press = 'lk';
      } else if (k < 0.83) {
        i.d = true;
        i.press = 'hp';
      } else {
        i[back] = true;
      }
    }
    this.plan = { ...i, press: null };
    return i;
  }

  /** Something to pick up that is closer than the opponent. */
  private fetch(s: Sim, f: Fighter, d: number): StageObject | undefined {
    return s.arena.objects.find(
      (q) => q.spec.lift && !q.gone && q.by === null && q.y === 0 && Math.abs(q.x - f.x) < Math.min(380, d),
    );
  }
}
