// Things that turn up uninvited in the middle of a fight: a crow that wants an eye, a heart that has had enough.
// They only happen around the fighters. Nothing here changes the fight, so nobody ever loses to a duck. No drawing
// either: they say which props are where, and world/critters.ts has their shapes.
//
// What comes, and when, is dealt from the fight's own seed, so the same fight has the same surprises.
import { dice } from './foley.ts';
import type { Gore, Piece, PieceKind } from './gore.ts';
import type { Ev, Sim } from './sim.ts';
import type { Placed } from './world/props.ts';

/** What surprises can do to the world, besides being in it. y is down, z towards the viewer. */
export interface AnticWorld {
  gore: Gore;
  blood(x: number, y: number, z: number, dir: number, n: number, pow: number): void;
  /** A mark on the floor. */
  stain(x: number, z: number, r: number): void;
  sound(s: AnticSound): void;
}
export type AnticSound =
  | 'caw'
  | 'flap'
  | 'step'
  | 'wet'
  | 'pop'
  | 'burst'
  | 'punch'
  | 'chatter'
  | 'bite'
  | 'bones'
  | 'squeak'
  | 'quack';

/** Where the blow landed that set it off, and where the fighters are. */
interface Spot {
  x: number;
  y: number;
  /** The way the blow was going. */
  dir: number;
}
interface Cue extends Spot, AnticWorld {
  sim: Sim;
  /** A number from a to b. */
  r(a: number, b: number): number;
  /** Keeps x between the walls, with this much to spare. */
  inside(x: number, room?: number): number;
  /** The nearest place where nothing that stands around would hide something this wide. */
  clear(x: number, room: number): number;
  /** Knock a piece out of whoever was hit, so that it comes down at about x. */
  toss(kind: PieceKind, x: number, s: number): Piece;
  /** Take hold of a loose piece. It is let go when the surprise is over, however it ends. */
  hold(p: Piece): Piece;
}
type Antic = Generator<Placed[], void, void>;

/** Behind the fighters and whatever stands around, and where loose gore ends up. Nothing here comes any closer,
 *  so that it is never in front of the fight. */
const BACK = -150,
  NEAR = -92;
const TAU = Math.PI * 2,
  clamp = (n: number, a = 0, b = 1) => Math.max(a, Math.min(b, n)),
  /** Slow, fast, slow. */
  soft = (k: number) => clamp(k) ** 2 * (3 - 2 * clamp(k)),
  mix = (a: number, b: number, k: number) => a + (b - a) * k,
  /** Turned a little towards the viewer. */
  facing = (dir: number, out = 0.4) => (dir > 0 ? -out : Math.PI + out);

type Pose = { x: number; y: number; z: number; ry: number; rz?: number };
/** A place on something that is turned, from its own x (forward), y (up) and z. */
function on({ x, y, z, ry, rz = 0 }: Pose, a: number, b: number, c = 0) {
  const X = a * Math.cos(rz) - b * Math.sin(rz),
    Y = a * Math.sin(rz) + b * Math.cos(rz);
  return {
    x: x + X * Math.cos(ry) + c * Math.sin(ry),
    y: y - Y,
    z: z - X * Math.sin(ry) + c * Math.cos(ry),
  };
}
/** A bone from one place to another, both at the same depth. */
const bone = (a: [number, number], b: [number, number], z: number, thick = 0.8): Placed => ({
  id: 'bone',
  x: (a[0] + b[0]) / 2,
  y: (a[1] + b[1]) / 2,
  z,
  s: [thick, Math.hypot(b[0] - a[0], b[1] - a[1]) / 62, thick],
  rz: Math.atan2(b[0] - a[0], b[1] - a[1]),
});
/** Something comes up through the blood, or goes back down. */
function ripple(q: Cue, x: number, z: number, n = 14) {
  for (const s of [1, -1]) q.blood(x, -4, z, s, n, 0.4);
  q.stain(x, z, 26);
  q.sound('wet');
}
/** Wait for a piece to come to rest, but not forever. */
function* settle(p: Piece): Antic {
  for (let n = 0; n < 90 && !p.rest; n++) yield [];
}

/** An eye comes loose, and a crow has been waiting for exactly that. */
function* crow(q: Cue): Antic {
  const eye = q.toss('eye', q.clear(q.x + q.dir * 130, 110), 2.3),
    from = -q.dir,
    way = -from,
    p: Pose = { x: 0, y: 0, z: NEAR - 4, ry: facing(way), rz: 0 },
    draw = (flap: number, s = 1.25): Placed[] => {
      const world = Math.sign(Math.cos(p.ry));
      return [
        { id: 'crow', ...p, s },
        ...[1, -1].map((side): Placed => {
          const at = on(p, 2 * s, 11 * s, side * 13 * s);
          return {
            id: 'wing',
            ...at,
            ry: p.ry + (side > 0 ? 0 : Math.PI),
            rx: -flap * side * world,
            s: [side * s, s, s],
          };
        }),
      ];
    },
    /** Its feet are this far below its middle. */
    FEET = 55;
  yield* settle(eye);
  q.sound('caw');
  for (let n = 0, x0 = eye.x + from * 760; n < 58; n++) {
    const k = soft(n / 58),
      to = eye.x - way * 74;
    Object.assign(p, {
      x: mix(x0, to, k),
      y: mix(-640, -FEET, 1 - (1 - n / 58) ** 2),
      rz: mix(-0.5, 0.35, k),
    });
    if (n % 9 === 0) q.sound('flap');
    yield draw(Math.sin(n * 0.7) * 0.9 + 0.2);
  }
  p.y = -FEET;
  p.rz = 0;
  // one look, one more look, and then
  for (let n = 0; n < 62; n++) {
    const peck = Math.max(0, Math.sin(clamp((n - 30) / 32) * TAU));
    p.rz = -peck * 0.75;
    p.ry = facing(way, n < 14 ? 0.4 : n < 28 ? 1.15 : 0.15);
    if (n === 36 || n === 54) {
      q.sound('bite');
      q.blood(eye.x, -14, NEAR, way, 7, 0.4);
    }
    yield draw(-1.25);
  }
  q.hold(eye);
  q.sound('caw');
  for (let n = 0; n < 78; n++) {
    const k = n / 78;
    Object.assign(p, {
      x: p.x + way * mix(3, 15, k),
      y: -FEET - 760 * k ** 1.5,
      rz: 0.35 + Math.sin(n * 0.5) * 0.05,
      ry: facing(way, 0.3),
    });
    // it looks back at whoever it belonged to
    Object.assign(eye, on(p, 92, 14));
    eye.turn.setFromAxisAngle({ x: 0, y: 1, z: 0 }, Math.sin(n * 0.2) * 0.8);
    if (n % 6 === 0) {
      q.sound('flap');
      q.blood(eye.x, eye.y, NEAR, way, 2, 0.15);
    }
    yield draw(Math.sin(n * 0.85) * 1.1 + 0.15);
  }
  q.gore.pieces = q.gore.pieces.filter((o) => o !== eye);
}

/** Somebody's arm, from some earlier fight, that never heard the bell. */
function* arm(q: Cue): Antic {
  const near = () => {
    const [a, b] = q.sim.f;
    return Math.abs(a.x - x) < Math.abs(b.x - x) ? a : b;
  };
  let x = q.clear(q.inside(q.x + q.r(150, 260) * (q.r(0, 1) < 0.5 ? -1 : 1), 120), 70),
    dir = 1;
  const z = NEAR - 6,
    show = (id: 'fist' | 'finger', y: number, lean: number, ry = facing(dir, 0.25), s = 1.15): Placed[] => [
      { id, x, y, z, ry, rz: -lean, s },
    ];
  ripple(q, x, z, 22);
  for (let n = 0; n < 34; n++) {
    dir = near().x > x ? 1 : -1;
    yield show('fist', mix(215, 0, soft(n / 34)), Math.sin(n * 0.6) * 0.16);
  }
  // it hops after the nearest pair of shins, and lets them have it
  for (let n = 0, hits = 0, swing = -1; n < 260 && hits < 5; n++) {
    const foe = near(),
      far = Math.abs(foe.x - x);
    dir = foe.x > x ? 1 : -1;
    if (swing < 0 && far < 135) swing = 0;
    if (swing >= 0) {
      swing++;
      const back = soft(swing / 11),
        out = soft((swing - 11) / 5),
        home = soft((swing - 18) / 9);
      if (swing === 15) {
        hits++;
        q.sound('punch');
        q.blood(x + dir * 105, -70, z, dir, 6, 0.45);
      }
      yield show('fist', 0, (-0.55 * back + 1.6 * out) * (1 - home));
      if (swing > 27) swing = -1;
      continue;
    }
    const hop = (n % 16) / 16;
    if (n % 16 === 0) q.sound('step');
    if (n % 16 < 11) x = q.inside(x + dir * 7.5, 60);
    yield show('fist', -Math.sin(Math.min(1, hop / 0.7) * Math.PI) * 38, 0.22);
  }
  // nobody noticed. It backs off to where everyone can see it, and has a last word
  for (let n = 0, x0 = x, to = q.clear(q.inside(x - dir * 120, 90), 70); n < 30; n++) {
    x = mix(x0, to, n / 29);
    yield show('fist', -Math.abs(Math.sin((n / 30) * TAU)) * 34, -0.15);
  }
  for (let n = 0; n < 74; n++) {
    const up = soft((n - 14) / 8);
    if (n === 18) q.sound('pop');
    yield show(
      n < 16 ? 'fist' : 'finger',
      -Math.sin(up * Math.PI) * 26,
      0,
      mix(facing(dir, 0.25), Math.PI / 2, soft(n / 14)),
      1.15 + up * 0.4,
    );
  }
  ripple(q, x, z);
  for (let n = 0; n < 40; n++) yield show('finger', 290 * soft(n / 40), 0, Math.PI / 2, 1.55);
}

/** A heart gives up on its owner, and makes a run for it. */
function* heart(q: Cue): Antic {
  let { x } = q,
    y = q.y,
    vy = -13,
    spin = 0;
  // the long way round, so that everybody gets a good look
  const way = q.x > 0 ? -1 : 1,
    S = 1.55,
    LEGS = 42 * S,
    z = BACK,
    /** `step` is how far through a stride it is, and `out` how much of its legs has come out. */
    draw = (step: number, out: number, lean = 0, beat = 0, ry = facing(way)): Placed[] => {
      const p: Pose = { x, y: y - LEGS * out - 24 * S * (1 - out), z, ry, rz: lean + spin },
        b = S * (1 + beat * 0.16);
      return [
        { id: 'heart', ...p, s: [b, S * (1 - beat * 0.07), b] },
        ...(out > 0
          ? [1, -1].map((s): Placed => ({
              id: 'leg',
              ...on(p, 0, -6 * S, s * 8 * S),
              ry,
              rz: Math.sin(step + (s > 0 ? 0 : Math.PI)) * 1.05,
              s: [S, S * out * (1 - 0.25 * Math.max(0, Math.cos(step + (s > 0 ? 0 : Math.PI)))), S],
            }))
          : []),
      ];
    },
    thump = (n: number) => Math.max(0, Math.sin(n * 0.42)) ** 4;
  const land = q.clear(q.inside(x + q.dir * 150, 140), 80),
    speed = Math.abs(land - x) / 45;
  q.blood(x, y, z, q.dir, 16, 0.7);
  q.sound('pop');
  for (let bounced = 0; bounced < 2;) {
    vy += 0.62;
    x += clamp(land - x, -speed, speed);
    y += vy;
    spin -= q.dir * 0.2;
    if (y > 0) {
      y = 0;
      vy *= -0.4;
      bounced++;
      q.sound('wet');
      q.stain(x, z, 20);
    }
    yield draw(0, 0);
  }
  y = spin = 0;
  // legs. It checks both ways first
  for (let n = 0; n < 64; n++) {
    const out = soft((n - 8) / 12);
    if (n === 12) q.sound('pop');
    yield draw(0, out, 0, thump(n), n < 26 ? facing(way, 1.2) : n < 44 ? facing(-way, 0.6) : facing(way));
  }
  // and it is off, on its toes, leaving red footprints
  const wall = q.sim.arena.def.half - 46;
  for (let n = 0; x * way < wall && n < 420; n++) {
    x += way * Math.min(9.5, 2 + n * 0.25);
    y = -Math.abs(Math.sin(n * 0.42)) * 12;
    if (n % 8 === 0) {
      q.sound('step');
      q.stain(x, z + (n % 16 ? 8 : -8), 7);
    }
    yield draw(n * 0.42, 1, -0.28, thump(n * 1.6));
  }
  // it never looked where it was going
  y -= LEGS;
  q.sound('burst');
  for (const s of [1, -1]) q.blood(x, y, z, s, 34, 0.9);
  q.gore.spill(x, y, -way, 5, 0.6, ['meat', 'strip', 'heart']);
}

/** Wind-up teeth on a night out: they eat what lies about until it is too much. */
function* teeth(q: Cue): Antic {
  const way = q.x > 0 ? -1 : 1,
    start = q.clear(q.x - way * 60, 80),
    kinds: PieceKind[] = ['meat', 'kidney', 'liver', 'meat'],
    food = kinds.map((k, i) => q.toss(k, start + way * (70 + i * 80), 1.4));
  let x = start,
    size = 1.3,
    dir: number = way;
  const z = NEAR,
    draw = (y: number, open: number, tilt = 0): Placed[] => {
      // the bigger it gets, the further back it stands, so that its feet stay out of the fight
      const p: Pose = { x, y: y - 20 * size, z: z - (size - 1.3) * 22, ry: facing(dir, 0.55), rz: tilt };
      return [
        { id: 'gums', ...on(p, 0, 0), ry: p.ry, rz: tilt - open * 0.25, s: size },
        // the same again, upside down
        { id: 'gums', ...on(p, 0, 23 * size), ry: p.ry, rz: tilt + open * 0.75, s: [size, -size, size] },
        ...[1, -1].map((s): Placed => ({
          id: 'leg',
          ...on(p, 22 * size, 14 * size, s * 13 * size),
          ry: p.ry,
          s: [size * 0.8, size * 0.72, size * 0.8],
        })),
      ];
    };
  yield* settle(food[3]);
  ripple(q, x, z);
  for (let n = 0; n < 20; n++) yield draw(90 * (1 - soft(n / 20)), Math.abs(Math.sin(n * 0.9)));
  for (const bit of food) {
    if (!q.gore.pieces.includes(bit)) continue;
    for (let n = 0; n < 130 && Math.abs(bit.x - x) > 34 * size; n++) {
      dir = bit.x > x ? 1 : -1;
      x += dir * 4.6;
      if (n % 8 === 0) q.sound('chatter');
      yield draw(
        -Math.abs(Math.sin(n * 0.4)) * 13,
        Math.abs(Math.sin(n * 0.8)) * 0.7,
        Math.sin(n * 0.4) * 0.12,
      );
    }
    q.sound('bite');
    q.blood(bit.x, -18, z, dir, 12, 0.5);
    q.gore.pieces = q.gore.pieces.filter((o) => o !== bit);
    const was = size;
    for (let n = 0; n < 26; n++) {
      size = mix(was, was * 1.2, soft(n / 20));
      if (n % 9 === 8) q.sound('chatter');
      yield draw(0, Math.abs(Math.sin(n * 0.75)) * 0.6, -0.1);
    }
  }
  // one bite too many
  const full = size;
  for (let n = 0; n < 60; n++) {
    size = full * (1 + (n / 60) ** 2 * 0.5 + Math.sin(n * 1.7) * 0.05 * (n / 60));
    x += Math.sin(n * 2.3) * 2.4 * (n / 60);
    yield draw(0, 0, Math.sin(n * 1.3) * 0.06);
  }
  q.sound('burst');
  for (const s of [1, -1]) {
    q.blood(x, -50, z, s, 46, 1);
    q.gore.spill(x, -50, s, 5, 0.9, ['tooth', 'meat', 'tooth', 'strip', 'tooth']);
  }
}

/** Someone has to clean this up. It is not going to be him. */
function* janitor(q: Cue): Antic {
  const mid = (q.sim.f[0].x + q.sim.f[1].x) / 2,
    dir = q.r(0, 1) < 0.5 ? 1 : -1,
    z = BACK,
    S = 1.12;
  let x = q.inside(mid - dir * 190, 170),
    head = 0;
  const HIP = 100 * S,
    /** `mop` is how far in front of him it is, and `lean` how far he bends. */
    draw = (sink: number, step: number, mop: number, lean: number, slip = 0): Placed[] => {
      const p: Pose = {
          x: x - dir * slip * 40,
          y: sink - HIP * (1 - slip * 0.25),
          z,
          ry: facing(dir, 0.12),
          rz: -lean + slip * 1.35,
        },
        hip = on(p, 0, 0),
        neck = on(p, 4, 122 * S),
        grip = [
          [x + dir * (22 + mop * 0.55), sink - 178 * S + slip * 40],
          [x + dir * (34 + mop * 0.7), sink - 128 * S + slip * 40],
        ] as [number, number][],
        out: Placed[] = [
          { id: 'cage', ...p, s: S },
          { id: 'skull', ...neck, ry: p.ry + head, rz: p.rz, s: 1.12 },
          { id: 'cap', ...on({ ...p, ...neck, ry: p.ry + head }, 1, 10), ry: p.ry + head, rz: p.rz, s: 1.12 },
          {
            id: 'mop',
            x: x + dir * (52 + mop),
            y: sink,
            z: z + 8,
            rz: dir * (0.2 + mop * 0.004) + slip * dir * 0.9,
            s: 1.05,
          },
        ];
      for (const s of [1, -1]) {
        const swing = Math.sin(step + (s > 0 ? 0 : Math.PI)) * 34,
          foot: [number, number] = [
            hip.x + dir * (swing + slip * 95),
            sink -
              Math.max(0, Math.cos(step + (s > 0 ? 0 : Math.PI))) * (step ? 12 : 0) -
              slip * (s > 0 ? 95 : 60),
          ],
          knee: [number, number] = [(hip.x + foot[0]) / 2 + dir * 13, (hip.y + foot[1]) / 2],
          side = z + s * 11,
          shoulder = on(p, 2, 90 * S, s * 20),
          hand = grip[s > 0 ? 0 : 1],
          elbow: [number, number] = [(shoulder.x + hand[0]) / 2 - dir * 10, (shoulder.y + hand[1]) / 2 + 26];
        out.push(
          bone([hip.x, hip.y], knee, side),
          bone(knee, foot, side),
          bone([shoulder.x, shoulder.y], elbow, side, 0.65),
          bone(elbow, hand, side, 0.65),
        );
      }
      return out;
    };
  ripple(q, x, z, 26);
  for (let n = 0; n < 46; n++) yield draw(330 * (1 - soft(n / 46)), 0, 0, 0);
  for (let n = 0; n < 66; n++) {
    x += dir * 2.3;
    if (n % 15 === 0) q.sound('step');
    yield draw(0, n * 0.21 + 0.01, 0, 0.08);
  }
  // he gives it his best. It only moves the blood about
  for (let n = 0; n < 120; n++) {
    const push = Math.sin(n * 0.16);
    if (n % 20 === 0) q.sound('wet');
    if (n % 10 === 0) q.stain(x + dir * (70 + push * 38), z + 12, 15);
    yield draw(0, 0, 14 + push * 38, 0.2 + push * 0.13);
  }
  // he looks at the rest of it, then at you
  for (let n = 0; n < 56; n++) {
    head = dir * mix(0, n < 28 ? 0.9 : -1.25, soft((n % 28) / 8));
    yield draw(0, 0, 0, 0);
  }
  head = 0;
  // and steps in it
  for (let n = 0; n < 20; n++) {
    if (n === 2) q.sound('squeak');
    yield draw(-Math.sin((n / 20) * Math.PI) * 34, 0, 0, 0, soft(n / 18));
  }
  q.sound('bones');
  const bones: PieceKind[] = ['bone', 'ribs', 'bone', 'spine', 'jaw', 'bone', 'bone'];
  bones.forEach((k, i) =>
    q.gore.add(k, x + q.r(-70, 60), -40, q.r(-6, 6), -q.r(5, 12), {
      z: z + 45,
      vz: q.r(0, 2),
      bleed: 0,
      s: 1.2 + (i % 2) * 0.3,
    }),
  );
  // his head goes on without him, hat and all
  let hx = x - dir * 60,
    hy = -70,
    vy = -9;
  for (let n = 0; n < 130; n++) {
    vy += 0.6;
    hy += vy;
    if (hy > -26) {
      if (vy > 3) q.sound('step');
      hy = -26;
      vy *= -0.45;
    }
    hx = q.inside(hx + dir * 4.4 * (1 - n / 150), 50);
    const roll = Math.min(n, 96) * -0.13 * dir,
      down = 120 * soft((n - 104) / 26),
      flat = soft((n - 4) / 12);
    yield [
      { id: 'skull', x: hx, y: hy + down, z: z + 14, ry: facing(dir), rz: roll * dir, s: 1.12 },
      { id: 'cap', x: x - dir * 30, y: -3 + down, z: z + 30, ry: 0.5, s: 1.12 },
      { id: 'mop', x: x + dir * 60, y: -12 + down, z: z + 8, rz: -dir * (0.5 + flat * 1.05), s: 1.05 },
    ];
  }
}

/** Two rats, one dinner. */
function* rats(q: Cue): Antic {
  const c = q.inside(q.x, 330),
    z = BACK + 18,
    S = 1.75,
    at = [c - 60, c + 60],
    /** Which way each looks: at the other. */
    way = [1, -1],
    draw = (sink: number, n: number, tilt = 0): Placed[] =>
      at.map((x, i) => ({
        id: 'rat',
        x,
        y: sink - Math.abs(Math.sin(n * 0.8 + i)) * 4,
        z,
        ry: facing(way[i], 0.3),
        rz: tilt + Math.sin(n * 0.8 + i * 2) * 0.06,
        s: S,
      })),
    mouth = (i: number) => ({ x: at[i] + way[i] * 84, y: -30, z: z + 16 });
  for (const x of at) ripple(q, x, z);
  for (let n = 0; n < 24; n++) yield draw(70 * (1 - soft(n / 24)), n);
  q.sound('squeak');
  const gut = q.gore.rope(c, -40, 20, 0, -4, { a: () => mouth(0), b: () => mouth(1) });
  try {
    // first one is winning, then the other
    for (let n = 0; n < 190 && gut.b; n++) {
      const heave = Math.sin(n * 0.06) * 46,
        apart = 95 + n * 0.62 + Math.max(0, Math.sin(n * 0.5)) * 9;
      at[0] = c + heave - apart - 20;
      at[1] = c + heave + apart + 20;
      if (n % 34 === 5) q.sound('squeak');
      if (n % 17 === 0) q.blood(c + heave, -26, z, n % 2 ? 1 : -1, 3, 0.25);
      yield draw(0, n * 1.6, 0.16);
    }
    // it goes, and so do they
    gut.b = undefined;
    q.sound('burst');
    q.blood(c, -30, z, 1, 22, 0.7);
    q.blood(c, -30, z, -1, 22, 0.7);
    const from = [...at];
    for (let n = 0; n < 34; n++) {
      const k = n / 34;
      at.forEach((_, i) => (at[i] = q.inside(from[i] - way[i] * 120 * soft(k), 50)));
      yield draw(0, n).map((p) => ({
        ...p,
        y: -Math.sin(k * Math.PI) * 74 - Math.sin(k * Math.PI) * 14,
        rz: TAU * soft(k),
      }));
    }
    // whoever still has hold of it drags it home. The other goes after them
    way[0] = way[1] = -1;
    q.sound('squeak');
    for (let n = 0; n < 60; n++) {
      at[0] = q.inside(at[0] - 7, 60);
      at[1] -= 8.5;
      yield draw(0, n * 2, 0.05);
    }
    for (const x of at) ripple(q, x, z);
    for (let n = 0; n < 24; n++) yield draw(80 * soft(n / 24), n);
  } finally {
    gut.a = gut.b = undefined;
    gut.still = 0;
  }
}

/** Far more eyes than anybody had, and all of them like to watch. */
function* audience(q: Cue): Antic {
  const mid = (q.sim.f[0].x + q.sim.f[1].x) / 2,
    eyes = [-2.5, -1.5, -0.5, 0.5, 1.5, 2.5].map((i) => q.toss('eye', q.clear(mid + i * 84, 30), 2.6)),
    up = { x: 0, y: 1, z: 0 };
  q.sound('pop');
  for (let n = 0; n < 100 && eyes.some((e) => !e.rest); n++) yield [];
  for (const e of eyes) q.hold(e);
  const tall = eyes.map(() => q.r(58, 104)),
    look = eyes.map(() => 0),
    LONG = 330;
  for (let n = 0; n < LONG; n++) {
    const out: Placed[] = [],
      // whoever is busiest gets their attention, a moment later. At the end, that is you
      [a, b] = q.sim.f,
      who = Math.floor(n / 46) % 2 ? a : b,
      you = n > LONG - 95;
    eyes.forEach((e, i) => {
      const rise = soft((n - i * 5) / 16) * (1 - soft((n - LONG + 22 - i * 2) / 14)),
        h = 23 + tall[i] * rise,
        // a quick blink, or as near as an eye without a lid gets
        blink = (n + i * 31) % 97 < 6 ? 0.25 : 0,
        to = you ? 0 : clamp((who.x - e.x) / 200, -1.35, 1.35);
      if (n === i * 5 + 3) q.sound('squeak');
      look[i] += (to - look[i]) * (0.13 + i * 0.012);
      const sway = Math.sin(n * 0.07 + i * 1.9) * 6 * rise;
      e.y = -h;
      e.sq = blink;
      e.turn.setFromAxisAngle(up, look[i]);
      out.push({
        id: 'stalk',
        x: e.x + sway * 0.1,
        y: 0,
        z: e.z - 8,
        s: [1, Math.max(0.01, (h - 16) / 100), 1],
        rz: -sway * 0.004,
      });
    });
    yield out;
  }
  q.sound('pop');
}

/** It is not from here. Its children aren't either. */
function* duck(q: Cue): Antic {
  const way = q.r(0, 1) < 0.5 ? 1 : -1,
    mid = (q.sim.f[0].x + q.sim.f[1].x) / 2,
    x0 = q.inside(mid - way * 460, 150),
    x1 = q.inside(mid + way * 460, 150),
    z = BACK,
    LONG = 400,
    young = [0, 1, 2, 3].map(() => q.hold(q.gore.add('eye', x0, 60, 0, 0, { z, s: 2.3, bleed: 0 }))),
    up = { x: 0, y: 1, z: 0 },
    bob = (n: number) => Math.sin(n * 0.09) * 5;
  ripple(q, x0, z, 24);
  for (let n = 0; n < LONG + 110; n++) {
    /** Where something `late` ticks behind the duck is, and how far under. */
    const at = (late: number) => {
      const t = n - late,
        k = clamp((t - 24) / (LONG - 60));
      return { x: mix(x0, x1, k), sink: 130 * (1 - soft(t / 26)) + 130 * soft((t - LONG + 26) / 26) };
    };
    const { x, sink } = at(0);
    if (n === 30 || n === 190 || n === LONG - 30) q.sound('quack');
    if (n === LONG - 20) ripple(q, x1, z);
    if (n % 26 === 0 && sink < 5) q.stain(x - way * 30, z, 9);
    young.forEach((e, i) => {
      const me = at(32 + i * 19);
      e.x = me.x;
      e.y = me.sink - 21 + bob(n * 1.7 + i * 20) * 0.7;
      // the last one keeps an eye on you
      e.turn.setFromAxisAngle(up, i === 3 ? 0 : (way * Math.PI) / 2.6);
    });
    yield n < LONG + 10
      ? [
          {
            id: 'duck',
            x,
            y: sink + 8 + bob(n),
            z,
            ry: facing(way, 0.45),
            rz: Math.sin(n * 0.09 + 1) * 0.07,
            s: 1,
          },
        ]
      : [];
  }
  q.gore.pieces = q.gore.pieces.filter((p) => !young.includes(p));
}

const ANTICS = { crow, arm, heart, teeth, janitor, rats, audience, duck } satisfies Record<
  string,
  (q: Cue) => Antic
>;
export type AnticId = keyof typeof ANTICS;
export const ANTIC_IDS = Object.keys(ANTICS) as AnticId[];

/** The chance of no surprise in a whole match, and of a second one after a first. */
const NONE = 0.45,
  SECOND = 0.2;
export interface Slot {
  id: AnticId;
  /** It waits for this round, and for this many ticks of it. */
  round: number;
  after: number;
}
/** What a match has in store. `seen` lists what players have had lately, which waits its turn again. */
export function deal(seed: number, seen: readonly AnticId[] = []): Slot[] {
  const rnd = dice(seed ^ 0x5bd1e995),
    n = rnd() < NONE ? 0 : rnd() < SECOND ? 2 : 1,
    left = ANTIC_IDS.filter((id) => !seen.includes(id)),
    out: Slot[] = [];
  for (let i = 0; i < n && left.length; i++)
    out.push({
      id: left.splice(Math.floor(rnd() * left.length), 1)[0],
      // every match has a second round, but not a third
      round: n === 2 ? i + 1 : rnd() < 0.5 ? 1 : 2,
      after: Math.floor(480 + rnd() * 900),
    });
  return out;
}

/** The surprises of one match. */
export class Antics {
  /** Props of the one that is under way. */
  placed: Placed[] = [];
  /** What has happened in this match. */
  done: AnticId[] = [];
  private left: Slot[];
  private rnd: () => number;
  private now: Antic | null = null;
  private held: Piece[] = [];
  private to: AnticWorld;

  constructor(seed: number, to: AnticWorld, seen: readonly AnticId[] = []) {
    this.left = deal(seed, seen);
    this.rnd = dice(seed ^ 0x2545f491);
    this.to = to;
  }

  /** Something happened in the fight. A good hard hit is what sets things off, since something comes loose. */
  on(e: Ev, sim: Sim) {
    // a new round, and scenes with a camera of their own, have the floor to themselves
    if (e.e === 'round' || e.e === 'superStart' || e.e === 'finisherStart') this.stop();
    if (e.e !== 'hit' || (e.power !== 'heavy' && e.power !== 'special')) return;
    const [next] = this.left;
    if (!next || this.now || sim.phase !== 'fight' || sim.f.some((f) => f.lock)) return;
    if (sim.round < next.round || (sim.round === next.round && sim.pt < next.after)) return;
    this.left.shift();
    this.play(next.id, sim, e);
  }

  play(id: AnticId, sim: Sim, { x, y, dir }: Spot) {
    this.stop();
    this.done.push(id);
    const { rnd, held, to } = this,
      { half } = sim.arena.def,
      inside = (n: number, room = 40) => clamp(n, room - half, half - room),
      from = { x: inside(x, 80), y: Math.min(y, -60) };
    this.now = ANTICS[id]({
      ...to,
      sim,
      ...from,
      dir: Math.sign(dir) || 1,
      r: (a, b) => a + rnd() * (b - a),
      inside,
      clear: (n, room) => {
        for (const o of sim.arena.objects) {
          const need = o.spec.half + room;
          if (Math.abs(n - o.x) < need) n = o.x - Math.sign(o.x) * need;
        }
        return inside(n);
      },
      toss: (kind, at, s) => {
        // it leaves at this speed, and bounces on for a little after it lands
        const vy = -11,
          up = -vy / 0.6,
          down = Math.sqrt((2 * (up * -vy * 0.5 - from.y)) / 0.6);
        return to.gore.add(kind, from.x, from.y, (at - from.x) / ((up + down) * 1.25), vy, {
          z: NEAR,
          vz: 0,
          s,
        });
      },
      hold: (p) => {
        p.held = true;
        p.rest = false;
        held.push(p);
        return p;
      },
    });
  }

  update() {
    if (!this.now) return;
    const { done, value } = this.now.next();
    if (done) this.stop();
    else this.placed = value;
  }

  /** Gone, whatever it was doing. It drops what it carried. */
  stop() {
    this.now?.return();
    this.now = null;
    this.placed = [];
    for (const p of this.held.splice(0)) p.held = false;
  }
}
