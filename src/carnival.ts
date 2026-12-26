// Guts & Giggles: a funfair at a sticky dusk. The regulars throw their heads in the air when they like what they see,
// the moon is a clown, and everything on sale used to be somebody.
import {
  BufferGeometry,
  CatmullRomCurve3,
  CircleGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DynamicDrawUsage,
  Euler,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  Object3D,
  PlaneGeometry,
  PointLight,
  Quaternion,
  ShaderMaterial,
  SphereGeometry,
  TorusGeometry,
  TubeGeometry,
  Vector3,
  type Material,
} from 'three';
import { GROW, type Hazard, type StageObject, type Wall } from './arena.ts';
import type { Backdrop, Feast, Prop, Scenery } from './backdrops.ts';
import { halves, PRIZE as P } from './finishers/carnival.ts';
import {
  brass,
  candy,
  glove,
  gutDog,
  FACES,
  HEADS,
  mallet,
  range,
  spring,
  sleeves,
  striped,
  suit,
  talon,
  tub,
  winch,
} from './world/fairground.ts';
import { floorMaterial } from './world/floor.ts';
import { part } from './world/ahead.ts';
import { mistMaterial, rand as r, see, shaftMaterial, v3, type Shared } from './world/materials.ts';
import { both, join, rod, slab } from './world/relics.ts';
import { at, box, merge, put, shade, smears, spread } from './world/shapes.ts';
import { of, stuff } from './world/stuff.ts';

const TAU = Math.PI * 2,
  FOG = '#4a1a3c',
  BACK = -430,
  FRONT = 760;
const RED = '#b81a24',
  CREAM = '#e9dfc8',
  MINT = '#3fb79c',
  ORANGE = '#e08a14',
  BRASS = '#c99a3a',
  IRON = '#59626f';
/** Bulbs, in linear light. */
const LIT = new Color(2, 1.25, 0.42),
  OUT = new Color(0.3, 0.12, 0.05),
  HOT = new Color(2, 0.12, 0.08);

const glow = (c: Color) => new MeshBasicMaterial({ color: c.clone() });
const stock = (s: Shared) => s.once('fair', () => stuff(s, {}, { wear: -0.09 }));
/** What stands behind the fight, darker so that the fighters stand out from it. */
const remote = (s: Shared) =>
  s.once('fairFar', () => {
    const m = stuff(s, {}, { far: true, wear: -0.13 });
    m.color.set('#b9a2b4');
    return m;
  });
const farHorse = (s: Shared) => s.once('horseFar', () => part('farHorse'));
const smooth = (k: number) => {
  const q = Math.min(1, Math.max(0, k));
  return q * q * (3 - 2 * q);
};

/** Many copies that move. */
const flock = (g: BufferGeometry, m: Material, n: number) => {
  const q = new InstancedMesh(g, m, n);
  q.instanceMatrix.setUsage(DynamicDrawUsage);
  q.frustumCulled = false;
  return q;
};
/** A soft glow around each bulb, which always faces the camera. */
const haloMaterial = () =>
  new ShaderMaterial({
    ...see(true),
    uniforms: { size: { value: 1 } },
    vertexShader: /* glsl */ `
      uniform float size; varying vec2 q; varying vec3 c;
      void main() {
        q = position.xy; c = instanceColor;
        gl_Position = projectionMatrix * (modelViewMatrix * instanceMatrix * vec4(0., 0., 0., 1.) + vec4(q * size, 6., 0.));
      }`,
    fragmentShader: /* glsl */ `
      varying vec2 q; varying vec3 c;
      void main() { float r = 1. - min(1., length(q)); gl_FragColor = vec4(c * vec3(.5, .4, .32) * (r * r * .16 + pow(r, 6.) * .5), 0.); }`,
  });
/** Bulbs that chase each other. */
function bulbs(spots: Vector3[], size: number, pace = 9) {
  const object = new InstancedMesh(new SphereGeometry(size, 7, 5), new MeshBasicMaterial(), spots.length);
  spots.forEach((p, i) => {
    object.setMatrixAt(i, new Matrix4().setPosition(p));
    object.setColorAt(i, LIT);
  });
  object.frustumCulled = false;
  // each has a halo, which is what makes the evening look dark
  const halo = new InstancedMesh(new PlaneGeometry(2, 2), haloMaterial(), spots.length);
  halo.instanceMatrix = object.instanceMatrix;
  halo.instanceColor = object.instanceColor;
  halo.material.uniforms.size.value = size * 7;
  halo.frustumCulled = false;
  halo.renderOrder = 1.1;
  object.add(halo);
  let beat = -1;
  return {
    object,
    update(t: number, shock: number) {
      const now = Math.floor(t / (shock > 0.15 ? 3 : pace));
      if (now === beat) return;
      beat = now;
      spots.forEach((_, i) => object.setColorAt(i, (i + now) % 3 ? LIT : shock > 0.4 ? HOT : OUT));
      object.instanceColor!.needsUpdate = true;
    },
  };
}

const DYES = ['#d8606a', '#3fb79c', '#e0a030', '#8a6fc0', '#e8dcc0', '#4a9ac8', '#d87aa8', '#8fb84a'];
/** Who came to watch. When something violent happens they throw their heads in the air like hats, and catch their
 *  neighbour's. */
function crowd(s: Shared) {
  const object = new Group(),
    SIZE = 1.55,
    COLS = 12,
    // next to each other in pairs, who swap
    seats = range(3, (row) =>
      both((q) =>
        range(COLS, (i) => {
          const n = row * 40 + i + (q > 0 ? 20 : 0);
          return {
            x: q * (372 + i * 99 + (row % 2) * 46 + (r(n) - 0.5) * 16),
            y: 12 + row * 74 + r(n + 5) * 12,
            z: -525 - row * 82,
            beat: r(n + 9) * TAU,
            k: SIZE * (0.92 + r(n + 3) * 0.18),
          };
        }),
      ),
    ).flat(),
    N = seats.length,
    m = s.once('fans', () => {
      const m = stuff(s, {}, { far: true, wear: -0.3 });
      m.color.set('#c8b2c2'); // darker than the fighters
      return m;
    }),
    bodies = flock(suit(), m, N),
    hands = flock(sleeves(), m, N),
    heads = range(N, (i) => ({ kind: Math.floor(r(i + 60) * FACES.length), from: i, to: i })),
    kinds = FACES.map((make, k) => flock(make(), m, heads.filter((h) => h.kind === k).length));
  seats.forEach((_, i) => {
    const c = new Color(DYES[Math.floor(r(i * 3 + 7) * DYES.length)]);
    c.multiplyScalar(0.8);
    bodies.setColorAt(i, c);
    hands.setColorAt(i, c.clone().lerp(new Color('#ffffff'), 0.25));
  });
  object.add(bodies, hands, ...kinds);
  const a = new Matrix4(),
    q = new Quaternion(),
    e = new Euler(),
    pos = v3(0, 0, 0),
    size = v3(0, 0, 0);
  let since = 999,
    joy = 0;
  return {
    object,
    update(t: number, shock: number, look: [number, number]) {
      since++;
      joy = Math.max(joy * 0.975, shock);
      if (shock > 0.42 && since > 130) {
        since = 0;
        for (const h of heads) {
          h.from = h.to;
          h.to = h.from ^ 1;
        }
      }
      const jump = (i: number) => Math.abs(Math.sin(t * 0.11 + seats[i].beat)) * (3 + joy * 26),
        lean = (i: number) => Math.sin(t * 0.055 + seats[i].beat * 0.3) * 0.07,
        turn = (i: number) => Math.atan2(look[0] * 500 - seats[i].x * 0.6, 900);
      seats.forEach((c, i) => {
        size.setScalar(c.k);
        q.setFromEuler(e.set(0, turn(i), lean(i)));
        a.compose(pos.set(c.x, c.y + jump(i), c.z), q, size);
        bodies.setMatrixAt(i, a);
        // hands in the lap, or up
        // a wave goes round the stands long after everybody has clapped
        const wave = smooth(Math.sin(t * 0.045 - c.x * 0.0022) * 6 - 5) * smooth(joy * 5),
          up = Math.max(smooth(joy * 1.7), wave),
          clap = Math.sin(t * 0.32 + c.beat) * (0.12 + joy * 0.25);
        q.setFromEuler(e.set((1 - up) * 2.2 + clap, turn(i), lean(i)));
        a.compose(pos.set(c.x, c.y + jump(i) + 42 * c.k, c.z + 4), q, size);
        hands.setMatrixAt(i, a);
      });
      const used = kinds.map(() => 0);
      heads.forEach((h, i) => {
        const from = seats[h.from],
          to = seats[h.to],
          k = Math.min(1, Math.max(0, (since - 4 - r(i) * 16) / (52 + r(i + 4) * 22))),
          high = 4 * k * (1 - k) * (150 + r(i + 8) * 130),
          way = i % 2 ? 1 : -1,
          neck = (n: number) => seats[n].y + jump(n) + 62 * seats[n].k;
        size.setScalar(to.k);
        q.setFromEuler(
          e.set(
            k * TAU * way,
            turn(h.to) + Math.sin(t * 0.03 + i) * 0.2,
            lean(h.to) * 2 + k * TAU * (i % 3 ? way : 0),
          ),
        );
        // heads turn about their middle, not their neck
        pos.set(0, -22 * to.k, 0).applyQuaternion(q);
        pos.x += from.x + (to.x - from.x) * smooth(k);
        pos.y += neck(h.from) + (neck(h.to) - neck(h.from)) * k + high + 22 * to.k;
        pos.z += from.z + 6;
        kinds[h.kind].setMatrixAt(used[h.kind]++, a.compose(pos, q, size));
      });
      for (const o of [bodies, hands, ...kinds]) o.instanceMatrix.needsUpdate = true;
    },
  };
}

/** What the crowd stands on, in skirts of striped cloth. */
const stands = () =>
  join(
    range(3, (row) =>
      both((q) =>
        range(22, (i) =>
          slab(
            63,
            74 * row + 26,
            84,
            'cloth',
            (i + row) % 2 ? CREAM : row % 2 ? ORANGE : RED,
            0.06,
            4,
          ).translate(q * (352 + i * 62), (74 * row + 26) / 2 - 16, -525 - row * 82),
        ),
      ).flat(),
    ).flat(),
  );

/** Horses that go round for ever, and their riders, who have. */
function carousel(s: Shared) {
  const object = new Group(),
    N = 9,
    R = 268,
    m = stock(s);
  object.add(
    new Mesh(
      join([
        striped(
          [
            [0, 0],
            [340, 0],
            [340, 26],
            [0, 26],
          ],
          'paint',
          [MINT, CREAM],
          24,
          0.1,
          1,
        ),
        // the middle, and the mirrors on it
        striped(
          [
            [96, 26],
            [96, 330],
          ],
          'steel',
          ['#e8cfa0', '#a9c8c4'],
          12,
          0.2,
          1,
        ),
        ...range(12, (i) => {
          const a = (i / 12) * TAU;
          return rod(5, 5, 310, 'steel', BRASS, 0, 8).translate(Math.cos(a) * 99, 178, Math.sin(a) * 99);
        }),
        // the roof
        striped(
          [
            [366, 322],
            [330, 356],
            [200, 420],
            [70, 520],
            [0, 560],
          ],
          'cloth',
          [RED, CREAM],
          18,
          0.06,
          2,
        ),
        striped(
          [
            [362, 270],
            [370, 326],
          ],
          'paint',
          [ORANGE, MINT],
          18,
          0.1,
          1,
        ),
        of(new SphereGeometry(20, 14, 10).translate(0, 574, 0), 'steel', BRASS),
        of(new ConeGeometry(6, 60, 8).translate(0, 616, 0), 'steel', BRASS),
        of(new CylinderGeometry(364, 364, 6, 36).translate(0, 318, 0), 'plank', '#6a3a2a'),
      ]),
      m,
    ),
  );
  // riders have stopped complaining
  const horses = flock(farHorse(s), m, N),
    poles = flock(brass(-80, 190), m, N),
    riders = flock(suit(), m, N),
    faces = flock(FACES[1](), m, N),
    rim = bulbs(
      range(42, (i) => v3(Math.cos((i / 42) * TAU) * 372, 330, Math.sin((i / 42) * TAU) * 372)),
      8,
    );
  range(N, (i) => riders.setColorAt(i, new Color(DYES[(i * 3) % DYES.length])));
  object.add(horses, poles, riders, faces, rim.object);
  const a = new Matrix4(),
    b = new Matrix4(),
    way = new Matrix4();
  let round = 0;
  return {
    object,
    update(t: number, shock: number) {
      round += 0.0075 + shock * 0.05;
      rim.update(t, shock);
      range(N, (i) => {
        const q = round + (i / N) * TAU,
          y = 122 + Math.sin(q * 3 + i * 2) * 22;
        way.makeRotationY(q).multiply(b.makeTranslation(0, y, R));
        horses.setMatrixAt(i, a.copy(way).multiply(b.makeScale(1.25, 1.25, 1.25)));
        poles.setMatrixAt(i, a.copy(way).setPosition(way.elements[12], 142, way.elements[14]));
        const lean = Math.sin(q * 3 + i * 2 + 1) * 0.3;
        a.copy(way)
          .multiply(b.makeTranslation(-8, 34, 0))
          .multiply(b.makeRotationZ(lean - 0.15))
          .multiply(b.makeRotationY(Math.PI / 2))
          .multiply(b.makeScale(0.86, 0.86, 0.86));
        riders.setMatrixAt(i, a);
        faces.setMatrixAt(i, a.multiply(b.makeTranslation(0, 62, 0)));
      });
      for (const o of [horses, poles, riders, faces]) o.instanceMatrix.needsUpdate = true;
    },
  };
}

function wheel(s: Shared) {
  const object = new Group(),
    turn = new Group(),
    R = 560,
    N = 12,
    spoke = range(N, (i) => (i / N) * TAU);
  turn.add(
    new Mesh(
      join([
        ...both((q) => [
          of(new TorusGeometry(R, 9, 6, 60).translate(0, 0, q * 60), 'paint', '#e07a8a'),
          of(new TorusGeometry(R * 0.62, 6, 6, 44).translate(0, 0, q * 60), 'paint', MINT),
          ...spoke.map((a) =>
            of(
              box(R, 9, 9)
                .translate(R / 2, 0, q * 60)
                .rotateZ(a),
              'paint',
              CREAM,
            ),
          ),
          ...spoke.map((a) =>
            of(
              box(R * 0.46, 6, 6)
                .rotateZ(0.62)
                .translate(R * 0.81, 0, q * 60)
                .rotateZ(a),
              'paint',
              MINT,
            ),
          ),
        ]),
        ...spoke.map((a) => of(box(12, 12, 130).translate(R, 0, 0).rotateZ(a), 'iron', IRON)),
        rod(46, 46, 170, 'paint', RED, 0, 20).rotateX(Math.PI / 2),
      ]),
      remote(s),
    ),
  );
  const cabs = flock(
    join([
      striped(
        [
          [0, -110],
          [46, -106],
          [58, -84],
          [58, -52],
          [54, -52],
          [50, -80],
          [0, -90],
        ],
        'paint',
        [CREAM, ORANGE],
        10,
        0,
        2,
      ),
      striped(
        [
          [68, -14],
          [0, 14],
        ],
        'cloth',
        [RED, CREAM],
        10,
        0,
        2,
      ),
      ...both((q) => of(box(5, 60, 5).translate(q * 50, -30, 0), 'iron', IRON)),
      // someone who has been up there a while
      FACES[1]().translate(-14, -66, 0),
    ]),
    remote(s),
    N,
  );
  object.add(
    turn,
    cabs,
    new Mesh(
      join(
        both((q) => [
          of(
            box(26, 900, 26)
              .rotateZ(0.32)
              .translate(140, -424, q * 100),
            'paint',
            CREAM,
          ),
          of(
            box(26, 900, 26)
              .rotateZ(-0.32)
              .translate(-140, -424, q * 100),
            'paint',
            CREAM,
          ),
        ]),
      ),
      remote(s),
    ),
  );
  const rim = bulbs(
    range(48, (i) => v3(Math.cos((i / 48) * TAU) * R, Math.sin((i / 48) * TAU) * R, 72)),
    11,
    7,
  );
  turn.add(rim.object);
  const a = new Matrix4();
  let round = 0;
  return {
    object,
    update(t: number, shock: number) {
      round -= 0.0022 + shock * 0.02;
      turn.rotation.z = round;
      rim.update(t, shock);
      spoke.forEach((q, i) => {
        a.makeRotationZ(Math.sin(t * 0.04 + i) * (0.05 + shock * 0.4));
        cabs.setMatrixAt(i, a.setPosition(Math.cos(q + round) * R, Math.sin(q + round) * R, 0));
      });
      cabs.instanceMatrix.needsUpdate = true;
    },
  };
}

/** A coaster whose train goes past in front of the moon. */
function coaster(s: Shared) {
  const object = new Group(),
    way = new CatmullRomCurve3(
      (
        [
          [-3900, 240],
          [-3200, 560],
          [-2700, 760],
          [-2250, 330],
          [-1900, 250],
          [-1500, 560],
          [-1150, 640],
          [-800, 300],
          [-420, 190],
          [100, 330],
          [700, 220],
          [1500, 260],
        ] as const
      ).map(([x, y], i) => v3(x, y, -2500 + Math.sin(i * 1.4) * 130)),
    ),
    ties = way.getSpacedPoints(130);
  object.add(
    new Mesh(
      join([
        ...both((q) => of(new TubeGeometry(way, 160, 7, 5).translate(0, 0, q * 30), 'paint', '#d8606a')),
        ...ties.map((p) => of(box(9, 8, 84).translate(p.x, p.y - 8, p.z), 'paint', CREAM)),
        ...ties.flatMap((p, i) =>
          i % 4
            ? []
            : [
                ...both((q) =>
                  of(
                    box(12, p.y + 120, 12).translate(p.x, (p.y - 120) / 2 - 10, p.z + q * 34),
                    'wood',
                    CREAM,
                  ),
                ),
                of(
                  box(12, Math.hypot(116, p.y), 8)
                    .rotateZ(((i / 4) % 2 ? 1 : -1) * Math.atan2(116, p.y))
                    .translate(p.x + 58, p.y / 2 - 20, p.z + 36),
                  'wood',
                  CREAM,
                ),
              ],
        ),
      ]),
      remote(s),
    ),
  );
  const N = 6,
    cars = flock(
      join([
        slab(104, 44, 62, 'paint', RED, 0, 12).translate(0, 30, 0),
        slab(108, 9, 66, 'steel', BRASS, 0, 4).translate(0, 44, 0),
        // nobody kept their arms inside
        ...both((q) => copyRider(q)),
      ]),
      remote(s),
      N,
    );
  object.add(cars);
  const a = new Matrix4(),
    p = v3(0, 0, 0),
    d = v3(0, 0, 0),
    one = v3(1, 1, 1),
    q = new Quaternion(),
    X = v3(1, 0, 0);
  return {
    object,
    update(t: number) {
      const at = (t * 0.0016) % 1.5;
      range(N, (i) => {
        const k = at - i * 0.0215;
        if (k <= 0 || k >= 1) a.makeScale(0, 0, 0);
        else {
          way.getPointAt(k, p);
          way.getTangentAt(k, d);
          a.compose(p, q.setFromUnitVectors(X, d), one);
        }
        cars.setMatrixAt(i, a);
      });
      cars.instanceMatrix.needsUpdate = true;
    },
  };
}
const copyRider = (q: number) =>
  join([suit(), sleeves().translate(0, 42, 0)])
    .scale(0.8, 0.8, 0.8)
    .rotateY(Math.PI / 2)
    .translate(q * 24, 48, 0);

/** A big top. */
const tent = (a: string, b: string) =>
  join([
    striped(
      [
        [300, 0],
        [300, 210],
        [318, 218],
        [180, 330],
        [84, 430],
        [14, 560],
        [0, 566],
      ],
      'cloth',
      [a, b],
      16,
      0.04,
      2,
    ),
    rod(4, 4, 130, 'steel', BRASS, 0, 6).translate(0, 620, 0),
    of(new PlaneGeometry(74, 40).translate(38, 660, 0), 'cloth', a),
    of(new PlaneGeometry(74, 40).rotateY(Math.PI).translate(38, 660, -0.5), 'cloth', a),
  ]);

/** They burst when somebody else does, and somebody blows up new ones. */
function balloons(s: Shared, ties: Vector3[]) {
  const object = new Group(),
    N = ties.length * 5,
    skin = join([
      of(new SphereGeometry(27, 14, 12).scale(1, 1.18, 1).translate(0, 32, 0), 'paint', '#ffffff'),
      of(new ConeGeometry(5, 8, 7).translate(0, 0, 0), 'paint', '#ffffff'),
    ]),
    bags = flock(
      skin,
      s.once('rubber', () => stuff(s, { emissive: '#1c0a08' }, { wear: -0.3 })),
      N,
    ),
    strings: BufferGeometry[] = [],
    where = range(N, (i) => {
      const from = ties[Math.floor(i / 5)],
        a = i * 2.4,
        d = 26 + r(i) * 26,
        p = v3(from.x + Math.cos(a) * d, from.y + 96 + r(i + 4) * 74, from.z + Math.sin(a) * d * 0.7);
      strings.push(new TubeGeometry(new CatmullRomCurve3([from, p]), 1, 0.9, 3));
      return p;
    }),
    size = where.map(() => 1);
  where.forEach((_, i) =>
    bags.setColorAt(i, new Color(['#e02a3a', '#f0b020', '#28b8a0', '#e870a8', '#f0e8d8'][i % 5])),
  );
  object.add(bags, new Mesh(merge(strings), new MeshBasicMaterial({ color: '#4a2a28' })));
  const a = new Matrix4(),
    q = new Quaternion(),
    e = new Euler(),
    p = v3(0, 0, 0),
    k = v3(0, 0, 0);
  let was = 0;
  return {
    object,
    update(t: number, shock: number) {
      if (shock > was + 0.2) {
        const first = Math.floor(r(t) * N);
        for (let i = 0; i < 4; i++) size[(first + i * 7) % N] = -r(t + i) * 2;
      }
      was = shock;
      where.forEach((o, i) => {
        size[i] = Math.min(1, size[i] + 0.006);
        k.setScalar(Math.max(0.001, size[i]) ** 0.4 * (size[i] > 0 ? 1 : 0.001) * 1.15);
        p.set(o.x + Math.sin(t * 0.03 + i) * 5, o.y, o.z);
        bags.setMatrixAt(i, a.compose(p, q.setFromEuler(e.set(0, i, Math.sin(t * 0.03 + i) * 0.12)), k));
      });
      bags.instanceMatrix.needsUpdate = true;
    },
  };
}

/** Test your strength: the puck goes up as hard as the last blow in the fight, and the bell is a skull. */
function striker(s: Shared) {
  const object = new Group(),
    HIGH = 470;
  object.add(
    new Mesh(
      join([
        slab(92, HIGH, 16, 'lacquer', CREAM, 0.05, 6).translate(0, HIGH / 2, 0),
        ...both((q) => slab(13, HIGH + 20, 24, 'lacquer', RED, 0.08, 4).translate(q * 48, HIGH / 2, 2)),
        slab(10, HIGH - 60, 8, 'iron', '#2a2430', 0, 2).translate(0, HIGH / 2, 10),
        ...range(8, (i) =>
          slab(24 + (i % 2) * 14, 7, 6, 'paint', [MINT, ORANGE, RED][i % 3], 0, 2).translate(
            i % 2 ? 26 : -26,
            66 + i * 48,
            9,
          ),
        ),
        slab(150, 30, 90, 'plank', MINT, 0.2, 5).translate(0, 14, 24),
        rod(28, 32, 12, 'cloth', RED, 0.4, 20).translate(0, 34, 42),
      ]),
      stock(s),
    ),
  );
  const bell = new Mesh(HEADS[1](3).scale(1.5, 1.5, 1.5), stock(s)),
    puck = new Mesh(new SphereGeometry(14, 14, 10).scale(1, 0.6, 1), glow(HOT));
  bell.position.set(0, HIGH - 4, 8);
  object.add(bell, puck);
  let y = 0,
    v = 0,
    was = 0,
    ring = 0;
  return {
    object,
    update(t: number, shock: number) {
      if (shock > was + 0.08) v = Math.max(v, 5 + Math.min(1, shock) * 19);
      was = shock;
      y += v;
      v -= 0.42;
      if (y > 392) {
        y = 392;
        v = -2;
        ring = 1;
      } else if (y < 0) {
        y = 0;
        v = v < -3 ? -v * 0.3 : 0;
      }
      ring *= 0.96;
      puck.position.set(0, 46 + y, 20);
      bell.rotation.set(0, Math.sin(t * 0.9) * ring * 0.8, Math.sin(t * 1.3) * ring * 0.5);
    },
  };
}

function build(s: Shared): Scenery {
  const root = new Group(),
    add = <T extends Object3D>(o: T) => (root.add(o), o),
    W = 5200,
    made = stock(s),
    far = remote(s),
    small: Object3D[] = [];

  const deck = new PlaneGeometry(W, FRONT - BACK).rotateX(-Math.PI / 2).translate(0, 0, (FRONT + BACK) / 2),
    p = deck.attributes.position;
  for (let i = 0; i < p.count; i++) deck.attributes.uv.setXY(i, p.getX(i) / 900, p.getZ(i) / 900);
  const floor = add(
    new Mesh(
      deck,
      floorMaterial(
        s,
        s.once('boards', () => part('boards')),
        0.75,
        '#ffd9a0',
        '#8a7a7c',
        0,
        true,
      ),
    ),
  );
  floor.receiveShadow = true;
  floor.renderOrder = 0.25;
  // trampled mud beyond the boards
  add(
    new Mesh(
      of(
        new PlaneGeometry(14000, 5000).rotateX(-Math.PI / 2).translate(0, -16, BACK - 2500),
        'stone',
        '#5a3440',
      ),
      far,
    ),
  ).renderOrder = 0.5;

  // the edge of the boards
  add(
    new Mesh(
      join(
        range(W / 52, (i) =>
          slab(51, 40, 30, 'lacquer', [MINT, CREAM, RED, CREAM][i % 4], 0.06, 6).translate(
            -W / 2 + i * 52 + 26,
            12,
            BACK,
          ),
        ),
      ),
      made,
    ),
  ).receiveShadow = true;
  // poles, with strings of lamps and flags between them
  const STEP = 420,
    HIGH = 350,
    poles = range(9, (i) => (i - 4) * STEP + STEP / 2).filter((x) => x < 1700),
    lamps: Vector3[] = [],
    flags: BufferGeometry[] = [],
    wires: BufferGeometry[] = [];
  poles.slice(1).forEach((x, n) => {
    const x0 = poles[n],
      sag = (k: number, low: number) => v3(x0 + (x - x0) * k, HIGH - low * 4 * k * (1 - k), BACK);
    for (const [low, dy] of [
      [64, 0],
      [44, -84],
    ])
      wires.push(
        new TubeGeometry(
          new CatmullRomCurve3(range(9, (i) => sag(i / 8, low).add(v3(0, dy, 0)))),
          16,
          1.6,
          4,
        ),
      );
    for (let i = 1; i < 11; i++) lamps.push(sag(i / 11, 64).add(v3(0, -9, 2)));
    for (let i = 0; i < 9; i++) {
      const g = new ConeGeometry(18, 42, 3, 1).rotateX(Math.PI).scale(1, 1, 0.12),
        c = sag((i + 0.7) / 9.4, 44);
      flags.push(
        of(g.translate(c.x, c.y - 84 - 21, BACK), 'cloth', [RED, MINT, CREAM, ORANGE][(i + n) % 4], 0.12),
      );
    }
  });
  const string = bulbs(lamps, 7.5, 12);
  small.push(
    add(new Mesh(join([...flags, ...wires.map((g) => of(g, 'iron', '#2a2024'))]), made)),
    add(string.object),
  );
  add(
    spread(
      join([
        candy(HIGH, 10, CREAM, RED),
        of(new SphereGeometry(17, 14, 10).translate(0, HIGH + 12, 0), 'steel', BRASS),
        slab(44, 14, 44, 'iron', IRON, 0, 4).translate(0, 36, 0),
      ]),
      made,
      poles.map((x) => put(x, 0, BACK)),
    ),
  );
  add(shade(merge(poles.map((x) => at(new CylinderGeometry(10, 10, HIGH, 6), x, HIGH / 2, BACK)))));
  // balloon dogs keep watch on the kerb
  small.push(
    add(
      spread(
        gutDog(4),
        made,
        [-1130, -690, -270, 170, 640, 1090].map((x, i) =>
          put(x, 34, BACK, 0.95, (i % 2 ? Math.PI : 0) - 0.4),
        ),
      ),
    ),
  );
  const bunch = balloons(
    s,
    poles.filter((_, i) => i % 2).map((x) => v3(x, 250, BACK + 10)),
  );
  small.push(add(bunch.object));

  add(new Mesh(stands(), far));
  const fans = crowd(s);
  add(fans.object);
  const ride = carousel(s);
  ride.object.position.set(0, 10, -1010);
  add(ride.object);
  const game = striker(s);
  game.object.position.set(-318, 0, -478);
  add(game.object);

  // the rest of the fair
  for (const [colors, where] of [
    [
      [RED, CREAM],
      [put(-1240, -10, -1500, 1.15), put(1950, -10, -2300, 1.7), put(560, -10, -2300, 1.3)],
    ],
    [
      [MINT, '#f0c860'],
      [put(760, -10, -1450, 1.05), put(-1750, -10, -1750, 1.5), put(-420, -10, -2700, 1.7)],
    ],
  ] as const)
    add(spread(tent(colors[0], colors[1]), far, [...where])).renderOrder = 0.3;
  const big = wheel(s);
  big.object.position.set(1330, 620, -2050);
  add(big.object);
  const train = coaster(s);
  add(train.object);
  for (const o of [big.object, train.object]) o.traverse((q) => (q.renderOrder = 0.4));
  // hills of candyfloss
  add(
    spread(
      of(new SphereGeometry(1, 14, 8), 'cloth', '#8a3a60'),
      far,
      range(16, (i) =>
        new Matrix4()
          .makeScale(620 + r(i) * 500, 200 + r(i + 4) * 240, 300)
          .setPosition((i - 7.5) * 620, -60, -4200 - r(i + 2) * 700),
      ),
    ),
  ).renderOrder = 0.5;
  for (const [z, y, h, c, k] of [
    [-820, 60, 420, '#7a2a4a', 0.32],
    [-1700, 60, 760, '#8a2a48', 0.45],
    [-3100, 160, 1200, '#c8482a', 0.5],
  ] as const) {
    const q = add(new Mesh(new PlaneGeometry(11000, h), mistMaterial(s, c, k)));
    q.position.set(0, y, z);
    q.renderOrder = 1;
    small.push(q);
  }
  const rays = add(
    new Mesh(
      new PlaneGeometry(4600, 2100),
      shaftMaterial(s, { value: v3(-900, 900, -3000) }, '#ffb060', 0.12, 9),
    ),
  );
  rays.position.set(0, 760, -780);
  rays.renderOrder = 1;
  small.push(rays);

  const lights = (
    [
      ['#ffa040', -640],
      ['#40ffc8', 640],
    ] as const
  ).map(([c, x]) => {
    const l = add(new PointLight(c, 1, 1400, 1.1));
    l.position.set(x, 320, -240);
    return l;
  });
  return {
    object: root,
    // puddles this small can do without whatever is far away
    unreflected: [floor, fans.object, big.object, train.object, ...small],
    update(t, q) {
      lights.forEach((l, i) => (l.intensity = 620 * (1 + 0.25 * Math.sin(t * 0.05 + i * 3))));
      string.update(t, q.shock);
      bunch.update(t, q.shock);
      fans.update(t, q.shock, q.look);
      ride.update(t, q.shock);
      game.update(t, q.shock);
      big.update(t, q.shock);
      train.update(t);
    },
  };
}

/** New ones are dropped off. */
const fromAbove = (o: StageObject) => (1 - o.age / GROW) ** 1.5 * 720;

/** A horse that has come off its carousel, pole and all. */
function loose(s: Shared): Prop<StageObject> {
  const object = new Group(),
    body = new Group(),
    m = stock(s);
  const q = new Mesh(
    s.once('horseNear', () => join([part('horse'), brass(-68, 78)])),
    m,
  );
  q.castShadow = q.receiveShadow = true;
  body.add(q);
  object.add(body);
  return {
    object,
    update(o, t) {
      body.position.y = 64 + fromAbove(o);
      const right = o.spec.x > 0 ? -1 : 1;
      body.scale.set(right * 0.95, 0.95, 0.95);
      // it still thinks that it is going round
      body.rotation.z = -o.rot + (o.by === null && o.hot === null ? Math.sin(t * 0.07) * 0.06 : 0);
    },
  };
}

function snack(s: Shared): Prop<StageObject> {
  const object = new Group(),
    turn = new Group(),
    m = stock(s),
    pot = new Mesh(s.once('tub', tub), m),
    food = new Mesh(
      s.once('popcorn', () => part('popcorn')),
      m,
    );
  for (const q of [pot, food]) q.castShadow = q.receiveShadow = true;
  turn.add(pot, food);
  object.add(turn);
  return {
    object,
    update(o, t) {
      turn.position.y = 60 + fromAbove(o);
      turn.rotation.z = -o.rot;
      food.position.y = Math.sin(t * 0.09) * 1.4;
    },
  };
}

/** Pop goes the weasel. */
function jack(s: Shared): Prop<Hazard> {
  const object = new Group(),
    m = stuff(s, { emissive: '#1a0c08' }),
    HALF = 82,
    lids = both((q) => {
      const lid = new Group(),
        door = new Mesh(
          s.once('lid' + q, () =>
            join([
              ...range(4, (i) =>
                slab(HALF / 4 - 0.6, 7, 118, 'lacquer', i % 2 ? CREAM : RED, 0.12, 2).translate(
                  -q * (i + 0.5) * (HALF / 4),
                  0,
                  0,
                ),
              ),
              rod(4, 4, 122, 'steel', BRASS, 0, 8).rotateX(Math.PI / 2),
            ]),
          ),
          m,
        );
      door.castShadow = true;
      lid.add(door);
      lid.position.set(q * HALF, 4, 26);
      object.add(lid);
      return { lid, q };
    }),
    pit = new Mesh(
      new PlaneGeometry(HALF * 2, 118).rotateX(-Math.PI / 2).translate(0, 1.6, 26),
      new MeshBasicMaterial({ color: '#0a0204' }),
    ),
    coil = new Mesh(
      s.once('coil', () => spring(100, 27, 7, 5)),
      m,
    ),
    head = new Mesh(
      s.once('jack', () => part('jack')),
      m,
    ),
    /** Turns while the tune plays. */
    crank = new Mesh(
      s.once('crank', () =>
        join([
          rod(5, 5, 46, 'steel', BRASS, 0, 8).rotateX(Math.PI / 2),
          slab(9, 44, 7, 'steel', BRASS, 0, 2).translate(0, 20, 24),
          rod(7, 7, 30, 'paint', RED, 0, 10)
            .rotateX(Math.PI / 2)
            .translate(0, 40, 38),
        ]),
      ),
      m,
    ),
    heat = { value: 0 },
    mark = new Mesh(
      new PlaneGeometry(HALF * 2 + 70, 190).rotateX(-Math.PI / 2).translate(0, 2.6, 26),
      new ShaderMaterial({
        ...see(true),
        uniforms: { time: s.time, heat },
        vertexShader: `varying vec2 q; void main(){ q = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
        // light that gets out round the lid
        fragmentShader: `uniform float time, heat; varying vec2 q;
          void main(){ vec2 a = abs(q) - vec2(.68, .6); float d = length(max(a, 0.)) + min(max(a.x, a.y), 0.);
          float run = step(.0, sin((q.x + q.y) * 16. + time * 9.));
          gl_FragColor = vec4(mix(vec3(2.2, .1, .05), vec3(2., 1.4, .2), run) * heat * (smoothstep(.09, .0, abs(d)) + .35 * smoothstep(.34, .0, d) * step(0., d)), 1.); }`,
      }),
    );
  mark.renderOrder = 1;
  head.castShadow = coil.castShadow = true;
  head.scale.setScalar(0.86);
  crank.position.set(0, 10, 92);
  object.add(pit, coil, head, crank, mark);
  let up = 0,
    v = 0,
    open = 0;
  return {
    object,
    update(h, t) {
      const warn = h.st === 'warn',
        on = h.st === 'on',
        near = warn ? 1 - h.t / h.spec.warn : 0,
        after = h.st === 'rest' ? h.spec.rest - h.t : 0,
        goal = on ? 1 : h.st === 'rest' && after < 46 ? 0.72 : 0;
      // it overshoots, as springs do
      v = (v + (goal - up) * (on ? 0.34 : 0.12)) * (on ? 0.72 : 0.7);
      up = Math.max(0, up + v);
      open += ((up > 0.04 || on ? 1 : near > 0.7 ? 0.09 + 0.05 * Math.sin(t * 1.9) : 0) - open) * 0.4;
      heat.value += ((on ? 1 : warn ? 0.35 + 0.65 * near : 0) - heat.value) * 0.2;
      for (const { lid, q } of lids) lid.rotation.z = -q * open * 2.3;
      const y = up * 176;
      pit.visible = open > 0.02;
      coil.visible = head.visible = up > 0.03;
      coil.scale.set(1, Math.max(0.01, y / 100), 1);
      coil.position.set(0, 0, 26);
      head.position.set(Math.sin(t * 0.7) * 9 * up, y, 26);
      head.rotation.z = Math.sin(t * 0.55) * 0.22 * up;
      crank.visible = mark.visible = heat.value > 0.02;
      crank.rotation.z = -near * TAU * 3.5;
    },
  };
}

/** Whack-a-mole, from the mole's point of view. */
function whack(s: Shared): Prop<Hazard> {
  const object = new Group(),
    LONG = 590,
    m = stuff(s, { emissive: '#160a06' }),
    arm = new Group(),
    tool = new Mesh(
      s.once('mallet', () => mallet(LONG, 98, 150)),
      m,
    ),
    fist = new Mesh(
      s.once('glove', () => glove(7)),
      m,
    ),
    aim = { value: 0 },
    hit = { value: 0 };
  tool.castShadow = fist.castShadow = true;
  fist.position.z = 30;
  arm.add(tool, fist);
  const mark = new Mesh(
    new CircleGeometry(1, 40).rotateX(-Math.PI / 2).scale(124, 1, 96),
    new ShaderMaterial({
      ...see(false),
      uniforms: { time: s.time, aim, hit },
      vertexShader: `varying vec2 q; void main(){ q = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
      // a target, in its shadow
      fragmentShader: `uniform float time, aim, hit; varying vec2 q;
        void main(){ float r = length(q), a = atan(q.y, q.x);
          float ring = smoothstep(.1, .05, abs(r - .88)) * step(-.2, sin(a * 12. - time * 6.)) + smoothstep(.08, .04, abs(r - .55)) + smoothstep(.2, .15, r);
          float dark = smoothstep(1., .5, r) * aim * .8;
          vec3 c = mix(vec3(2.2, 1.9, 1.5), vec3(2.4, 1.5, .1), step(.7, r)) * ring * smoothstep(.0, .2, aim) * (.8 + .2 * sin(time * 30.)) + vec3(2.4, 1.4, .5) * hit * smoothstep(1., .2, r);
          gl_FragColor = vec4(c, dark); }`,
    }),
  );
  mark.position.y = 3;
  mark.renderOrder = 2;
  arm.position.z = 10 - LONG;
  object.add(mark, arm);
  let y = -700,
    tip = 0.4;
  return {
    object,
    update(h, t) {
      const warn = h.st === 'warn',
        on = h.st === 'on',
        near = warn ? 1 - h.t / h.spec.warn : 0,
        after = h.st === 'rest' ? h.spec.rest - h.t : 999;
      aim.value = warn ? near : on ? 1 : aim.value * 0.88;
      hit.value = on ? 1 : hit.value * 0.86;
      if (on) {
        y += (78 - y) * 0.8;
        tip += (0 - tip) * 0.75;
      } else if (warn) {
        y += (150 - y) * 0.11;
        // two practice swings, and then it is raised for the real one
        const swing = near < 0.72 ? 0.75 - 0.2 * Math.sin(near * 26) : 1.15;
        tip += (swing - tip) * 0.16;
      } else {
        if (after > 22) y += (-760 - y) * 0.06;
        tip += ((after > 12 ? 0.5 : 0) - tip) * 0.1;
      }
      arm.position.y = y;
      arm.position.x = warn ? Math.sin(t * 1.7) * 3 * near : 0;
      arm.rotation.x = -tip;
      arm.visible = y > -600;
      object.visible = aim.value > 0.01 || arm.visible;
    },
  };
}

/** The way out: a clown as tall as a house. His nose honks and his eyes jump out when someone lands on him. */
function wall(s: Shared): Prop<Wall> {
  const object = new Group(),
    body = new Group(),
    m = stock(s),
    MID = -112,
    X = 6;
  const add = (g: BufferGeometry) => {
    const q = new Mesh(g, m);
    q.receiveShadow = true;
    body.add(q);
    return q;
  };
  add(
    s.once('clown', () =>
      part('clown')
        .rotateY(-Math.PI / 2)
        .translate(X, 0, MID),
    ),
  );
  add(
    s.once('clownBack', () =>
      join([
        // boards behind him, a bow tie, a hat and what props him up
        ...range(6, (i) =>
          slab(20, 440, 70, 'beam', i % 2 ? MINT : CREAM, 0.1, 4).translate(X + 72, 220, MID - 185 + i * 74),
        ),
        ...both((q) => [
          slab(26, 90, 100, 'cloth', ORANGE, 0.15, 12)
            .rotateX(q * 0.25)
            .translate(X + 2, 26, MID + q * 66),
          slab(16, 460, 16, 'wood', '#8a5a3a', 0, 3)
            .rotateZ(0.42)
            .translate(X + 170, 200, MID + q * 130),
        ]),
        of(new SphereGeometry(28, 16, 12).translate(X - 4, 28, MID), 'cloth', RED, 0.1),
        ...[
          striped(
            [
              [96, 0],
              [60, 90],
              [0, 210],
            ],
            'paint',
            [RED, CREAM, MINT, CREAM],
            12,
            0.08,
            3,
          )
            .rotateX(-0.2)
            .translate(X + 34, 430, MID),
          of(new SphereGeometry(30, 14, 10).translate(X + 34, 636, MID - 42), 'cloth', '#f0c860'),
        ],
      ]),
    ),
  );
  body.add(shade(box(60, 440, 400).translate(X + 44, 220, MID)));
  const nose = add(s.once('nose', () => of(new SphereGeometry(48, 26, 20), 'paint', '#e01420', 0.04)));
  nose.position.set(X - 48, 214, MID);
  const eyes = both((q) => {
    const eye = add(
        s.once('ball', () =>
          join([
            of(new SphereGeometry(34, 22, 16), 'steel', '#f2e8d2', 0.08),
            of(new SphereGeometry(17, 16, 12).scale(0.6, 1, 1).translate(-27, 0, 0), 'steel', '#2a8ac0'),
            of(new SphereGeometry(8, 12, 10).scale(0.6, 1, 1).translate(-35, 0, 0), 'steel', '#0a0506'),
          ]),
        ),
      ),
      coil = add(s.once('stalk', () => spring(100, 11, 7, 3.4).rotateZ(Math.PI / 2)));
    return { eye, coil, z: MID + q * 66, q };
  });
  const show = smears(s, body, X - 30);
  object.add(body);
  let seen = 0,
    out = 0,
    v = 0;
  return {
    object,
    update(w, t) {
      const shock = show(w);
      if (w.hits > seen) v = 0.42;
      seen = w.hits;
      v = (v - out * 0.045) * 0.93;
      out += v;
      body.position.x = shock * (7 + 6 * Math.sin(t * 2.6));
      nose.scale.set(1 - 0.6 * shock, 1 + 0.3 * shock, 1 + 0.3 * shock);
      nose.position.x = X - 48 + 26 * shock;
      for (const { eye, coil, z, q } of eyes) {
        const far = Math.max(0, out) * (92 + q * 14),
          drop = far * 0.35 + Math.sin(t * 0.5 + q) * far * 0.08;
        eye.position.set(X - 26 - far, 290 - drop, z);
        eye.rotation.set(0, 0.35 + Math.sin(t * 0.021) * 0.3 * (1 - out), Math.max(-0.4, out * 0.6));
        coil.visible = far > 4;
        coil.position.set(X, 290, z);
        coil.scale.set(Math.max(0.01, far / 100), 1, 1);
        coil.rotation.z = Math.atan2(drop, far + 20);
      }
    },
  };
}

/** One claw. Its fingers shut round what is about 95 below it. */
function claw(s: Shared) {
  const object = new Group(),
    m = s.once('chrome', () => stuff(s, { emissive: '#120c0a' })),
    fingers = range(4, (i) => {
      const at = new Group(),
        f = new Mesh(
          s.once('talon', () => talon(0.86)),
          m,
        );
      f.castShadow = true;
      at.rotation.y = (i / 4) * TAU + 0.6;
      f.position.x = 34;
      at.add(f);
      object.add(at);
      return f;
    }),
    head = new Mesh(s.once('winch', winch), m);
  head.castShadow = true;
  object.add(head);
  return {
    object,
    /** 0 is wide open. */
    grip(k: number) {
      for (const f of fingers) f.rotation.z = 0.75 - k * 0.8;
    },
  };
}
/** The claw machine that everyone has been standing in. */
function finisher(s: Shared): Prop<Feast> {
  const object = new Group(),
    [a, b] = [claw(s), claw(s)];
  object.add(a.object, b.object);
  const OVER = 98,
    TOP = 900;
  let near = 0;
  return {
    object,
    update({ sim, own, foe, part, n: at }, t) {
      const w = sim.f[sim.winner],
        v = sim.f[sim.winner ? 0 : 1],
        n = part === 'scene' ? at : 0,
        { chest, head, k1, k2 } = foe.j;
      near += ((part === 'offer' ? 1 : 0) - near) * 0.08;
      object.visible = part === 'scene' || near > 0.01;
      b.object.visible = part === 'scene' && n > P.thump;
      if (part !== 'scene') {
        // while it is on offer, it hangs open over the loser
        a.object.position.set(v.x + Math.sin(t * 0.04) * 26, 470 + TOP * (1 - near), -50);
        a.object.rotation.set(0, t * 0.01, Math.sin(t * 0.05) * 0.04);
        a.grip(0.1 + 0.08 * Math.sin(t * 0.2));
        return;
      }
      a.object.rotation.set(0, 0, 0);
      const go = (c: typeof a, x: number, y: number, up: number, grip: number) => {
        c.object.position.set(x, y + OVER + TOP * up, 0);
        c.grip(grip);
      };
      if (n < P.land + 8) {
        // down over the head, up with them, and open for no reason at all
        const slip = smooth((n - P.slip + 3) / 5),
          on = smooth((n - P.grab + 4) / 5) * (1 - slip);
        go(
          a,
          n < P.slip ? chest.x : a.object.position.x,
          n < P.slip ? -head.y - 34 : a.object.position.y - OVER,
          n < P.slip ? 1 - smooth((n - P.hit - 4) / (P.grab - P.hit - 8)) : 0,
          on * 0.92,
        );
        a.object.rotation.z = Math.sin(t * 0.3) * 0.05 * on;
        return;
      }
      if (n <= P.kill) {
        // the thump makes it think again
        const down = smooth((n - P.thump - 8) / (P.both - P.thump - 12)),
          on = smooth((n - P.both + 4) / 5) * 0.95,
          strain = n > P.pull ? Math.sin(t * 2.3) * 3 : 0;
        go(a, chest.x - w.face * 14 + strain, -chest.y, 1 - down, on);
        go(b, (k1.x + k2.x) / 2 - strain, -(k1.y + k2.y) / 2, 1 - down, on);
        return;
      }
      const [top, legs] = halves(own, foe, Math.min(n, P.drop), w.face),
        open = smooth((n - P.drop) / 5),
        off = Math.max(0, n - P.drop - 16) / 40;
      go(a, top.x, top.y, off * off, 0.95 - open * 0.8);
      go(b, legs.x, legs.y, off * off, 0.95 - open * 0.8);
    },
  };
}

const SKY = `
// how high the ground of the moon is
float crust(vec2 p){ float d=1.,k=0.; for(float i=0.;i<3.;i++){ vec2 g=p*(1.7+i*1.5)+i*7.3,c=floor(g); vec2 f=fract(g)-.3-.4*vec2(h(c+i),h(c+3.7)); float r=length(f)/(.16+.2*h(c+9.1)); k+=(smoothstep(.3,1.,r)-smoothstep(.95,1.7,r))*step(.6,h(c+5.))*d*.8; d*=.55; } return k*.5+fbm(p*5.)*.9; }
vec3 sky(vec2 q){
  float t=time*.05, y=q.y+.2;
  // the last of the sunset, with night on top of it
  vec3 c=mix(vec3(.95,.3,.07),vec3(.3,.045,.13),smoothstep(-.04,.13,y));
  c=mix(c,vec3(.06,.025,.125),smoothstep(.06,.3,y)); c=mix(c,vec3(.012,.03,.075),smoothstep(.26,.8,y));
  vec2 sg=q*46.,sc=floor(sg); float star=h(sc+2.3); c+=vec3(.9,.85,1.)*step(.93,star)*smoothstep(.09,.0,length(fract(sg)-.5+.6*(vec2(h(sc),h(sc+4.))-.5)))*(.5+.5*sin(time*(1.+star*3.)+star*90.))*smoothstep(.16,.5,y)*.8;
  // a lollipop, licked for a very long time
  vec2 o=q-vec2(-.4,.015); float d=length(o), a=atan(o.y,o.x), w=sin(a*3.+log(d+.05)*7.-time*.22);
  float edge=smoothstep(-.5,.5,w);
  c=mix(c,mix(vec3(.62,.1,.12),vec3(.03,.2,.24),smoothstep(.0,.6,y)),edge*.3*smoothstep(1.3,.15,d));
  c=mix(c,pal(d*1.3-t*1.5)*vec3(1.,.75,.7),trip*.35*edge);
  // the moon has come as a clown
  float R=.185+.012*shock; vec2 m=o/R; m*=rot(.12*sin(time*.6)+.1*shock*sin(time*24.)); float r=length(m);
  c+=vec3(1.,.5,.2)*.13/(.22+max(0.,r-1.)*1.7)*(1.-smoothstep(1.,.98,r));
  // hair, in wisps
  vec2 hp=vec2(abs(m.x)-1.12,m.y-.12); float wisp=fbm(m*3.2+fbm(m*3.+time*.06+sign(m.x)*5.)*2.4);
  float hair=smoothstep(.72,.3,length(hp*vec2(1.5,.86))+wisp*.55-.2); c=mix(c,mix(vec3(.2,.03,.02),vec3(1.,.36,.05),smoothstep(.3,.75,wisp)*(.55+.45*smoothstep(1.1,-.4,hp.x))),hair);
  float in_=smoothstep(1.01,.985,r);
  if(r<1.02){
    // it is a ball of rock, lit by the sunset from below and by the fair
    vec3 N=vec3(m,sqrt(max(0.,1.-r*r))); vec2 p=m*(1.+.22*r*r); float ax=abs(p.x);
    float H=crust(p), k=.025; vec2 G=vec2(crust(p+vec2(k,0.))-H,crust(p+vec2(0.,k))-H)/k;
    // a grin, which drops open
    vec2 g=vec2(p.x,p.y+.4-p.x*p.x*.55+.1*shock); float open=.15+.2*shock+.03*sin(time*1.7), lips=length(g/vec2(.7,open+.1)), gap=length(g/vec2(.58,open));
    vec2 e=vec2(ax-.36,p.y-.26); float lid=max(.06,1.-blink), ball=length(e/vec2(.2,.24*lid)), n0=length(p-vec2(0.,.02));
    // sockets, cheeks, lips and nose stand out from it
    G*=smoothstep(.12,.3,n0)*smoothstep(.9,1.1,ball)*.16; G+=e*vec2(sign(p.x),1.)*5.*smoothstep(.42,.24,length(e*vec2(1.1,.9)));
    vec2 ch=vec2(ax-.62,p.y+.12); G-=ch*vec2(sign(p.x),1.)*4.*smoothstep(.34,.1,length(ch))*1.2;
    N=normalize(N-vec3(G,0.)*.42); if(n0<.17) N=normalize(vec3((p-vec2(0.,.02))/.17,.45));
    float lit=max(0.,dot(N,normalize(vec3(.72,-.4,.42)))), cold=max(0.,dot(N,normalize(vec3(-.8,.5,.25))));
    // greasepaint, worn off the high places
    float worn=smoothstep(.62,.8,fbm(p*7.+2.)+.12*H);
    vec3 rock=vec3(.5,.42,.36)*(.65+.5*fbm(p*9.)), f=mix(vec3(.95,.87,.74),rock,worn);
    f=mix(f,vec3(.82,.16,.16),smoothstep(.27,.12,length(ch))*.8*(1.-worn));
    f=mix(f,vec3(.05,.24,.4),smoothstep(.03,-.03,abs(e.x)/.16+abs(e.y)/.52-1.)*(1.-worn*.8));
    f=mix(f,vec3(.62,.02,.04),smoothstep(1.05,.97,lips)*(1.-worn*.6)); f=mix(f,vec3(.75,.03,.04),smoothstep(.175,.16,n0));
    vec3 s=f*(vec3(1.12,.66,.38)*lit+vec3(.1,.17,.36)*cold+vec3(.07,.035,.07));
    s+=vec3(1.,.8,.6)*pow(lit,24.)*(smoothstep(.175,.16,n0)*.8+smoothstep(1.05,.97,lips)*.25);
    // wet eyes, deep in their sockets
    vec3 white=mix(vec3(.95,.85,.68),vec3(.75,.1,.08),smoothstep(.5,1.05,ball)*.8+smoothstep(.6,.75,fbm(e*26.))*.4)*(.35+.75*smoothstep(1.2,.1,length((e-vec2(.04,-.06))/vec2(.2,.24))));
    vec2 pu=vec2(p.x-sign(p.x)*.36,p.y-.26)-look*vec2(.09,.08); float iris=length(pu)/(.1+.02*shock);
    white=mix(white,mix(vec3(1.,.62,.08),vec3(.5,.08,.02),iris)*(.6+.6*fbm(vec2(atan(pu.y,pu.x)*5.,iris*2.))),smoothstep(1.05,.95,iris)); white=mix(white,vec3(.01,.0,.01),smoothstep(.55,.45,iris-.3*shock));
    white+=vec3(1.)*smoothstep(.034,.018,length(pu-vec2(-.03,.035)));
    s=mix(s,white,smoothstep(1.03,.96,ball)); s*=1.-.75*smoothstep(.16,.0,abs(ball-1.04));
    // teeth in the dark, and something burning far down
    vec3 maw=mix(vec3(.05,.0,.01),vec3(.7,.14,.03),smoothstep(.9,.1,length(g/vec2(.45,open*.8)))*(.3+.7*shock));
    float tx=g.x*9.4, ty=g.y/open, tooth=1.-pow(abs(fract(tx)-.5)*2.,4.), top=smoothstep(.12+.12*h(vec2(floor(tx),1.)),.26,ty)*tooth, low=smoothstep(-.5+.14*h(vec2(floor(tx),2.)),-.66,ty)*tooth;
    maw=mix(maw,vec3(.86,.72,.42)*(.35+.65*tooth)*(.45+.55*smoothstep(1.,.3,abs(ty))),max(top,low)); s=mix(s,maw,smoothstep(1.03,.96,gap));
    // it weeps for the losers
    float run=smoothstep(.075,.05,abs(ax-.36+.03*sin(p.y*9.)))*smoothstep(.12-gore*1.25,.14-gore*1.25,p.y)*step(p.y,.1)*step(.02,gore); s=mix(s,vec3(.42,.0,.02)*(.6+lit),run);
    c=mix(c,s,in_);
  }
  // candyfloss, lit from below
  float k2=fbm(vec2(q.x*1.5+t*1.6,q.y*3.6)+fbm(q*2.4-t)*1.2), fl=smoothstep(.48,.8,k2);
  vec3 floss=mix(vec3(.13,.04,.14),vec3(1.,.38,.2),smoothstep(.55,.92,k2)*smoothstep(.5,-.05,y)); c=mix(c,floss,fl*.75*(1.-in_*.8));
  c=mix(c,vec3(.7,.04,.08),gore*.16*smoothstep(.5,.0,y));
  c+=vec3(.5,.3,.2)*shock*shock*fl*.4;
  return c;
}
`;

export const carnival: Backdrop = {
  sky: SKY,
  skyHeight: 0.235,
  fog: { color: FOG, density: 0.00016 },
  damp: 0.3,
  light: {
    key: ['#ffe4c8', 1.75],
    back: ['#ff8a3c', 3.7],
    ambient: ['#6a62b0', '#54201c', 0.62],
    around: {
      below: [0.12, 0.05, 0.05],
      above: [0.07, 0.1, 0.24],
      back: [2.5, 0.95, 0.34],
      front: [1.5, 1.1, 0.8],
    },
    drawn: { shade: [0.4, 0.24, 0.34], bounce: [0.8, 0.5, 0.4], rim: [1, 0.72, 0.4] },
  },
  build,
  objects: { horse: loose, popcorn: snack },
  hazards: { jack, mallet: whack },
  wall,
  finisher,
};
