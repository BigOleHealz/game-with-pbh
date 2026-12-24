// Turns sim state into a posed, inked, cel-shaded character with cloth and hair physics.
// What is particular to each fighter comes from their Look, in src/looks.
import { LOOKS } from './looks/index.ts';
import { CHARS, isSpecial, moveOf, type CharId } from './moves.ts';
import { HEAVE, mix, PINNED, TUCK, wrestle, type Pose } from './poses.ts';
import {
  clamp,
  hash,
  INK,
  inverse,
  limb,
  rad,
  type C2,
  type Chain,
  type Joints,
  type Look,
  type Palette,
  type Part,
  type Pt,
} from './rig.ts';
import { drawScars } from './scars.ts';
import { GRAB, HURL, LIFT, SMASH, type Fighter, type Sim } from './sim.ts';
import type { Act } from './ultimates/show.ts';
import { reel } from './cinema.ts';
import { Wounds, type Blow } from './wounds.ts';

export interface Hand extends Pt {
  /** Towards the viewer. Only 3D fighters have a use for it. */
  z: number;
  k: number;
}

export interface Warp {
  turn: number;
  wide: number;
  tall: number;
  head: number;
}
export const STRAIGHT: Readonly<Warp> = { turn: 0, wide: 1, tall: 1, head: 1 };

export class FighterView {
  ch: CharId;
  look: Look;
  pal: Palette;
  pose: Pose;
  j!: Joints;
  headRot = 0;
  face = 1;
  trail: { a: Pt; b: Pt; on: boolean }[] = [];
  back: Chain[];
  scarf: Chain[];
  tails: Chain[];
  time = Math.random() * 100;
  /** How wrecked they look, 0 to 1. It builds up over the whole match. */
  dmg = 0;
  wounds = new Wounds();
  private hp = 100;
  expr: 'cool' | 'hurt' | 'rage' | 'dead' = 'cool';
  aura = 0;
  bloody = 0;
  shadow = 0;
  /** Where the near and far hands hold someone, and how firmly, from 0 to 1. */
  hands: [Hand, Hand] = [
    { x: 0, y: 0, z: 0, k: 0 },
    { x: 0, y: 0, z: 0, k: 0 },
  ];
  /** Bent out of shape by a finisher: turned round like a top, in radians, stretched, and the size of the head. */
  warp: Warp = { ...STRAIGHT };
  /** How far the figure is knocked sideways right now. It rattles during a hit pause. */
  jolt = 0;

  constructor(ch: CharId, alt: boolean) {
    this.ch = ch;
    this.look = LOOKS[ch];
    this.pal = this.look.pal[alt ? 1 : 0];
    this.pose = [...this.look.poses.idle];
    ({ back: this.back, scarf: this.scarf, tails: this.tails } = this.look.chains());
  }

  /** The ultimate this fighter is in the middle of, on either end, and its current frame. */
  private act(f: Fighter, s: Sim): { act: Act; n: number; mine: boolean } | null {
    const r = reel(s);
    if (r) {
      const mine = f.id === r.who;
      // once it is over, only someone who stayed in the scene goes on with it
      if ((!mine && f.flat) || (s.phase === 'end' && f.st !== (mine ? 'finish' : 'held'))) return null;
      return { act: r.act, n: r.n, mine };
    }
    if (f.mv === 'super' && f.landed) {
      const m = moveOf(this.ch, 'super'),
        after = f.t - m.s - m.a;
      if (f.lock) return { act: this.look.ultra.scene, n: f.lock, mine: true };
      return after < m.r * 0.6
        ? { act: this.look.ultra.scene, n: CHARS[this.ch].ultra.end.at + after, mine: true }
        : null;
    }
    const foe = s.f[f.id ? 0 : 1];
    return foe.lock && f.st === 'held' ? { act: LOOKS[foe.ch].ultra.scene, n: foe.lock, mine: false } : null;
  }

  private target(f: Fighter, s: Sim): [Pose, number] {
    const P = this.look.poses,
      A = this.look.attacks,
      t = this.time;
    if (s.freeze > 0 && f.mv === 'super') return [this.look.ultra.omen.pose, 0.22];
    const ult = this.act(f, s),
      beat = (ult?.mine ? ult.act.poses : ult?.act.foe)?.find(([until]) => ult!.n < until);
    if (beat) return [beat[1], beat[2]];
    if (f.st === 'finish') return this.look.finisher(s.pt);
    if (f.st === 'attack' && f.mv) {
      const m = moveOf(this.ch, f.mv, f.amp),
        a = A[f.mv];
      if (f.t < m.s - 2) return [a.wind, 0.45];
      if (f.t < m.s + m.a) return [a.hit, 0.62];
      const caught = m.parry && f.landed;
      if (f.t < m.s + m.a + m.r * (caught ? 0.7 : 0.45))
        return m.parry && !f.landed ? [a.hit, 0.35] : [a.follow ?? a.hit, caught ? 0.8 : 0.35];
      return [f.y < 0 ? P.jump : P.idle, 0.2];
    }
    if (f.st === 'throw') {
      const beat = this.look.throws[f.toss].poses.find(([until]) => f.t < until);
      return beat ? [beat[1], beat[2]] : [P.idle, 0.2];
    }
    if (f.st === 'grab') return [wrestle(P.idle.slice(6, 10), P.idle[11]).reach, f.t < GRAB.to ? 0.4 : 0.15];
    if (f.st === 'part') return [P.hurt, 0.4];
    if (f.st === 'roll') return f.rot ? [TUCK, 0.5] : [P.crouch, 0.4];
    if (f.st === 'land') return [P.crouch, f.stun > 3 ? 0.4 : 0.25];
    if (f.flat && f.st === 'dead') return [HEAVE.flat, 1];
    if (f.st === 'splat') return [PINNED, 0.75];
    if (f.st === 'lift') return f.t < LIFT * 0.35 ? [HEAVE.grab, 0.4] : [HEAVE.carry, 0.22];
    if (f.st === 'hurl') return f.t < HURL.at - 1 ? [HEAVE.wind, 0.35] : [HEAVE.hurl, 0.5];
    if (f.st === 'smash') return f.t < SMASH.from ? [HEAVE.wind, 0.35] : [HEAVE.smash, 0.45];
    if (f.st === 'carry' && !f.vx) return [HEAVE.carry, 0.3];
    if (f.st === 'asleep') {
      const nod = Math.sin(t * 0.07);
      return [P.dizzy.map((v, i) => v + (i === 0 ? 10 + nod * 5 : i === 1 ? 14 + nod * 10 : 0)), 0.12];
    }
    const breathe = Math.sin(t * 0.08);
    if (f.st === 'walk' || f.st === 'carry') {
      const p = f.phase,
        q = [...(f.st === 'carry' ? HEAVE.carry : P.walk)];
      q[6] = 6 + 34 * Math.sin(p);
      q[7] = q[6] - 14 - 38 * Math.max(0, Math.cos(p));
      q[8] = 6 - 34 * Math.sin(p);
      q[9] = q[8] - 14 - 38 * Math.max(0, -Math.cos(p));
      return [q, 0.35];
    }
    const key = f.st in P ? f.st : 'idle',
      q = [...P[key]];
    if (f.st === 'idle') {
      q[0] += breathe * 2;
      q[2] += breathe * 4;
      q[3] += breathe * 5;
      q[5] += breathe * 5;
      q[6] += breathe * 2;
      q[7] -= breathe * 2;
      q[8] -= breathe * 2;
      q[9] -= breathe * 2;
      q[11] += breathe * 4;
    }
    if (f.st === 'dizzy') {
      const w = Math.sin(t * 0.05);
      q[0] += w * 14;
      q[1] += Math.cos(t * 0.05) * 12;
      q[2] += w * 14;
      q[4] += w * 10;
      q[6] += w * 6;
    }
    if (f.st === 'held') {
      const k = Math.sin(t * 1.1);
      q[0] += k * 10;
      q[1] -= k * 14;
      q[2] += k * 30;
      q[4] -= k * 30;
      if (f.rot) {
        q[6] += k * 25;
        q[8] -= k * 25;
      }
    }
    if (f.st === 'win') {
      q[0] += breathe * 3;
      q[1] += breathe * 3;
    }
    if (f.st === 'hurt' && f.low) {
      q[6] = 85;
      q[7] = -30;
      q[8] = 40;
      q[9] = -78;
    }
    if (f.st === 'block' && f.low) {
      q[0] += 22;
      q[6] = 85;
      q[7] = -30;
      q[8] = 40;
      q[9] = -78;
    }
    const rate =
      f.st === 'hurt'
        ? 0.5
        : f.st === 'launched'
          ? 0.3
          : f.st === 'dizzy'
            ? 0.1
            : f.st === 'down' || f.st === 'dead'
              ? 0.4
              : 0.24;
    return [q, rate];
  }

  update(f: Fighter, s: Sim) {
    this.time++;
    const [t, k] = this.target(f, s);
    // let go of upside down, they go on turning the shorter way. Swung face down, they landed facing away
    if (!f.rot) {
      if (f.st === 'launched' && f.t < 2 && this.face !== f.face) this.pose[10] *= -1;
      this.pose[10] -= 360 * Math.round((this.pose[10] - t[10]) / 360);
    }
    this.pose = mix(this.pose, t, k);
    if (f.rot) this.pose[10] = f.rot;
    this.face = f.face;
    // health handed back or cut between rounds, or taken when time runs out, is not an injury
    if (s.phase !== 'intro' && s.clock > 0) this.wounds.lost += clamp(this.hp - f.hp, 0, 100);
    this.hp = f.hp;
    this.dmg = this.wounds.level;
    this.bloody = Math.max(0, this.bloody - 0.0004);
    this.expr =
      f.st === 'dead'
        ? 'dead'
        : f.st === 'hurt' ||
            f.st === 'launched' ||
            f.st === 'splat' ||
            f.st === 'asleep' ||
            f.st === 'held' ||
            f.st === 'dizzy' ||
            f.st === 'down'
          ? 'hurt'
          : f.st === 'finish' ||
              f.st === 'win' ||
              f.st === 'hurl' ||
              f.st === 'smash' ||
              f.st === 'throw' ||
              f.mv === 'super'
            ? 'rage'
            : 'cool';
    this.aura +=
      ((f.mv === 'super' || f.st === 'finish'
        ? 1
        : f.amp
          ? 0.9
          : this.guarded(f)
            ? 0.6
            : f.meter >= 100
              ? 0.45
              : 0) -
        this.aura) *
      0.1;
    this.shadow = clamp(1 + f.y / 500);
    this.solve(f);
    const a = f.st === 'attack' && f.mv ? moveOf(this.ch, f.mv, f.amp) : null;
    const swing = this.look.finisherTrail;
    const on =
      (!!a && !this.look.attacks[f.mv!].still && (f.lock > 0 || (f.t > a.s * 0.55 && f.t < a.s + a.a + 5))) ||
      (f.st === 'finish' && !!swing && s.pt > swing[0] && s.pt < swing[1]);
    this.trail.push({ ...this.look.trail(this.j), on });
    if (this.trail.length > 9) this.trail.shift();
  }

  /** In the middle of an armored move, with a plate left to take a hit. */
  private guarded(f: Fighter) {
    return f.st === 'attack' && isSpecial(f.mv) && !!moveOf(this.ch, f.mv).armor && f.pips > 0;
  }

  /** Bend the arms to where a throw's or ultimate's hands should be, and bring the victim along if they fall short.
   *  Call once both fighters have been updated, and before their cloth. */
  hold(f: Fighter, foe: FighterView, s: Sim) {
    const ult = this.act(f, s),
      now = ult ? ult.n : f.t,
      grips = (f.st === 'throw' ? this.look.throws[f.toss].grips : ult?.mine && ult.act.grips) || [],
      { ua, fa } = this.look.dim,
      p = this.pose,
      cos = Math.cos(p[10] * rad),
      sin = Math.sin(p[10] * rad);
    let any = false;
    this.hands.forEach((h, n) => {
      const g = grips.find(
        ([from, until, , on]) => now >= from && now < until && (on === 'both' || on === (n ? 'far' : 'near')),
      );
      h.k = g ? h.k + (1 - h.k) * 0.4 : 0;
      if (!g) return;
      any = true;
      Object.assign(h, foe.handle(g[2], n));
      const from = n ? this.j.s2 : this.j.s1,
        dx = (h.x - from.x) * this.face,
        dy = h.y - from.y,
        far = Math.hypot(dx, dy) || 1,
        len = Math.max(Math.abs(ua - fa) + 4, Math.min(ua + fa - 2, far)),
        x = ((dx * cos + dy * sin) / far) * len,
        y = ((dy * cos - dx * sin) / far) * len,
        upper = Math.atan2(x, y) - Math.acos((ua * ua + len * len - fa * fa) / (2 * ua * len)),
        fore = Math.atan2(x - Math.sin(upper) * ua, y - Math.cos(upper) * ua);
      [upper, fore].forEach((a, i) => {
        const at = n * 2 + 2 + i,
          turn = a / rad - p[at];
        p[at] += (turn - 360 * Math.round(turn / 360)) * h.k;
      });
    });
    if (!any) return;
    this.solve(f);
    const on = this.hands.filter((h) => h.k),
      short = (of: 'x' | 'y') =>
        on.reduce((sum, h) => sum + (this.j[h === this.hands[0] ? 'h1' : 'h2'][of] - h[of]) * h.k, 0) /
        on.length,
      dx = short('x'),
      dy = short('y');
    for (const q of new Set(Object.values(foe.j) as Pt[])) {
      q.x += dx;
      q.y += dy;
    }
    for (const h of on) {
      h.x += dx;
      h.y += dy;
    }
  }

  /** Where on this fighter a hand takes hold. The near hand goes on the near side. */
  private handle(on: 'neck' | 'waist' | 'foot', n: number): Omit<Hand, 'k'> {
    const { hip, chest, head, f1 } = this.j,
      side = n ? -1 : 1,
      between = (a: Pt, b: Pt, k: number) => ({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k });
    if (on === 'foot') return { ...f1, z: side * 8 };
    if (on === 'waist') return { ...between(hip, chest, 0.3 + n * 0.15), z: side * 26 };
    return { ...between(chest, head, 0.25), z: side * 13 };
  }

  /** A blow leaves its mark where it landed. */
  wound(b: Blow) {
    this.wounds.strike(b, this.j);
  }

  private solve(f: Fighter) {
    const p = this.pose,
      { dim: D, shoulders, hips } = this.look,
      s = this.face;
    const d = (o: Pt, a: number, l: number): Pt => ({
      x: o.x + Math.sin(a * rad) * l,
      y: o.y + Math.cos(a * rad) * l,
    });
    const O = { x: 0, y: 0 },
      up = 180 - p[0];
    const chest = d(O, up, D.torso),
      ax = { x: Math.cos(p[0] * rad), y: Math.sin(p[0] * rad) };
    const off = (o: Pt, k: number, dn: number): Pt => ({
      x: o.x + ax.x * k - Math.sin(up * rad) * dn,
      y: o.y + ax.y * k - Math.cos(up * rad) * dn,
    });
    const s1 = off(chest, shoulders[0], shoulders[2]),
      s2 = off(chest, shoulders[1], shoulders[2]);
    const e1 = d(s1, p[2], D.ua),
      h1 = d(e1, p[3], D.fa),
      e2 = d(s2, p[4], D.ua),
      h2 = d(e2, p[5], D.fa);
    const l1 = { x: hips[0], y: 4 },
      l2 = { x: hips[1], y: 4 };
    const k1 = d(l1, p[6], D.thigh),
      f1 = d(k1, p[7], D.shin),
      k2 = d(l2, p[8], D.thigh),
      f2 = d(k2, p[9], D.shin);
    const head = d(chest, up - p[1] * 0.5, D.neck + 6);
    const j: Joints = {
      hip: O,
      chest,
      head,
      s1,
      e1,
      h1,
      s2,
      e2,
      h2,
      k1,
      f1,
      k2,
      f2,
      tip: d(h1, p[11], 132),
      grip: d(h1, p[11] + 180, 22),
    };
    const c = Math.cos(p[10] * rad),
      n = Math.sin(p[10] * rad);
    let low = -1e9;
    const rad2: Partial<Record<keyof Joints, number>> = {
      hip: 18,
      chest: 20,
      head: 26,
      f1: 13,
      f2: 13,
      k1: 12,
      k2: 12,
    };
    for (const key of Object.keys(j) as (keyof Joints)[]) {
      const q = j[key],
        x = q.x * c - q.y * n,
        y = q.x * n + q.y * c;
      j[key] = { x: f.x + x * s, y };
      const r = rad2[key];
      if (r) low = Math.max(low, y + r);
    }
    const seen = new Set<Pt>();
    for (const q of Object.values(j))
      if (!seen.has(q)) {
        seen.add(q);
        q.y += f.y + f.lift - low;
      }
    this.headRot = (p[0] * 0.45 + p[1] * 0.8 + p[10]) * rad;
    this.j = j;
  }

  /** Move hair and cloth, once the body is where it will be drawn. */
  cloth() {
    const { j, face: s } = this,
      t = this.time,
      wind = -s * 0.22 + Math.sin(t * 0.045) * 0.16 + Math.sin(t * 0.13) * 0.07;
    const r = this.headRot,
      H = (x: number, y: number): Pt => ({
        x: j.head.x + (x * Math.cos(r) - y * Math.sin(r)) * s,
        y: j.head.y + x * Math.sin(r) + y * Math.cos(r),
      });
    this.look.drape(this, H, wind);
  }

  /** Ink outlines, flat colour, a shadow edge, wounds, then a rim light. */
  paint(c: C2, parts: Part[], ink: number, rimC = this.pal.rim) {
    c.lineJoin = 'round';
    c.strokeStyle = INK;
    c.lineWidth = ink;
    for (const q of parts) c.stroke(q.p);
    for (const q of parts) {
      c.fillStyle = q.c;
      c.fill(q.p);
      c.save();
      c.clip(q.p);
      c.fillStyle = q.s;
      c.fill(inverse(q.p, this.face * 5, -7), 'evenodd');
      if (q.w) this.bleed(c, q.w);
      c.globalAlpha = 0.9;
      c.fillStyle = rimC;
      c.fill(inverse(q.p, -this.face * 0.5, 2.4), 'evenodd');
      c.globalAlpha = 1;
      q.post?.();
      c.restore();
    }
  }

  /** Blood soaks in as the fighter loses health. */
  private bleed(c: C2, w: { a: Pt; b: Pt; r: number; seed: number }) {
    const lvl = clamp(this.dmg * 0.7 + this.bloody * 0.5);
    for (let i = 0; i < 7; i++) {
      const h = hash(w.seed * 13 + i * 7.7);
      if (lvl < 0.12 + h * 0.8) continue;
      const t = hash(w.seed + i * 3.1),
        x = w.a.x + (w.b.x - w.a.x) * t + (hash(i + w.seed * 5) - 0.5) * w.r * 1.7,
        y = w.a.y + (w.b.y - w.a.y) * t + (hash(i * 2 + w.seed) - 0.5) * w.r * 1.5;
      const r = w.r * (0.18 + 0.34 * hash(i * 9 + w.seed));
      c.fillStyle = i % 3 ? '#c4001f' : '#7a0018';
      c.beginPath();
      c.ellipse(x, y, r * 1.3, r, h * 3, 0, 7);
      c.ellipse(x + r * 1.4, y - r * 0.6, r * 0.45, r * 0.35, 0, 0, 7);
      c.fill();
      c.fillRect(x - r * 0.3, y, r * 0.5, r * (1.5 + h * 3));
    }
    drawScars(c, this.wounds, w.seed, w.a, w.b, w.r, this.pal.skin);
  }

  /** Foot `len` long at ankle a, below knee k. Flattens out as it nears the ground. */
  boot(a: Pt, k: Pt, seed: number, len: number, col: string, shade: string): Part {
    const s = this.face,
      an = Math.atan2(a.x - k.x, a.y - k.y);
    const near = clamp(1 - (-a.y - 14) / 40) * (Math.abs(this.pose[10]) > 30 ? 0 : 1);
    let dx = Math.cos(an) * s,
      dy = -Math.sin(an) * s; // perpendicular to the shin, toes forward
    dx = dx * (1 - near) + near;
    dy *= 1 - near;
    const l = Math.hypot(dx, dy) || 1;
    dx /= l;
    dy /= l;
    const P = (f: number, u: number): [number, number] => [
      a.x + (dx * f + dy * u) * s,
      a.y + dy * f - Math.abs(dx) * u + (Math.abs(dx) < 0.3 ? 0 : 0),
    ];
    const p = new Path2D(),
      L = len;
    p.moveTo(...P(-13, 10));
    p.lineTo(...P(-14, -11));
    p.lineTo(...P(L, -11));
    p.quadraticCurveTo(...P(L + 3, -2), ...P(L - 14, 3));
    p.quadraticCurveTo(...P(14, 8), ...P(12, 14));
    p.closePath();
    return {
      p,
      c: col,
      s: shade,
      w: { a, b: { x: a.x + s * 30, y: a.y }, r: 12, seed },
    };
  }

  /** Head is drawn in its own space so it can be reused at any size for portraits. */
  drawHead(c: C2, x: number, y: number, scale: number, rot: number, face: number) {
    c.save();
    c.translate(x, y);
    c.scale(face * scale, scale);
    c.rotate(rot);
    const f = this.face;
    this.face = 1; // local space faces +x
    this.look.drawHead(this, c);
    this.face = f;
    c.restore();
  }

  drawTrail(c: C2) {
    const T = this.trail,
      P = this.pal;
    c.save();
    c.globalCompositeOperation = 'lighter';
    for (let i = 1; i < T.length; i++) {
      const a = T[i - 1],
        b = T[i];
      if (!a.on || !b.on || Math.hypot(a.b.x - b.b.x, a.b.y - b.b.y) > 320) continue;
      const k = i / T.length;
      for (const [col, m, al] of [
        [P.glow2, 0, 0.55],
        [P.glow, 0.35, 0.8],
        ['#ffffff', 0.75, 0.95],
      ] as const) {
        if (!this.look.sharp && m > 0.7) continue;
        const L = (t: { a: Pt; b: Pt }) =>
          [t.a.x + (t.b.x - t.a.x) * m, t.a.y + (t.b.y - t.a.y) * m] as const;
        c.globalAlpha = al * k * k;
        c.fillStyle = col;
        c.beginPath();
        c.moveTo(...L(a));
        c.lineTo(a.b.x, a.b.y);
        c.lineTo(b.b.x, b.b.y);
        c.lineTo(...L(b));
        c.fill();
      }
    }
    c.restore();
  }

  /** Everything, aura included. */
  draw(c: C2) {
    this.drawAura(c);
    this.drawBody(c);
  }
  drawAura(c: C2) {
    const { j, look, pal: P } = this;
    if (this.aura > 0.02) {
      c.save();
      c.globalCompositeOperation = 'lighter';
      const t = this.time;
      for (let i = 0; i < 16; i++) {
        const q = (t * 0.03 + i / 16) % 1,
          x = j.hip.x + Math.sin(i * 2.4) * look.auraWidth * (1 - q * 0.6),
          y = -10 - q * 360 + (j.hip.y + 160) * 0.8,
          h = 70 * (1 - q) + 14;
        c.globalAlpha = this.aura * (1 - q) * 0.55;
        c.fillStyle = i % 2 ? P.glow : P.glow2;
        c.beginPath();
        c.moveTo(x - 13 * (1 - q), y);
        c.quadraticCurveTo(x + Math.sin(t * 0.2 + i) * 14, y - h, x, y - h * 1.7);
        c.quadraticCurveTo(x + 8, y - h * 0.6, x + 13 * (1 - q), y);
        c.fill();
      }
      c.restore();
    }
  }
  drawBody(c: C2) {
    const { j, look, pal: P } = this;
    if (look.drawBody) return look.drawBody(this, c);
    look.drawBack(this, c);
    this.paint(
      c,
      this.tails.slice(0, 2).map((h, i) => ({
        p: h.path(),
        c: look.tailColor(P),
        s: look.tailColor(P),
        w: { a: h.p[0], b: h.p[5], r: 18, seed: 70 + i },
      })),
      8,
    );
    look.drawArm(this, c, j.s2, j.e2, j.h2, 10, true);
    look.drawLeg(this, c, { x: j.hip.x + this.face * 6, y: j.hip.y + 4 }, j.k2, j.f2, 20, true);
    look.drawLeg(this, c, { x: j.hip.x - this.face * 4, y: j.hip.y + 4 }, j.k1, j.f1, 30, false);
    this.paint(
      c,
      this.tails
        .slice(2)
        .map((h, i) => ({ p: h.path(), c: P.a, s: P.aS, w: { a: h.p[0], b: h.p[5], r: 18, seed: 80 + i } })),
      8,
    );
    this.paint(c, [{ p: limb(j.chest, j.head, ...look.neck), c: P.skinS, s: P.skinS }], 7);
    look.drawTorso(this, c);
    if (this.warp.head > 0.05)
      this.drawHead(c, j.head.x, j.head.y, look.headScale * this.warp.head, this.headRot, this.face);
    look.drawFront?.(this, c);
    look.drawArm(this, c, j.s1, j.e1, j.h1, 50, false);
    look.drawTop?.(this, c);
  }
}
