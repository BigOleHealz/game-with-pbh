import { ComboPlayer } from './combos.ts';
import { CHARS, lands, moveOf, SPECIALS, type Combo, type ComboLevel, type SpecialId } from './moves.ts';
import { Arena, type Hazard, type StageObject } from './arena.ts';
import { AMP, ESCAPE, GRAB, noInput, SLAM_RANGE, type Fighter, type Input, type Sim } from './sim.ts';

/** How far off something that has to be jumped is when the CPU leaves the ground. */
const LEAP = 95;

/** CPU player: picks a short plan based on range, reacts to attacks with some probability. */
export class AI {
  t = 0;
  plan: Input = noInput();
  /** The combo under way, if any. */
  combo = new ComboPlayer([]);
  /** How much the opponent has been blocking lately, from 0 to 1. */
  wall = 0;
  /** Frames left of having made up its mind to throw. */
  private stalk = 0;
  /** Has decided whether to escape the throw it is in. */
  tried = false;
  /** How it means to get up, and whether it has thought about breaking out of this combo. */
  private rise: 'l' | 'r' | 'stay' | null = null;
  private stuck = false;
  /** Frames left of pressing back badly, so that a block isn't a parry. */
  private fumble = 0;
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
    if (f.st === 'down') {
      // mostly on the spot, and out of a corner if they are in one
      if (!this.rise) {
        const cornered = Math.abs(f.x) > s.arena.def.half - 260 && Math.sign(f.x) !== Math.sign(o.x - f.x),
          k = s.rnd();
        this.rise = k < (cornered ? 0.45 : 0.2) ? fwd : k < 0.42 && !cornered ? back : 'stay';
      }
      const i = noInput();
      if (this.rise !== 'stay') i[this.rise] = true;
      return i;
    }
    this.rise = null;
    if (!f.reel) this.stuck = false;
    else if (!this.stuck && s.breakable(f)) {
      // half an ultimate is a lot to pay, unless they are losing
      this.stuck = true;
      const i = noInput();
      if (s.rnd() < this.skill * (f.meter >= 100 ? 0.15 : f.hp < 45 ? 0.6 : 0.25)) i.press = 'th';
      return i;
    }
    this.stalk = o.reel || f.reel ? 0 : Math.max(0, this.stalk - 1);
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
    const trap = s.arena.hazards.find((h) => {
      const run = Arena.speed(h),
        near = h.spec.half + CHARS[f.ch].half + 25,
        ahead = (f.x - h.x) * Math.sign(run);
      return h.st !== 'rest' && (run ? ahead > -near && ahead < near + LEAP : Math.abs(f.x - h.x) < near);
    });
    if (trap && s.phase === 'fight' && !['attack', 'lift', 'hurl', 'smash', 'grab', 'throw'].includes(f.st)) {
      if (this.fled !== trap) this.wary = s.rnd() < 0.3 + this.skill * 0.7;
      this.fled = trap;
      if (this.wary) {
        const i = noInput(),
          side = f.x === trap.x ? (this.id ? 1 : -1) : Math.sign(f.x - trap.x);
        if (Arena.speed(trap)) i.u = true;
        else i[side > 0 ? 'r' : 'l'] = true;
        return i;
      }
    } else if (!trap) this.fled = null;
    if (f.st === 'attack' || f.st === 'grab' || f.st === 'throw') return noInput();
    if (f.st === 'lift' || f.st === 'hurl' || f.st === 'smash') return noInput();
    if (--this.t > 0) {
      const p = { ...this.plan };
      this.plan.press = null;
      if (this.fumble > 0 && --this.fumble === 1) p[back] = false;
      return p;
    }
    const r = () => s.rnd();
    this.fumble = 0;
    const i = noInput();
    this.t = (this.skill < 0.5 ? 15 : 7) + Math.floor(r() * 12); // weaker players hesitate
    if (s.phase === 'dizzy') {
      this.t = 6;
      if (s.pt < 70) return (this.plan = i);
      if (d > 190) i[fwd] = true;
      else {
        // any of the finishers there are
        const n = Math.floor(r() * (s.arena.def.finisher ? 4 : 3));
        i.press = (['hp', 'lk', 'lk', 'th'] as const)[n];
        i.d = n === 2;
      }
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
    const m = o.mv ? moveOf(o.ch, o.mv, o.amp) : null;
    const danger =
      crush ||
      (o.st === 'attack' && m && o.t < m.s + m.a && d < 290) ||
      s.proj.some((p) => p.owner !== this.id && p.vx && Math.abs(p.x - f.x) < 260);
    const snare = s.proj.some(
      (p) => p.owner !== this.id && !p.vx && (p.x - f.x) * (o.x - f.x) > 0 && Math.abs(p.x - f.x) < 170,
    );
    if (danger && r() < this.skill) {
      const out = r() < 0.22 && !crush && this.escape(f, o, d);
      if (out) this.aim(i, out, fwd, back);
      else if (m?.lvl === 'crush' && f.st !== 'jump') {
        i.u = true;
        i[back] = true;
      } else {
        i[back] = true;
        i.d = m?.lvl !== 'over';
        this.t = 16;
        // perfect timing is for good players, and even they don't always have it
        if (r() > this.skill * 0.2) this.fumble = 2;
      }
    } else if (snare && f.st !== 'jump' && r() < this.skill) {
      i.u = true;
      i[fwd] = true;
      this.t = 4;
    } else if (o.y < -90 && d < 170 && r() < this.skill) {
      i.d = true;
      i.press = 'hp';
    } else if (f.meter >= 100 && d < 330 && r() < 0.4) i.press = 'su';
    else if (d > 260 && s.reachable(f) && r() < 0.6) i.press = 'gr';
    else if (d > 260 && this.fetch(s, f, d) && r() < 0.35) {
      i[this.fetch(s, f, d)!.x > f.x ? 'r' : 'l'] = true;
      this.t += 12;
    } else if (d > 480) {
      if (r() < 0.3) this.special(s, f, o, d, i, fwd, back);
      else {
        i[fwd] = true;
        this.t += 8;
      }
    } else if (d > 230) {
      const k = r();
      if (k < 0.5 + this.wall * 0.2)
        i[fwd] = true; // someone who only blocks has to be thrown
      else if (k < 0.74) this.special(s, f, o, d, i, fwd, back);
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
    } else if (o.y >= 0 && (this.stalk || r() < 0.05 + this.wall * (0.3 + this.skill * 0.5))) {
      // walk up, wait for the block to end, then throw. Sometimes to the other side
      const near = d < CHARS[f.ch].half + CHARS[o.ch].half + GRAB.reach;
      if (near && !(o.st === 'block' && o.stun > GRAB.from)) {
        i.press = 'th';
        if (r() < 0.4) i[back] = true;
        this.stalk = 0;
      } else {
        this.stalk ||= 50;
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
      } else if (k < 0.9) this.special(s, f, o, d, i, fwd, back);
      else {
        i[back] = true;
      }
    }
    this.plan = { ...i, press: null };
    return i;
  }

  /** Hold the direction for a special, and press it. */
  private aim(i: Input, mv: SpecialId, fwd: 'l' | 'r', back: 'l' | 'r', ex = false) {
    if (mv === 'fsp') i[fwd] = true;
    if (mv === 'bsp') i[back] = true;
    if (mv === 'dsp') i.d = true;
    i.press = ex ? 'ex' : 'sp';
  }
  /** A special that suits the distance and the moment, sometimes powered up. */
  private special(s: Sim, f: Fighter, o: Fighter, d: number, i: Input, fwd: 'l' | 'r', back: 'l' | 'r') {
    const odds = SPECIALS.map((mv) => this.suits(s, f, o, d, mv));
    let k = s.rnd() * odds.reduce((a, b) => a + b, 0);
    const mv = SPECIALS.find((_, n) => (k -= odds[n]) < 0);
    if (!mv) i[fwd] = true;
    else this.aim(i, mv, fwd, back, f.meter >= AMP && s.rnd() < 0.3);
  }
  /** How good an idea a special is from here. 0 is a waste of time. */
  private suits(s: Sim, f: Fighter, o: Fighter, d: number, mv: SpecialId): number {
    const m = moveOf(f.ch, mv),
      { trait } = CHARS[f.ch],
      shot = m.proj;
    if (m.parry) return 0; // only as an answer
    if (m.rest) return d > 420 && !o.hidden ? 0.8 : 0;
    if (shot) {
      if (!shot.speed) return d > 240 && !s.proj.some((p) => p.owner === f.id && !p.vx) ? 1 : 0;
      if (shot.g) return Math.abs(d - lands(shot) + 60) < 150 ? 1.2 : 0;
      if (shot.life) return d > 110 && d < 90 + shot.speed * shot.life ? 1 : 0;
      return d > 230 && (trait.kind !== 'ammo' || f.pips) ? 1.4 : 0;
    }
    const reach = m.box[0] + m.box[2] + (m.adv ?? 0) * m.a + CHARS[o.ch].half;
    if (m.blink) return d > 200 ? 0.8 : 0.2;
    if (d > reach) return 0;
    if (m.lvl === 'crush') return 0.35 + this.wall * 3;
    if (trait.spend === mv) return f.pips;
    if (m.pull) return d > 210 ? 1.4 : 0;
    return 1;
  }
  /** A special that gets out of trouble: one that catches a strike, or that nothing can touch. */
  private escape(f: Fighter, o: Fighter, d: number): SpecialId | undefined {
    return SPECIALS.find((mv) => {
      const m = moveOf(f.ch, mv);
      return (m.parry && o.st === 'attack' && d < 260) || (m.ghost && m.ghost[0] < 3 && d < 170);
    });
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
