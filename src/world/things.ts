// The looks of the things to throw that any arena can have. What they do is in ../things.ts.
import {
  Group,
  IcosahedronGeometry,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  SphereGeometry,
  TorusGeometry,
  type BufferGeometry,
  type Material,
  type Object3D,
} from 'three';
import { GROW, type Fire, type StageObject } from '../arena.ts';
import type { Prop } from '../backdrops.ts';
import { FIRE, type ThingId } from '../things.ts';
import { severed } from './butchery.ts';
import { fireMaterial, rand as r, v3, type Shared } from './materials.ts';
import { both, copy, grit, join, rod, rope, skull, slab, turned, tusk } from './relics.ts';
import { ball, bar, cord, sculpt, type Look } from './sculpt.ts';
import { merge, shade } from './shapes.ts';
import { of, stuff } from './stuff.ts';

const BRONZE = '#77683a',
  PATINA = '#4d6a55',
  STONE = '#7d7480';

/** What all of them have in common: a body that turns about its middle, comes up out of the floor when it is due
 *  back, and glows from its cracks once it is damaged. */
function base(s: Shared) {
  const object = new Group(),
    turn = new Group(),
    hot = { value: 0 },
    made = stuff(s, {}, { hot });
  object.add(turn);
  const add = (g: BufferGeometry, m: Material = made, to: Object3D = turn) => {
    const q = new Mesh(g, m);
    q.receiveShadow = true;
    to.add(q);
    return q;
  };
  return {
    object,
    turn,
    add,
    /** `mid` is how high its middle is while it stands. Stuck to someone, it is where they have it. */
    pose(o: StageObject, t: number, mid: number) {
      const rise = o.age / GROW;
      turn.position.set(0, (o.on === null ? mid : 0) - (1 - rise) * 60, 0);
      turn.scale.setScalar(0.4 + rise * 0.6);
      hot.value = o.hp < (o.spec.hp ?? 0) ? 0.6 + 0.2 * Math.sin(t * 0.2) : 0;
    },
  };
}
/** Turn some of the way to an angle. */
const ease = (from: number, to: number, k: number) => from + (to - from) * k;

/** A temple bell, green with age, with somebody's blood run down it. y = 0 is its middle. */
const bellShape = () =>
  join([
    turned(
      [
        [40, -54],
        [50, -56],
        [51, -48],
        [47, -43],
        [46, -20],
        [48, -17],
        [48, -11],
        [45, -8],
        [42, 14],
        [44, 17],
        [44, 21],
        [40, 24],
        [35, 38],
        [22, 47],
        [0, 50],
      ],
      'iron',
      BRONZE,
      0.16,
      40,
    ),
    // the dark inside
    turned(
      [
        [0, 30],
        [30, 26],
        [39, 0],
        [40, -54],
      ],
      'iron',
      '#17130e',
      0.3,
      28,
    ),
    // rows of studs, and where the beam strikes it
    ...[26, 32].flatMap((y, row) =>
      Array.from({ length: 18 }, (_, i) => {
        const a = ((i + row / 2) / 18) * Math.PI * 2,
          d = row ? 37.5 : 39.8;
        return of(
          new SphereGeometry(2.9, 8, 6).translate(Math.cos(a) * d, y, Math.sin(a) * d),
          'iron',
          PATINA,
        );
      }),
    ),
    ...[0, 1, 2, 3].map((i) =>
      rod(9, 10, 5, 'iron', PATINA, 0.1, 16)
        .rotateX(Math.PI / 2)
        .translate(0, -14, 47)
        .rotateY((i * Math.PI) / 2),
    ),
    // ribs down its sides
    ...Array.from({ length: 4 }, (_, i) =>
      slab(4, 50, 4, 'iron', PATINA, 0, 1.5)
        .rotateX(-0.09)
        .translate(0, 3, 44)
        .rotateY((i * Math.PI) / 2 + Math.PI / 4),
    ),
    of(new TorusGeometry(10, 4.2, 10, 18).translate(0, 54, 0), 'iron', BRONZE),
  ]);

function bell(s: Shared): Prop<StageObject> {
  const { object, turn, add, pose } = base(s);
  add(s.once('bell', bellShape));
  turn.add(
    shade(
      s.once('bellShade', () =>
        turned(
          [
            [49, -55],
            [45, 0],
            [36, 38],
            [0, 50],
          ],
          'iron',
          BRONZE,
          0,
          14,
        ),
      ),
    ),
  );
  let swing = 0;
  return {
    object,
    update(o, t) {
      pose(o, t, 56);
      const on = o.on !== null;
      // it goes on ringing for as long as they are under it
      swing = on ? Math.min(1, o.left / 50) : swing * 0.9;
      turn.rotation.z = -o.rot + Math.sin(t * 0.9) * 0.16 * swing;
      turn.position.x = Math.sin(t * 2.1) * 3.5 * swing;
      if (on) {
        // down to the shoulders
        turn.position.y = 6;
        turn.scale.setScalar(1.2);
      }
    },
  };
}

/** A stake with an iron point, and what is left of the last one who was on it. It points up. */
const poleShape = () =>
  join([
    sculpt({
      lumps: [
        ...cord(
          Array.from({ length: 9 }, (_, i): [number, number, number, number] => [
            (r(i) - 0.5) * 3.4,
            -124 + i * 25,
            (r(i + 20) - 0.5) * 3.4,
            7.4 + r(i + 40) * 1.8,
          ]),
          { color: '#a87a50', kind: 'wood', blood: 0.18 },
        ),
        // knots
        ball([5, -40, 3], [5, 8, 5], { color: '#4a2d1c', kind: 'wood' }),
        ball([-4, 30, 4], [5, 7, 5], { color: '#4a2d1c', kind: 'wood' }),
      ],
      from: [-13, -134, -13],
      to: [13, 88, 13],
      cell: 2.9,
      melt: 4,
      rough: 0.7,
      bumps: (x, y, z) => Math.sin(y * 0.09 + Math.atan2(z, x) * 5) * 0.6,
    }),
    turned(
      [
        [9, 70],
        [9.5, 80],
        [12.5, 84],
        [8, 102],
        [0, 128],
      ],
      'steel',
      '#c6cad2',
      0.4,
      4,
    ),
    rod(9.6, 9.6, 9, 'iron', '#3d3538', 0.2, 14).translate(0, 72, 0),
    rope(
      Array.from({ length: 13 }, (_, i) => {
        const a = i * 1.35;
        return v3(Math.cos(a) * 9.5, 44 + i * 1.5, Math.sin(a) * 9.5);
      }),
      2.6,
      5,
    ),
    // tied on by the hair
    copy(skull(5.4), 2, 40, 20, [0.5, 0.5, 0.5], 0.25, 0.12),
    tusk([v3(-9, 60, 5), v3(-15, 40, 9), v3(-12, 18, 10)], 2.4, 7, '#b59a74', 0.4),
  ]);

function pole(s: Shared): Prop<StageObject> {
  const { object, turn, add, pose } = base(s);
  add(s.once('pole', poleShape));
  turn.add(shade(s.once('poleShade', () => rod(8, 8, 246, 'wood', '#6e4a30', 0, 6))));
  let lean = 0;
  return {
    object,
    update(o, t) {
      // planted in the floor where it belongs, and flat anywhere else
      const planted = o.by === null && o.on === null && o.hot === null && o.x === o.spec.x && !o.vx,
        flat = -o.face * (Math.PI / 2);
      pose(o, t, planted ? 122 : 12);
      const aim =
        o.on !== null
          ? flat - o.face * 0.16
          : o.by === null && o.hot !== null
            ? flat - o.vy * 0.02 * o.face
            : flat;
      if (o.age < GROW) lean = 0;
      lean = planted ? (o.spec.x > 0 ? -0.07 : 0.07) : ease(lean, aim, 0.45);
      turn.rotation.z = lean;
      // in at the front, out at the back
      if (o.on !== null) turn.position.x = o.face * 18 + Math.sin(t * 0.13) * 1.5;
    },
  };
}

/** A garden lantern of hewn stone, lit from inside. */
const lanternShape = () => {
  const six = (p: [number, number][], blood = 0) => turned(p, 'stone', STONE, blood, 6),
    roof = sculpt({
      lumps: [
        ...Array.from({ length: 6 }, (_, i) => {
          const a = (i / 6) * Math.PI * 2 + Math.PI / 6,
            [x, z] = [Math.cos(a), Math.sin(a)];
          // its corners curl up
          return cord(
            [
              [x * 5, 50, z * 5, 8],
              [x * 22, 39, z * 22, 6],
              [x * 36, 36, z * 36, 5],
              [x * 43, 43, z * 43, 3.4],
            ],
            { color: '#6a636e', kind: 'stone' },
          );
        }).flat(),
        ball([0, 40, 0], [33, 9, 33], { color: '#6a636e', kind: 'stone' }),
        ball([0, 62, 0], [7, 8, 7], { color: STONE, kind: 'stone' }),
        ball([0, 71, 0], [3.4, 6, 3.4], { color: STONE, kind: 'stone' }),
      ],
      from: [-49, 28, -49],
      to: [49, 78, 49],
      cell: 3.6,
      melt: 7,
      rough: 0.8,
      bumps: (x, y, z) => grit(x, y, z, 0.16) * 0.8,
    });
  return join([
    six([
      [0, -60],
      [36, -62],
      [38, -75],
      [38, -76],
    ]),
    six(
      [
        [15, -58],
        [13, -30],
        [13, -16],
        [17, -12],
      ],
      0.2,
    ),
    six([
      [0, -2],
      [33, -2],
      [33, -8],
      [17, -14],
    ]),
    // posts round the light, with a gap for it to get out of on each side
    ...Array.from({ length: 6 }, (_, i) => {
      const a = (i / 6) * Math.PI * 2;
      return slab(8, 34, 8, 'stone', STONE, 0, 2)
        .rotateY(-a)
        .translate(Math.cos(a) * 24, 15, Math.sin(a) * 24);
    }),
    roof,
  ]);
};

function lantern(s: Shared): Prop<StageObject> {
  const { object, turn, add, pose } = base(s),
    glow = new MeshBasicMaterial();
  add(s.once('lantern', lanternShape));
  add(
    s.once('lanternLight', () => new SphereGeometry(19, 14, 10).scale(1, 0.85, 1).translate(0, 14, 0)),
    glow,
  );
  turn.add(
    shade(
      s.once('lanternShade', () =>
        turned(
          [
            [36, -75],
            [14, -56],
            [14, -14],
            [27, -4],
            [27, 32],
            [40, 38],
            [0, 74],
          ],
          'stone',
          STONE,
          0,
          6,
        ),
      ),
    ),
  );
  return {
    object,
    update(o, t) {
      pose(o, t, 76);
      // the flame flares up when it is picked up
      const k =
        (o.by === null && o.hot === null ? 1 : 1.7) *
        (1 + 0.12 * Math.sin(t * 0.37) + 0.08 * Math.sin(t * 0.91 + o.spec.x));
      glow.color.setRGB(2 * k, 0.72 * k, 0.2 * k);
      turn.rotation.z = -o.rot;
    },
  };
}

/** Somebody's head. Not a person's: a hog's, still surprised about it. */
function head(s: Shared): Prop<StageObject> {
  const { object, turn, add, pose } = base(s);
  add(s.once('hogHead', () => severed(4.4).scale(0.56, 0.56, 0.56)));
  turn.add(shade(s.once('hogHeadShade', () => new IcosahedronGeometry(38, 2))));
  let squash = 0,
    was = 0;
  return {
    object,
    update(o, t) {
      // it is soft, and gives when it bounces
      if (o.vy < -6 && was > 0) squash = 1;
      was = o.vy;
      squash *= 0.8;
      pose(o, t, 40);
      const k = turn.scale.x;
      turn.scale.set(k * (1 + squash * 0.25), k * (1 - squash * 0.35), k * (1 + squash * 0.25));
      // look at whoever is in the middle
      object.scale.x = o.spec.x > 0 ? 1 : -1;
      turn.rotation.z = -o.rot * object.scale.x;
    },
  };
}

const SCALE: Look = { color: '#4c6b62', kind: 'hide' },
  BELLY: Look = { color: '#b9a88f', kind: 'hide', blood: 0.2 },
  FIN: Look = { color: '#8c2f38', kind: 'hide', blood: 0.15 },
  GUM: Look = { color: '#8f2a35', kind: 'meat', blood: 0.35 },
  GULLET: Look = { color: '#2a0508', kind: 'meat', blood: 0.4, cut: true };
/** Teeth along a jaw that opens towards +x. */
const fangs = (y: number, up: number, n: number) =>
  Array.from({ length: n }, (_, i) => {
    const a = (i / (n - 1) - 0.5) * 2.5,
      x = 26 + Math.cos(a) * 26,
      z = Math.sin(a) * 19,
      h = (8 + r(i + n) * 8) * up;
    return tusk(
      [v3(x, y, z), v3(x + 2, y + h * 0.6, z * 1.02), v3(x - 1, y + h, z * 0.94)],
      2,
      5,
      '#e3d9bb',
      0.25,
    );
  });

/** All mouth. It faces +x, with its jaw hinged at 0. */
const fishShape = () =>
  join([
    sculpt({
      lumps: [
        ball([-8, 6, 0], [42, 25, 21], SCALE),
        ball([20, 12, 0], [33, 19, 23], SCALE),
        ball([-12, -7, 0], [34, 15, 17], BELLY),
        bar([-38, 5, 0], [-60, 7, 0], 13, 6, SCALE),
        // a brow like a shelf over each eye, drawn down in the middle: it is furious
        ...both((q) => [
          bar([18, 32, q * 15], [44, 21, q * 11], 5, 6, SCALE),
          ball([31, 20, q * 20], [8, 7.5, 6], { ...GULLET, color: '#1c1210' }),
          // gills
          ...[0, 7, 14].map((x) =>
            bar([-4 - x, 14, q * 22], [-9 - x, -8, q * 20], 1.4, 1, { ...GULLET, color: '#5e1119' }),
          ),
          ball([-14, -8, q * 23], [13, 3.5, 9], FIN),
        ]),
        bar([46, 5, -12], [46, 5, 12], 5, 5, GUM),
        // spines down its back
        ...[-34, -22, -10, 3].map((x, i) =>
          bar([x, 24, 0], [x - 9, 43 - Math.abs(i - 1.6) * 4, 0], 4.5, 1.2, FIN),
        ),
        ball([34, -3, 0], [25, 9.5, 17], GULLET),
      ],
      from: [-70, -26, -36],
      to: [60, 50, 36],
      cell: 3.2,
      melt: 6,
      rough: 0.9,
      bumps: (x, y, z) =>
        Math.sin(x * 0.75 + (Math.round(y * 0.25) % 2) * 2) * Math.sin(y * 0.8 + z * 0.2) * 0.55,
    }),
    ...fangs(2, -1, 11),
    ...both((q) => [
      of(new SphereGeometry(7, 14, 10).translate(31, 19, q * 19), 'paint', '#e9d23a'),
      of(new SphereGeometry(3, 10, 8).translate(35, 18.5, q * 24), 'paint', '#0c0807'),
    ]),
  ]);
const jawShape = () =>
  join([
    sculpt({
      lumps: [
        bar([0, -9, 0], [42, -8, 0], 11, 9, BELLY),
        ball([28, -8, 0], [27, 9, 20], BELLY),
        ball([28, 1, 0], [21, 7.5, 14], { ...GULLET, color: '#7c1c26' }),
        bar([14, -5, 0], [40, -2, 0], 4.5, 3.4, GUM),
      ],
      from: [-14, -24, -24],
      to: [60, 6, 24],
      cell: 3.2,
      melt: 5,
    }),
    ...fangs(-6, 1, 9),
  ]);
const tailShape = () =>
  sculpt({
    lumps: [
      bar([4, 0, 0], [-14, 0, 0], 6, 4.5, SCALE),
      ...[24, 12, 0, -12, -22].map((y) =>
        bar([-8, y * 0.2, 0], [-38 - Math.abs(y) * 0.3, y * 1.15, 0], 4.4, 1.8, FIN),
      ),
    ],
    from: [-52, -34, -8],
    to: [12, 34, 8],
    cell: 3,
    melt: 5,
  });

function fish(s: Shared): Prop<StageObject> {
  const { object, turn, add, pose } = base(s),
    jaw = new Group(),
    tail = new Group();
  add(s.once('fish', fishShape));
  jaw.position.set(4, 0, 0);
  tail.position.set(-60, 7, 0);
  turn.add(jaw, tail);
  add(s.once('fishJaw', jawShape), undefined, jaw);
  add(s.once('fishTail', tailShape), undefined, tail);
  turn.add(
    shade(
      s.once('fishShade', () =>
        merge([
          new SphereGeometry(26, 12, 8).scale(1.7, 0.9, 0.8),
          new SphereGeometry(17, 8, 6).scale(1, 1.4, 0.2).translate(-82, 6, 0),
        ]),
      ),
    ),
  );
  let face = 1;
  return {
    object,
    update(o, t) {
      const on = o.on !== null,
        loose = o.by === null && !on,
        // on the floor it thrashes now and then, and snaps at nothing
        fit = Math.max(0, Math.sin(t * 0.021 + o.spec.x)) ** 3,
        rage = loose && o.y === 0 && !o.vx ? fit : 1,
        beat = Math.sin(t * 0.55);
      pose(o, t, 26 + (loose && o.y === 0 ? Math.abs(beat) * 16 * fit : 0));
      if (on) face = -o.face;
      else if (o.vx) face = Math.sign(o.vx);
      else if (o.by !== null) face = o.face;
      else if (o.x === o.spec.x) face = o.x > 0 ? -1 : 1;
      turn.scale.x *= face;
      // with its teeth in the side of their head
      if (on) turn.position.x = -face * 50;
      turn.rotation.z = (on ? 0.12 * beat : loose && o.y < 0 ? -o.vy * 0.03 : 0.2 * beat * rage) * face;
      jaw.rotation.z = on
        ? -0.1 - 0.3 * Math.max(0, Math.sin(t * 0.5))
        : -0.16 - 0.5 * rage * Math.abs(Math.sin(t * 0.33));
      tail.rotation.y = beat * 0.75 * (0.25 + rage * 0.75);
    },
  };
}

/** One for each of THINGS. */
export const LOOKS: Record<ThingId, (s: Shared) => Prop<StageObject>> = { bell, pole, lantern, head, fish };

/** Fires on the floor, all in one draw call. */
const MOST = 3,
  EACH = 9;
export class Flames {
  object: InstancedMesh;
  private at = new Matrix4();
  constructor(s: Shared) {
    this.object = new InstancedMesh(
      new PlaneGeometry(1, 1).translate(0, 0.42, 0),
      s.once('flames', () => fireMaterial(s)),
      MOST * EACH,
    );
    this.object.frustumCulled = false;
    this.object.renderOrder = 2;
    this.object.visible = false;
  }
  update(fires: Fire[]) {
    const lit = fires.slice(-MOST);
    this.object.visible = lit.length > 0;
    this.object.count = lit.length * EACH;
    lit.forEach(({ x, t }, n) => {
      // it sinks as it goes out
      const k = Math.min(1, t / 50);
      for (let i = 0; i < EACH; i++)
        this.object.setMatrixAt(
          n * EACH + i,
          this.at
            .makeScale(62 + r(i) * 26, (70 + r(i + 5) * 80) * k, 62)
            .setPosition(x + ((i + 0.5) / EACH - 0.5) * 2 * FIRE.half, -4, (r(i + 9) - 0.5) * 90),
        );
    });
    this.object.instanceMatrix.needsUpdate = true;
  }
}
