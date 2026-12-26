// Everything solid that comes out of a fighter: organs, bones, meat, severed body parts and intestines.
// This file only moves things. world/gore3d.ts draws them.
//
// Units are the world's: x across, y down with the floor at 0, as in the fight rules, and z toward the camera
// with the fight line at 0. Turns are as the 3D scene has them, with y up.
import { Quaternion, Vector3, type Object3D } from 'three';
import type { Pt } from './rig.ts';
import type { Part } from './world/ragdoll.ts';

const R = (a: number, b: number) => a + Math.random() * (b - a);

interface Kind {
  /** Half its thickness as it lies on the floor. Every piece is flattest along its own z axis. */
  r: number;
  /** Speed kept when it hits the floor. */
  bounce: number;
  /** How much it squashes and wobbles. Bone does not. */
  soft: number;
  /** How far it slides. */
  slide: number;
}
export const KINDS = {
  body: { r: 15, bounce: 0.3, soft: 0, slide: 0.62 },
  stone: { r: 8, bounce: 0.32, soft: 0, slide: 0.62 },
  heart: { r: 11, bounce: 0.42, soft: 1, slide: 0.72 },
  liver: { r: 8, bounce: 0.24, soft: 1.2, slide: 0.8 },
  lung: { r: 9, bounce: 0.3, soft: 1.2, slide: 0.7 },
  stomach: { r: 10, bounce: 0.34, soft: 1.3, slide: 0.76 },
  kidney: { r: 7, bounce: 0.46, soft: 0.8, slide: 0.76 },
  brain: { r: 12, bounce: 0.36, soft: 1, slide: 0.7 },
  eye: { r: 9, bounce: 0.66, soft: 0.5, slide: 0.9 },
  meat: { r: 9, bounce: 0.28, soft: 0.8, slide: 0.66 },
  strip: { r: 4, bounce: 0.14, soft: 1, slide: 0.6 },
  bone: { r: 6, bounce: 0.5, soft: 0, slide: 0.7 },
  ribs: { r: 13, bounce: 0.38, soft: 0, slide: 0.66 },
  spine: { r: 7, bounce: 0.36, soft: 0, slide: 0.64 },
  jaw: { r: 6, bounce: 0.44, soft: 0, slide: 0.7 },
  tooth: { r: 3, bounce: 0.6, soft: 0, slide: 0.8 },
} satisfies Record<string, Kind>;
export type PieceKind = keyof typeof KINDS;

/** Loose innards, roughly in the order they should fall out of a body. */
export const INNARDS = [
  'heart',
  'liver',
  'ribs',
  'stomach',
  'lung',
  'spine',
  'kidney',
  'meat',
  'lung',
  'bone',
  'kidney',
  'strip',
] as const satisfies readonly PieceKind[];

/** A place in the fight. Without a z, it is on the fight line. */
export interface Spot extends Pt {
  z?: number;
}
export interface Piece {
  kind: PieceKind;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  turn: Quaternion;
  /** The axis it tumbles around, as long as the angle it turns by each tick. */
  spin: Vector3;
  /** Ticks before it starts to move. */
  wait: number;
  rest: boolean;
  s: number;
  /** Ticks of bleeding left. */
  bleed: number;
  /** Squash, -0.5 to 0.5, and how fast it is changing. */
  sq: number;
  vs: number;
  /** Ticks left of sliding down a wall. */
  stuck: number;
  /** Ticks left of rolling over onto its flat side, once it is at rest. */
  settling: number;
  /** A severed body part: its own model in world units, with its middle at 0 and its front along z. It belongs to
   *  this piece, and is thrown away with it. */
  shape?: Object3D;
  /** Or part of a 3D fighter, which bends and falls by itself. The turn and spin above only start it off. */
  part?: Part;
  /** How hard blood comes out of where that was cut, and whether that waits until it moves. */
  gush?: number;
  dry?: boolean;
  /** Set once it has been thrown. */
  gone?: boolean;
  /** Something has hold of it and moves it, so gravity doesn't. */
  held?: boolean;
}
/** Whether it was part of the body itself, and not something from inside. */
export const severed = (p: Piece) => !!(p.shape || p.part);
/** What a rope hangs from. Null while that is out of sight. */
export type Anchor = () => Spot | null;
interface Node {
  x: number;
  y: number;
  z: number;
  ox: number;
  oy: number;
  oz: number;
}
/** A length of intestine. */
export interface Rope {
  p: Node[];
  a?: Anchor;
  b?: Anchor;
  /** The fighter it hangs out of. */
  who?: number;
  r: number;
  seed: number;
  /** Nothing moves any more, so it costs nothing. */
  still: number;
  hidden: boolean;
}

/** The most loose pieces and ropes at once. The oldest go to make room. */
export const MAX_PIECES = 132;
export const MAX_ROPES = 12;
/** The strip of floor that gore stays on, behind and in front of the fight line. */
export const DEPTH = { back: -105, front: 235 };
const SEG = 10;
/** The longest that a piece can be pulled, and the most that a node can move in a step. Or a body that is thrown about
 *  whips its guts right out of the picture. */
const TAUT = SEG * 1.5,
  FAST = 34;
/** Ticks without movement after which a rope is left alone. */
export const SLEEP = 24;

export interface GoreEvents {
  /** Blood lands on the floor, on its way in some direction. */
  stain(x: number, z: number, r: number, vx?: number, vz?: number): void;
  /** Blood flies. */
  drip(x: number, y: number, z: number, vx: number, vy: number, vz: number, r?: number): void;
  /** A piece hits the floor hard. */
  smack(p: Piece): void;
  /** A piece slaps into the wall on side 1 or -1. */
  slap(p: Piece, side: number): void;
}

const Q = new Quaternion(),
  V = new Vector3(),
  UP = new Vector3();

export class Gore {
  pieces: Piece[] = [];
  ropes: Rope[] = [];
  /** How far the walls are from the middle. */
  half = Infinity;
  private on: GoreEvents;
  constructor(on: GoreEvents) {
    this.on = on;
  }

  /** A new round clears away the bodies, and what hangs from anyone. The rest stays where it lies unless `wipe`. */
  clear(wipe: boolean) {
    this.ropes = wipe ? [] : this.ropes.filter((r) => !r.a && !r.b);
    this.pieces = wipe ? [] : this.pieces.filter((p) => !severed(p) && !p.wait);
  }

  add(kind: PieceKind, x: number, y: number, vx: number, vy: number, more: Partial<Piece> = {}): Piece {
    if (this.pieces.length >= MAX_PIECES) {
      // loose innards go first, then whatever is oldest
      const i = Math.max(
          0,
          this.pieces.findIndex((p) => p.rest && !severed(p)),
        ),
        [old] = this.pieces.splice(i, 1);
      if (old.rest) this.on.stain(old.x, old.z, KINDS[old.kind].r * 1.6);
    }
    const p: Piece = {
      kind,
      x,
      y,
      z: R(-14, 26),
      vx,
      vy,
      vz: R(-3.2, 5.6),
      turn: new Quaternion().random(),
      spin: new Vector3().randomDirection().multiplyScalar(R(0.05, 0.3)),
      wait: 0,
      rest: false,
      s: R(0.95, 1.4),
      bleed: 26,
      sq: 0,
      vs: 0,
      stuck: 0,
      settling: 0,
      ...more,
    };
    this.pieces.push(p);
    return p;
  }

  /** Throw `n` pieces out of a wound. `kinds` are used in turn. */
  spill(x: number, y: number, dir: number, n: number, pow: number, kinds: readonly PieceKind[] = INNARDS) {
    for (let i = 0; i < n; i++)
      this.add(
        kinds[i % kinds.length],
        x + R(-14, 14),
        y + R(-22, 22),
        (dir * R(1, 9) + R(-4, 4)) * pow,
        -R(5, 16) * pow,
      );
  }

  /** Throw a loose length of intestine, or hang one from something. */
  rope(x: number, y: number, n: number, vx: number, vy: number, more: Partial<Rope> = {}): Rope {
    if (this.ropes.length >= MAX_ROPES)
      this.ropes.splice(
        Math.max(
          0,
          this.ropes.findIndex((r) => !r.a && !r.b),
        ),
        1,
      );
    const vz = R(-2, 3.4),
      z = R(0, 24);
    const r: Rope = {
      p: Array.from({ length: n }, (_, i) => {
        // each part of the rope flies a little differently, so it uncoils
        const k = 0.35 + (i / n) * 0.9,
          px = x + Math.sin(i * 0.9) * 8,
          py = y + Math.cos(i * 0.7) * 8,
          pz = z + Math.sin(i * 0.55) * 8;
        return {
          x: px,
          y: py,
          z: pz,
          ox: px - (vx + R(-2, 2)) * k,
          oy: py - (vy + R(-2, 2)) * k,
          oz: pz - (vz + R(-1.6, 1.6)) * k,
        };
      }),
      r: R(6, 8),
      seed: R(0, 99),
      still: 0,
      hidden: false,
      ...more,
    };
    this.ropes.push(r);
    return r;
  }

  /** Guts hang out of a living fighter. Each further call pulls out more, up to a limit. */
  hang(who: number, a: Anchor) {
    const mine = this.ropes.filter((r) => r.who === who),
      at = a();
    if (!at) return;
    if (mine.length < 2) {
      const out = this.rope(at.x, at.y, 9 + mine.length * 4, 0, 1, { a, who });
      for (const q of out.p) q.z = q.oz = (at.z ?? 0) + R(0, 8);
      return;
    }
    for (const r of mine)
      for (let i = 0; i < 4 && r.p.length < 26; i++) {
        const q = r.p[r.p.length - 1];
        r.p.push({ x: q.x + R(-3, 3), y: q.y + 3, z: q.z + R(-2, 3), ox: q.x, oy: q.y, oz: q.z });
      }
  }
  /** The body they hung from is gone, so they fall. */
  drop(who: number) {
    for (const r of this.ropes)
      if (r.who === who) {
        r.a = r.who = undefined;
        r.still = 0;
        r.hidden = false;
      }
  }

  /** Something heavy lands at x: everything lying near it jumps. */
  jolt(x: number, reach: number, pow: number) {
    for (const p of this.pieces) {
      const d = p.x - x;
      if (!p.rest || severed(p) || Math.abs(d) > reach) continue;
      const k = pow * (1 - Math.abs(d) / reach);
      if (k < 1) continue;
      p.rest = false;
      p.vy = -k * R(0.6, 1.1);
      p.vx = Math.sign(d) * k * R(0.1, 0.5);
      p.vz = k * R(-0.2, 0.2);
      p.spin.randomDirection().multiplyScalar(R(0, 0.15));
    }
    for (const r of this.ropes)
      for (const q of r.p) {
        const k = 1 - Math.abs(q.x - x) / reach;
        if (k <= 0) continue;
        q.oy = q.y + pow * k * R(0.3, 0.7);
        r.still = 0;
      }
  }

  update() {
    for (const p of this.pieces) this.move(p);
    for (const r of this.ropes) this.swing(r);
  }

  private move(p: Piece) {
    const K = KINDS[p.kind];
    if (p.held) return;
    if (p.part) return this.flop(p, p.part);
    if (p.wait > 0) {
      p.wait--;
      if (p.shape && p.wait < 14) {
        p.x += Math.sign(p.vx) * 0.9;
        p.y += 0.3;
      }
      if (p.wait === 0 && p.shape) this.on.smack(p);
      return;
    }
    if (K.soft) {
      p.vs = (p.vs - p.sq * 0.34) * 0.84;
      p.sq = Math.max(-0.5, Math.min(0.5, p.sq + p.vs));
    }
    if (p.rest) {
      if (p.settling > 0) {
        p.settling--;
        this.flatten(p, 0.22);
      }
      if (p.bleed > 0 && --p.bleed % 9 === 0)
        this.on.stain(p.x + R(-1, 1) * K.r * 2, p.z + R(-1, 1) * K.r * 1.5, R(4, 9));
      return;
    }
    p.vy += 0.6;
    if (p.stuck > 0) {
      // it slides down the wall, and leaves a trail
      p.stuck--;
      p.vy = Math.min(p.vy, 1.6);
      p.vx = p.vz = 0;
      if (p.stuck % 7 === 0) this.on.slap(p, Math.sign(p.x));
    }
    p.x += p.vx;
    p.y += p.vy;
    p.z += p.vz;
    const a = p.spin.length();
    if (a > 0.0005 && !p.stuck) p.turn.premultiply(Q.setFromAxisAngle(V.copy(p.spin).divideScalar(a), a));
    if ((p.z < DEPTH.back && p.vz < 0) || (p.z > DEPTH.front && p.vz > 0)) p.vz *= -0.25;
    const face = this.half - 20 - K.r * p.s;
    if (Math.abs(p.x) > face && !p.stuck && p.x * p.vx > 0 && p.y > -430) {
      this.on.slap(p, Math.sign(p.x));
      p.x = Math.sign(p.x) * face;
      p.vs += 0.2 * K.soft;
      if (K.soft && Math.abs(p.vx) > 3) p.stuck = Math.round(R(25, 70));
      p.vx *= -0.3;
      p.vz *= 0.5;
    }
    if (p.bleed > 0) {
      p.bleed--;
      if (Math.random() < 0.28)
        this.on.drip(p.x, p.y, p.z, p.vx * 0.3 + R(-2, 2), p.vy * 0.3 - R(0, 3), p.vz * 0.3 + R(-1.5, 1.5));
    }
    const low = -K.r * (p.shape ? 1 : p.s);
    if (p.y <= low) return;
    p.y = low;
    p.stuck = 0;
    const hard = Math.abs(p.vy);
    if (hard > 5 && p.kind !== 'stone') this.on.smack(p);
    p.vs += Math.min(hard, 16) * 0.022 * K.soft;
    p.vy *= -K.bounce;
    p.vx *= K.slide;
    p.vz *= K.slide;
    p.spin.multiplyScalar(0.5);
    this.flatten(p, 0.3);
    if (Math.abs(p.vy) < 1.6) {
      if (Math.hypot(p.vx, p.vz) > 1.2 && K.soft) {
        // wet things slide on, and leave a smear
        p.vy = 0;
        if (Math.random() < 0.5) this.on.stain(p.x, p.z, R(3, 7), p.vx * 3, p.vz * 3);
      } else {
        p.rest = true;
        p.settling = 26;
      }
    }
  }
  /** Move part of a 3D body. */
  private flop(p: Piece, part: Part) {
    const { limp } = part;
    if (p.wait > 0) {
      p.wait--;
      if (p.wait < 14) limp.shift(Math.sign(p.vx) * 0.9);
      if (p.wait === 0) this.on.smack(p);
      if (!p.dry) this.gush(p, part);
      if (p.wait > 0) {
        limp.middle(V);
        p.x = V.x;
        p.y = -V.y;
        return;
      }
    }
    if (!p.gone) {
      p.gone = true;
      limp.fling(V.set(p.vx, -p.vy, p.vz), p.spin);
    }
    if (!limp.rest) {
      limp.step({ half: this.half - 20, back: DEPTH.back, front: DEPTH.front });
      limp.speed(V);
      p.vx = V.x;
      p.vy = -V.y;
      p.vz = V.z;
      limp.middle(V);
      p.x = V.x;
      p.y = -V.y;
      p.z = V.z;
      if (limp.hit.force > 5) this.on.smack(p);
      if (limp.wall) this.on.slap(p, limp.wall);
    }
    p.rest = limp.rest;
    this.gush(p, part);
  }
  /** Blood comes out of every cut, in beats that get weaker, and runs out under it once that lies on the floor. */
  private gush(p: Piece, part: Part) {
    if (p.bleed <= 0) return;
    p.bleed--;
    const pow = Math.min(1, p.bleed / 60) * (0.55 + 0.45 * Math.sin(p.bleed * 0.42));
    part.mouths.forEach((_, i) => {
      const r = part.mouth(i, V, UP);
      if (V.y < 14) {
        if (Math.random() < 0.13) this.on.stain(V.x + R(-r, r), V.z + R(-r, r), R(5, 13));
        return;
      }
      for (let n = (p.gush ?? 1) * pow * Math.min(1.4, r / 14); n > Math.random(); n--) {
        const v = R(2, 5 + 2.4 * Math.min(4, p.gush ?? 1)) * (0.4 + pow);
        this.on.drip(
          V.x + R(-r, r) * 0.5,
          -V.y,
          V.z + R(-r, r) * 0.5,
          UP.x * v + p.vx * 0.6 + R(-1.2, 1.2),
          -UP.y * v + p.vy * 0.6 + R(-1.2, 1.2),
          UP.z * v + p.vz * 0.6 + R(-1.2, 1.2),
          R(1.1, 3.4),
        );
      }
    });
  }
  /** Turn it part of the way onto its flat side. Balls lie any way, and severed parts face up. */
  private flatten(p: Piece, k: number) {
    if (p.kind === 'eye' || p.kind === 'stone') return;
    V.set(0, 0, 1).applyQuaternion(p.turn);
    UP.set(0, p.shape || V.y >= 0 ? 1 : -1, 0);
    // straight up on its edge, it has to fall one way
    if (Math.abs(V.y) < 0.02) V.y += 0.04 * UP.y;
    Q.setFromUnitVectors(V.normalize(), UP);
    p.turn.premultiply(new Quaternion().slerp(Q, k)).normalize();
  }

  private swing(r: Rope) {
    if (r.still > SLEEP) return;
    const { p } = r,
      n = p.length,
      floor = -r.r,
      side = this.half - 24;
    let a = r.a?.() ?? null,
      b = r.b?.() ?? null;
    r.hidden = !!r.a && !a;
    if (r.hidden) return;
    if (a && Math.hypot(a.x - p[0].x, a.y - p[0].y) > 130) {
      // the fighter teleported: bring the guts along instead of whipping them across the arena
      const dx = a.x - p[0].x,
        dy = a.y - p[0].y;
      for (const q of p) {
        q.x += dx;
        q.ox += dx;
        q.y += dy;
        q.oy += dy;
      }
    }
    if (a && b && Math.hypot(a.x - b.x, a.y - b.y) > n * SEG * 1.55) {
      // stretched too far: it snaps
      const m = p[n >> 1];
      this.on.drip(m.x, m.y, m.z, 0, -4, 0);
      r.b = undefined;
      b = null;
    }
    let moved = 0;
    for (const q of p) {
      const down = q.y >= floor - 0.5,
        drag = down ? 0.6 : 0.97,
        vx = (q.x - q.ox) * drag,
        vy = (q.y - q.oy) * 0.97,
        vz = (q.z - q.oz) * drag,
        slow = Math.min(1, FAST / (Math.hypot(vx, vy, vz) || 1));
      q.ox = q.x;
      q.oy = q.y;
      q.oz = q.z;
      q.x += vx * slow;
      q.y += vy * slow + 0.6;
      q.z += vz * slow;
    }
    const tie = (q: Node, to: Spot) => {
      q.x = to.x;
      q.y = to.y;
      if (to.z !== undefined) q.z = to.z;
    };
    for (let k = 0; k < 4; k++) {
      if (a) tie(p[0], a);
      if (b) tie(p[n - 1], b);
      for (let i = 1; i < n; i++) {
        const u = p[i - 1],
          v = p[i],
          dx = v.x - u.x,
          dy = v.y - u.y,
          dz = v.z - u.z,
          d = Math.hypot(dx, dy, dz) || 1;
        // pulls together, but may bunch up, so it lands in a heap of coils
        const e = d > SEG ? ((d - SEG) / d) * 0.42 : d < SEG * 0.55 ? ((d - SEG * 0.55) / d) * 0.3 : 0;
        u.x += dx * e;
        u.y += dy * e;
        u.z += dz * e;
        v.x -= dx * e;
        v.y -= dy * e;
        v.z -= dz * e;
      }
    }
    if (a || b) {
      // from the end that is held on: whatever is still too far away comes along at once, without getting faster by it
      const from = a ? 0 : n - 1,
        way = a ? 1 : -1;
      for (let i = 1; i < n; i++) {
        const u = p[from + way * (i - 1)],
          v = p[from + way * i],
          d = Math.hypot(v.x - u.x, v.y - u.y, v.z - u.z);
        if (d <= TAUT) continue;
        const e = 1 - TAUT / d;
        for (const k of ['x', 'y', 'z'] as const) {
          const by = (v[k] - u[k]) * e;
          v[k] -= by;
          v[`o${k}`] -= by;
        }
      }
    }
    // what hangs out of someone lies against the front of them
    const back = r.who !== undefined && a?.z ? a.z - 5 : DEPTH.back;
    for (const q of p) {
      if (q.y > floor) q.y = floor;
      q.z = Math.max(back, Math.min(DEPTH.front, q.z));
      if (Math.abs(q.x) > side) q.x = Math.sign(q.x) * side;
      moved = Math.max(moved, Math.abs(q.x - q.ox) + Math.abs(q.y - q.oy) + Math.abs(q.z - q.oz));
    }
    r.still = !a && !b && moved < 0.5 ? r.still + 1 : 0;
  }
}
