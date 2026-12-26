// The blood lake: a stone causeway in front of a giant eye, with an avenue of gates standing in the water.
import {
  BufferGeometry,
  CatmullRomCurve3,
  CircleGeometry,
  Color,
  CylinderGeometry,
  DoubleSide,
  DynamicDrawUsage,
  Group,
  IcosahedronGeometry,
  InstancedMesh,
  LatheGeometry,
  Matrix4,
  type Material,
  Mesh,
  MeshBasicMaterial,
  Object3D,
  PlaneGeometry,
  PointLight,
  ShaderMaterial,
  Shape,
  SphereGeometry,
  TorusGeometry,
  TubeGeometry,
  Vector2,
} from 'three';
import { GROW, type Hazard, type StageObject, type Wall } from './arena.ts';
import type { Backdrop, Prop, Scenery } from './backdrops.ts';
import { eater, eyeball, jaws } from './maw.ts';
import {
  fireMaterial,
  haloMaterial,
  mistMaterial,
  NOISE,
  paperMaterial,
  paving,
  rand as r,
  see,
  shaftMaterial,
  v3,
  waterMaterial,
  type Shared,
} from './world/materials.ts';
import {
  both,
  boulderShape,
  copy,
  front,
  girth,
  hewn,
  join,
  knuckle,
  plate,
  rod,
  rope,
  skull,
  slab,
  turned,
  tusk,
} from './world/relics.ts';
import { floorMaterial } from './world/floor.ts';
import { at, box, merge, put, shade, smears, spread } from './world/shapes.ts';
import { of, stuff, type Kind } from './world/stuff.ts';

const FOG = '#33091f';
/** Top of the water, below the causeway, and how far spilled blood raises it. */
const WATER = -46,
  RISE = 38;

/** What everything here that is not a drawing or a light is made of. */
const relic = (s: Shared) => s.once('relic', () => stuff(s));
/** The same, for what stands far off. */
const remote = (s: Shared) => s.once('remote', () => stuff(s, {}, { far: true }));
/** The same, for what is so thin that both its sides show. */
const sheet = (s: Shared) => s.once('sheet', () => stuff(s, { side: DoubleSide }));

const RED = '#8a1018',
  BLACK = '#2a1f2b',
  IRON = '#4a4048';

/** Part of a beam that curves up at its ends, from x = a to b. `top` gives its height. */
const curved = (a: number, b: number, h: number, deep: number, color: string, top: (x: number) => number) => {
  const q = new Shape(),
    n = 8,
    xs = Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n);
  q.moveTo(a, top(a));
  for (const x of xs) q.lineTo(x, top(x));
  for (const x of xs.reverse()) q.lineTo(x, top(x) - h);
  return plate(q, deep, 'beam', color, 0, Math.min(3, h / 8));
};

/** A gate 1000 units tall. */
function gateGeometry() {
  const beam = (w: number, y: number, h: number, rise: number, deep: number, color: string) =>
    curved(-w, w, h, deep, color, (x) => y - rise * 0.3 + rise * 1.3 * (x / w) ** 2);
  return join([
    ...both((s) => [
      ...[
        [0, 'lacquer', RED, 38, 50, 960],
        // iron bands
        [-300, 'iron', IRON, 51, 52, 34],
        [150, 'iron', IRON, 46, 47, 26],
      ].map(([y, kind, c, a, b, h]) =>
        rod(+a, +b, +h, kind as Kind, c as string, 0, 28)
          .translate(0, +y, 0)
          .rotateZ(s * 0.045)
          .translate(s * 360, 470, 0),
      ),
      turned(
        [
          [0, 74],
          [54, 72],
          [62, 62],
          [68, 44],
          [70, 8],
          [84, 0],
          [90, -40],
          [0, -40],
        ],
        'stone',
        '#5b5058',
      ).translate(s * 382, 0, 0),
      // wedges that hold the cross beam
      slab(90, 26, 62, 'wood', BLACK).translate(s * 352, 760, 0),
    ]),
    beam(640, 985, 40, 62, 120, BLACK),
    beam(612, 942, 26, 54, 98, RED),
    beam(585, 912, 44, 40, 84, RED),
    slab(960, 62, 46, 'beam', RED, 0, 5).translate(0, 720, 0),
    slab(84, 150, 30, 'iron', IRON, 0, 6).translate(0, 818, 14),
    slab(62, 126, 36, 'wood', BLACK, 0, 3).translate(0, 818, 16),
  ]);
}

/** A leaning tower of `n` floors, and its lit windows. */
function pagoda(n: number, w: number, seed: number) {
  const walls: BufferGeometry[] = [],
    lit: BufferGeometry[] = [],
    glow: BufferGeometry[] = [],
    ROOF = '#3a3444',
    WALL = '#5a4a52';
  let y = 0;
  for (let i = 0; i < n; i++) {
    const k = 1 - i / (n + 1.6),
      a = w * k,
      h = 95 * k + 45;
    walls.push(of(box(a * 0.72, h, a * 0.72).translate(0, y + h / 2, 0), 'stone', WALL));
    // posts at the corners, a balcony, and the ends of the rafters
    for (const [q, z] of [
      [-1, 1],
      [1, 1],
      [-1, -1],
      [1, -1],
    ])
      walls.push(
        of(box(a * 0.06, h, a * 0.06).translate(q * a * 0.36, y + h / 2, z * a * 0.36), 'lacquer', '#5c141a'),
      );
    walls.push(of(box(a * 0.86, 7, a * 0.86).translate(0, y + 6, 0), 'beam', '#4a1418'));
    if (i) walls.push(of(box(a * 0.84, 5, a * 0.84).translate(0, y + h * 0.27, 0), 'beam', '#5c141a'));
    for (let j = -3; j <= 3; j++)
      walls.push(
        of(box(a * 0.04, 9, a * 0.2).translate(j * a * 0.16, y + h + 13, a * 0.44), 'plank', '#3a1a1c'),
      );
    const eave = [
      [a * 0.86, h + 26],
      [a * 0.6, h + 8],
      [a * 0.36, h + 22],
      [a * 0.2, h + 62 * k],
    ].map(([q, v]) => new Vector2(q, v));
    walls.push(
      of(
        new LatheGeometry(eave, 4)
          .toNonIndexed()
          .rotateY(Math.PI / 4)
          .translate(0, y, 0),
        'stone',
        ROOF,
      ),
    );
    // ridges that run down to the corners and turn up at the tips
    for (let q = 0; q < 4; q++)
      walls.push(
        of(
          new TubeGeometry(
            new CatmullRomCurve3([
              v3(a * 0.2, h + 62 * k + 3, 0),
              v3(a * 0.38, h + 24, 0),
              v3(a * 0.62, h + 12, 0),
              v3(a * 0.88, h + 30, 0),
              v3(a * 0.97, h + 52, 0),
            ]),
            7,
            5,
            4,
          )
            .rotateY(Math.PI / 4 + (q * Math.PI) / 2)
            .translate(0, y, 0),
          'stone',
          ROOF,
        ),
      );
    for (let j = -1; j <= 1; j++)
      if (r(seed + i * 7 + j) > 0.3) {
        const x = j * a * 0.21,
          up = y + h * 0.54;
        lit.push(new PlaneGeometry(a * 0.135, h * 0.46).translate(x, up, a * 0.366));
        glow.push(new PlaneGeometry(a * 0.62, h * 1.5).translate(x, up, a * 0.4));
        // a frame around it
        for (const q of [-1, 1])
          walls.push(
            of(box(a * 0.02, h * 0.52, 8).translate(x + q * a * 0.076, up, a * 0.366), 'lacquer', '#5c141a'),
            of(box(a * 0.17, 6, 10).translate(x, up + q * h * 0.25, a * 0.366), 'lacquer', '#5c141a'),
          );
      }
    y += h + 22 * k;
  }
  walls.push(rod(3, 7, 170, 'iron', IRON, 0, 6).translate(0, y + 70, 0));
  for (let i = 0; i < 4; i++)
    walls.push(
      of(
        new TorusGeometry(13 - i * 2, 2.5, 5, 12).rotateX(Math.PI / 2).translate(0, y + 40 + i * 20, 0),
        'iron',
        IRON,
      ),
    );
  return { walls: join(walls), lit: merge(lit), glow: merge(glow) };
}

/** A folded paper charm, hanging down from y = 0, old and spattered. */
function charm() {
  return join(
    [0, 1, 2].map((i) => {
      const g = new PlaneGeometry(13, 17, 3, 3),
        p = g.attributes.position;
      for (let k = 0; k < p.count; k++)
        p.setZ(k, Math.sin(p.getX(k) * 0.35 + i) * 1.6 + Math.cos(p.getY(k) * 0.3 + i * 2) * 1.1);
      g.computeVertexNormals();
      return of(
        at(g, (i % 2 ? 5 : -4) + i, -9 - i * 14, i % 2 ? 2 : 0, 0, i % 2 ? 0.5 : -0.4),
        'cloth',
        '#d9ccb4',
        0.3,
      );
    }),
  );
}
/** Skulls, near and far. */
const heads = (s: Shared) => s.once('skull', () => skull(4.2));
const farHeads = (s: Shared) => s.once('skullFar', () => skull(7));

function build(s: Shared): Scenery {
  const root = new Group(),
    made = relic(s),
    glow = new MeshBasicMaterial({ color: new Color(2.2, 0.16, 0.1) });
  const add = (o: Object3D) => (root.add(o), o),
    shafts: Object3D[] = [],
    /** Would be lost in the reflection. */
    small: Object3D[] = [];

  // the causeway
  const W = 5200,
    BACK = -430,
    FRONT = 760,
    deck = new PlaneGeometry(W, FRONT - BACK, 1, 1);
  deck.rotateX(-Math.PI / 2).translate(0, 0, (FRONT + BACK) / 2);
  const p = deck.attributes.position,
    uv = deck.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 760, p.getZ(i) / 760);
  const floor = new Mesh(deck, floorMaterial(s, s.once('paving', paving), 0.8, '#ff8fb4', '#6b6068'));
  floor.receiveShadow = true;
  floor.renderOrder = 0.25; // after all that stands on it
  add(floor);
  // broken edging stones along the back, and a drop to the water
  const kerbs: Matrix4[][] = [[], [], []];
  for (let x = -W / 2, i = 0; x < W / 2; i++) {
    const w = 0.8 + r(i) * 0.5;
    if (r(i + 40) > 0.1)
      kerbs[i % 3].push(
        put(x + 55 * w, 2 - r(i + 9) * 16, BACK - 8, w, (r(i + 3) - 0.5) * 0.16, (r(i + 5) - 0.5) * 0.1),
      );
    // rubble that has come off them
    if (r(i + 70) > 0.35)
      kerbs[(i + 1) % 3].push(
        put(
          x + r(i + 71) * 90,
          2,
          BACK + 34 + r(i + 72) * 40,
          0.1 + r(i + 73) * 0.17,
          r(i) * 6,
          r(i + 1) * 6,
          r(i + 2) * 6,
        ),
      );
    x += 112 * w;
  }
  kerbs.forEach((k, i) =>
    small.push(add(spread(hewn(i + 1, '#6d636c', 20).scale(1.06, 0.62, 0.66), made, k))),
  );

  // the lake
  const water = new Mesh(new PlaneGeometry(26000, 13000).rotateX(-Math.PI / 2), waterMaterial(s));
  water.position.set(0, WATER, BACK - 6500);
  add(water);
  water.renderOrder = 0.5;

  // an avenue of gates leading to the eye
  const gate = gateGeometry();
  const avenue = add(
    spread(gate, remote(s), [
      put(0, WATER, -1250, 1.12),
      put(0, WATER, -2500, 1.22, 0.02),
      put(0, WATER, -4100, 1.35, -0.02),
      put(-2150, WATER - 60, -2700, 0.9, 0.35, 0.09),
      put(2350, WATER - 90, -3000, 0.95, -0.3, -0.12),
    ]),
  );
  avenue.renderOrder = 0.3;
  // drowned towers
  const towers = [0, 1, 2].map((i) => pagoda(4 + i, 330, i * 13)),
    win = paperMaterial(s, '#ff9a48', 2.6, true),
    shine = haloMaterial('#ff5a2c', 0.16);
  towers.forEach(({ walls, lit, glow }, k) => {
    const w: Matrix4[] = [];
    for (let i = k; i < 15; i += 3) {
      const side = i % 2 ? 1 : -1;
      w.push(
        put(
          side * (1250 + i * 230 + r(i) * 260),
          WATER - r(i + 2) * 120,
          -2300 - r(i + 5) * 2700,
          1.15 + r(i + 8) * 0.7,
          (r(i) - 0.5) * 0.5,
          (r(i + 1) - 0.5) * 0.17,
        ),
      );
    }
    // from near to far, so that little is painted over
    add(spread(walls, remote(s), w)).renderOrder = 0.4;
    add(spread(lit, win, w));
    const around = add(spread(glow, shine, w));
    around.renderOrder = 0.95;
    small.push(around);
  });
  // the ribs of something enormous
  const ribs = [-1, 1].flatMap((side) =>
    [0, 1, 2, 3, 4].map((i) => {
      const k = 1 - Math.abs(i - 1.6) * 0.13;
      return tusk(
        [
          v3(0, -80, 0),
          v3(side * 210 * k, 230 * k, 10),
          v3(side * 200 * k, 520 * k, 20),
          v3(-side * 10, 720 * k, 36),
          v3(-side * 190 * k, 740 * k, 44),
        ].map((q) => q.add(v3(side * (1010 + i * 50), WATER, -760 - i * 235))),
        40 * k,
        34,
        '#a58e70',
        0.12,
      );
    }),
  );
  small.push(add(new Mesh(join(ribs), remote(s))));

  // heads on poles
  const poles: Matrix4[] = [],
    skulls: Matrix4[][] = [[], []];
  for (let i = 0; i < 34; i++) {
    const near = i < 12,
      x = near ? (i - 5.5) * 335 + (r(i) - 0.5) * 120 : (r(i * 3) - 0.5) * 5200,
      z = near ? BACK - 90 - r(i + 7) * 90 : -900 - r(i * 5) * 1500,
      h = 210 + r(i * 7) * 170,
      lean = (r(i + 1) - 0.5) * 0.22;
    if (!near && Math.abs(x) < 560) continue;
    poles.push(put(x, WATER, z, 1, 0, lean).multiply(new Matrix4().makeScale(1, h, 1)));
    skulls[near ? 0 : 1].push(
      put(
        x - Math.sin(lean) * h,
        WATER + h + 22,
        z,
        0.95,
        (r(i + 4) - 0.5) * 1.3,
        lean * 2,
        (r(i + 6) - 0.4) * 0.4,
      ),
    );
  }
  add(spread(rod(3.4, 5.5, 1, 'wood', '#4a3226', 0.3, 9).translate(0, 0.5, 0), made, poles));
  // embers, deep in the sockets
  const stare = merge(both((q) => new SphereGeometry(2.1, 8, 6).translate(q * 10.2, -4, 13.5)));
  [heads(s), farHeads(s)].forEach((g, i) => {
    add(spread(g, i ? remote(s) : made, skulls[i]));
    add(spread(stare, glow, skulls[i]));
  });

  // fire bowls, a low rope with paper charms between them
  const bowlsAt = [-1230, -640, 640, 1230],
    bowls = bowlsAt.map((x) => put(x, 0, BACK + 70));
  add(
    spread(
      join([
        turned(
          [
            [0, 112],
            [22, 113],
            [40, 122],
            [58, 142],
            [67, 164],
            [74, 170],
            [75, 178],
            [69, 181],
            [62, 172],
            [46, 150],
            [0, 146],
          ],
          'iron',
          '#5a4438',
          0.1,
        ),
        of(new TorusGeometry(61, 3.4, 8, 40).rotateX(Math.PI / 2).translate(0, 150, 0), 'steel', '#8a6a48'),
        // coals
        ...Array.from({ length: 26 }, (_, i) => {
          const a = i * 2.4,
            d = Math.sqrt(i / 26) * 52;
          return of(
            new IcosahedronGeometry(9 + r(i) * 6, 0)
              .rotateX(i)
              .rotateY(i * 2)
              .translate(Math.cos(a) * d, 158 + r(i + 5) * 8 - d * 0.05, Math.sin(a) * d),
            'stone',
            '#1a1214',
          );
        }),
        ...[0, 1, 2].flatMap((i) => {
          const a = (i / 3) * Math.PI * 2 + 0.4,
            c = Math.cos(a),
            q = Math.sin(a);
          return [
            // clawed feet
            tusk(
              [
                v3(c * 36, 134, q * 36),
                v3(c * 58, 96, q * 58),
                v3(c * 34, 48, q * 34),
                v3(c * 62, -4, q * 62),
              ],
              10,
              20,
              '#6a5348',
            ),
            of(new SphereGeometry(9, 12, 8).translate(c * 60, 6, q * 60), 'iron', IRON),
          ];
        }),
        of(new TorusGeometry(40, 3.5, 7, 30).rotateX(Math.PI / 2).translate(0, 62, 0), 'iron', IRON),
      ]),
      made,
      bowls,
      true,
    ),
  );
  add(
    spread(
      new CircleGeometry(56, 24).rotateX(-Math.PI / 2).translate(0, 157, 0),
      new MeshBasicMaterial({ color: new Color(2.6, 0.55, 0.08) }),
      bowls,
    ),
  );
  // each fire is three flames deep
  const flames = new InstancedMesh(
    new PlaneGeometry(1, 1).translate(0, 0.42, 0),
    fireMaterial(s),
    bowlsAt.length * 3,
  );
  bowlsAt.forEach((x, i) =>
    [
      [0, 150, 270, 0],
      [-24, 92, 170, 22],
      [28, 84, 140, 30],
    ].forEach(([dx, w, h, dz], k) =>
      flames.setMatrixAt(
        i * 3 + k,
        new Matrix4().makeScale(w, h, w).setPosition(x + dx, 152, BACK + 60 + dz),
      ),
    ),
  );
  flames.frustumCulled = false;
  flames.renderOrder = 2;
  add(flames);
  const lamps = [-640, 640].map((x) => {
    const l = new PointLight('#ff7a30', 1, 1500, 1.1);
    l.position.set(x, 300, BACK + 120);
    add(l);
    return l;
  });
  const lines: BufferGeometry[] = [],
    tags: Matrix4[] = [],
    posts: Matrix4[] = [];
  for (let i = -7; i <= 7; i++) {
    const x = i * 320 + 160;
    posts.push(put(x, 0, BACK + 26));
    const pts = [
      v3(x, 104, 0),
      v3(x + 80, 76, 0),
      v3(x + 160, 68, 0),
      v3(x + 240, 76, 0),
      v3(x + 320, 104, 0),
    ].map((q) => q.setZ(BACK + 26));
    const c = new CatmullRomCurve3(pts);
    lines.push(rope(pts, 9, 14));
    // a knot round each post
    lines.push(
      rope(
        [0, 1, 2, 3, 4, 5].map((k) =>
          v3(x + Math.cos(k * 1.047) * 19, 104 + (k % 2) * 3, BACK + 26 + Math.sin(k * 1.047) * 19),
        ),
        7,
        8,
        '#a8854c',
        true,
      ),
    );
    for (let k = 1; k < 12; k += 3) {
      const a = c.getPoint(k / 12);
      tags.push(put(a.x, a.y - 5, BACK + 30, 1, (r(i * 3 + k) - 0.5) * 0.8, (r(i + k) - 0.5) * 0.2));
    }
  }
  const lineMesh = add(new Mesh(join(lines), made));
  lineMesh.receiveShadow = true;
  small.push(add(spread(charm(), sheet(s), tags)));
  add(
    spread(
      join([
        rod(12, 15, 124, 'lacquer', RED).translate(0, 62, 0),
        turned(
          [
            [0, 138],
            [9, 134],
            [15, 126],
            [16, 118],
            [0, 118],
          ],
          'iron',
          IRON,
          0,
          16,
        ),
        rod(18, 23, 20, 'stone', '#5b5058', 0, 14).translate(0, 10, 0),
      ]),
      made,
      posts,
      true,
    ),
  );

  // paper lanterns adrift on the water
  const N = 26,
    lantern = new InstancedMesh(
      new LatheGeometry(
        [
          [9, -24],
          [15, -22],
          [21, -12],
          [23, 0],
          [21, 12],
          [15, 22],
          [9, 24],
        ].map(([x, y]) => new Vector2(x, y)),
        14,
      ),
      paperMaterial(s, '#ff8a38', 2.4, false),
      N,
    ),
    // what it lights up: the air around it, and the water under it
    aura = new InstancedMesh(
      merge([
        new PlaneGeometry(170, 170).translate(0, 0, 14),
        new PlaneGeometry(300, 520).rotateX(-Math.PI / 2).translate(0, -19, 60),
      ]),
      haloMaterial('#ff6426', 0.42),
      N,
    );
  lantern.instanceMatrix.setUsage(DynamicDrawUsage);
  lantern.frustumCulled = aura.frustumCulled = false;
  aura.instanceMatrix = lantern.instanceMatrix;
  aura.renderOrder = 0.95;
  add(lantern);
  small.push(add(aura));
  // mist lying on the lake, in sheets
  for (const [z, h, a] of [
    [-620, 300, 0.32],
    [-1700, 620, 0.5],
    [-3300, 1100, 0.65],
  ]) {
    const m = new Mesh(new PlaneGeometry(9000, h), mistMaterial(s, '#571030', a));
    m.position.set(0, WATER + h / 2, z);
    m.renderOrder = 1;
    add(m);
  }

  // light from the eye, falling through the gates
  for (const [z, w, k] of [
    [-820, 5200, 0.13],
    [-2100, 9000, 0.2],
  ]) {
    const m = new Mesh(new PlaneGeometry(w, w * 0.5), shaftMaterial(s, s.skyMid, '#ff5a6e', k, 8));
    m.position.set(0, w * 0.2, z);
    m.renderOrder = 1;
    shafts.push(add(m));
  }

  // embers
  const E = 130,
    ember = new InstancedMesh(
      new CircleGeometry(2.1, 6),
      new MeshBasicMaterial({ color: new Color(2.8, 0.75, 0.2) }),
      E,
    );
  ember.instanceMatrix.setUsage(DynamicDrawUsage);
  ember.frustumCulled = false;
  add(ember);

  const M = new Matrix4();
  return {
    object: root,
    unreflected: [floor, water, ember, ...shafts, ...small],
    update(t, p) {
      const high = WATER + RISE * p.spill;
      water.position.y = high;
      lamps.forEach(
        (l, i) => (l.intensity = 620 + 130 * Math.sin(t * 0.31 + i * 2) + 90 * Math.sin(t * 0.83 + i)),
      );
      for (let i = 0; i < N; i++) {
        const x = ((((r(i) * 4600 + t * (0.25 + r(i + 3) * 0.3)) % 4600) + 4600) % 4600) - 2300,
          z = -620 - r(i * 7 + 1) * 1900;
        M.makeRotationZ(Math.sin(t * 0.02 + i) * 0.1).setPosition(
          x,
          high + 20 + Math.sin(t * 0.03 + i * 2) * 5,
          z,
        );
        lantern.setMatrixAt(i, M);
      }
      lantern.instanceMatrix.needsUpdate = true;
      for (let i = 0; i < E; i++) {
        const life = (t * (0.0016 + r(i + 9) * 0.002) + r(i)) % 1,
          k = Math.sin(life * Math.PI);
        M.makeRotationZ(t * 0.05 + i)
          .scale(v3(k, k, k))
          .setPosition(
            (r(i * 3) - 0.5) * 3400 + Math.sin(t * 0.013 + i) * 90,
            life * (500 + r(i * 5) * 500),
            -700 + r(i * 11) * 1000,
          );
        ember.setMatrixAt(i, M);
      }
      ember.instanceMatrix.needsUpdate = true;
    },
  };
}

/** A sacred stone, tied with a rope, that has opened one eye about being picked up. */
function boulder(s: Shared): Prop<StageObject> {
  const object = new Group(),
    turn = new Group(),
    hot = { value: 0 };
  const g = s.once('boulder', boulderShape),
    m = stuff(s, {}, { hot }),
    // a rope that follows the shape of the stone
    LOW = -14,
    round = s.once('boulderGirth', () => girth(g, LOW, 40)),
    out = (a: number) => round[((Math.round((a / (Math.PI * 2)) * 40) % 40) + 40) % 40];
  const ball = new Mesh(g, m),
    cord = new Mesh(
      s.once('cord', () =>
        rope(
          Array.from({ length: 20 }, (_, i) => {
            const a = (i / 20) * Math.PI * 2,
              d = Math.max(out(a), out(a + 0.16), out(a - 0.16)) + 3;
            return v3(Math.cos(a) * d, LOW, Math.sin(a) * d);
          }),
          6.5,
          6,
          '#a8854c',
          true,
        ),
      ),
      relic(s),
    ),
    tags = new Mesh(
      s.once('tags', () =>
        join(
          [-0.75, 0, 0.75, 2.4, 3.9].map((a) =>
            charm()
              .translate(0, LOW, out(Math.PI / 2 - a) + 12)
              .rotateY(a),
          ),
        ),
      ),
      sheet(s),
    );
  const eye = new Mesh(new SphereGeometry(22, 36, 24), eyeball(s));
  const socket = new Group();
  socket.position.set(2, 26, 42);
  socket.rotation.x = -0.35;
  const lids = [1, -1].map((q) => {
    const l = new Mesh(
      of(new SphereGeometry(25, 28, 10, 0, Math.PI * 2, 0, Math.PI / 2), 'stone', '#75606f'),
      m,
    );
    l.scale.y = q;
    socket.add(l);
    return l;
  });
  socket.add(eye);
  turn.add(ball, cord, tags, socket);
  object.add(turn);
  for (const q of [ball, cord, tags]) q.receiveShadow = true;
  turn.add(shade(s.once('boulderShade', () => new IcosahedronGeometry(59, 2))));
  let open = 0;
  return {
    object,
    update(o, t) {
      const rise = o.age / GROW,
        awake = o.by !== null || o.y < 0;
      open += ((awake ? 1 : 0.03) - open) * 0.25;
      lids[0].rotation.x = 0.1 - open * 0.75;
      lids[1].rotation.x = -0.1 + open * 0.6;
      eye.rotation.set(0, Math.sin(t * 0.9) * 0.3 * open, 0);
      turn.position.y = o.spec.height / 2 - (1 - rise) * 60;
      turn.scale.setScalar(0.4 + rise * 0.6);
      turn.rotation.z = -o.rot;
      hot.value = o.hp < (o.spec.hp ?? 0) ? 0.75 + 0.25 * Math.sin(t * 0.2) : 0;
    },
  };
}

/** A mouth in the floor. It parts its lips and shows its teeth, then bites whoever is still standing on it. */
function maw(s: Shared): Prop<Hazard> {
  const { object, set } = jaws(s),
    q = { out: 0, open: 0, heat: 0 };
  return {
    object,
    update(h, t) {
      const warn = h.st === 'warn',
        on = h.st === 'on',
        near = warn ? 1 - h.t / h.spec.warn : on ? 1 : 0;
      q.out += ((on ? 1 : warn ? 0.14 + near * 0.12 : 0) - q.out) * (on ? 0.55 : 0.14);
      q.open += ((on ? 0.8 : warn ? 0.5 + near * 0.5 : 0.09) - q.open) * 0.14;
      q.heat += ((on ? 1 : warn ? 0.7 + 0.3 * Math.sin(t * (0.2 + near * 0.35)) : 0.16) - q.heat) * 0.3;
      set({ ...q, shake: warn ? 5 * near : 0 }, t);
    },
  };
}

/** A gate standing on the causeway. A hard throw cracks it, the next one brings it down in pieces. */
function gate(s: Shared): Prop<StageObject> {
  const object = new Group(),
    whole = new Group(),
    ruin = new Group(),
    hot = { value: 0 },
    made = relic(s),
    // the wood, which glows from its cracks once it is damaged
    wood = stuff(s, {}, { hot }),
    POST = 104,
    LOW = 14; // how high the middle of a piece lies on the floor
  const beam = (a: number, b: number, y: number, h: number, deep: number, color: string) =>
    curved(a, b, h, deep, color, (x) => y + 24 * (x / 170) ** 2);
  /** Splinters, hidden inside the next piece until the two part. */
  const torn = (x: number, y: number) =>
    [-1, 0, 1].map((i) =>
      of(
        new CylinderGeometry(0, 6, 34 + i * 9, 5).translate(x + i * 7, y + 12 + i * 4, i * i * 5 - 3),
        'wood',
        '#b98f5e',
      ),
    );
  // where each piece is when the gate is whole, and whether it falls as a post, which has to lie down
  const parts: { g: BufferGeometry; x: number; y: number; post?: boolean }[] = [
    ...both((q) => {
      const x = q * POST;
      return [
        {
          g: join([
            rod(15, 16, 120, 'lacquer', RED).translate(x, 100, 0),
            rod(17.5, 17.5, 12, 'iron', IRON).translate(x, 148, 0),
            ...torn(x, 160),
          ]),
          x,
          y: 100,
          post: true,
        },
        {
          g: join([
            rod(14, 15, 164, 'lacquer', RED).translate(x, 242, 0),
            rod(17, 17, 10, 'iron', IRON).translate(x, 232, 0),
            slab(44, 12, 26, 'wood', BLACK).translate(x, 281, 0),
          ]),
          x,
          y: 242,
          post: true,
        },
        { g: slab(128, 24, 18, 'beam', RED).translate(q * 64, 262, 0), x: q * 64, y: 262 },
        { g: beam(q < 0 ? -156 : 45, q < 0 ? -45 : 156, 330, 20, 34, RED), x: q * 100, y: 330 },
        { g: beam(q < 0 ? -172 : 60, q < 0 ? -60 : 172, 352, 24, 48, BLACK), x: q * 116, y: 350 },
      ];
    }),
    { g: beam(-45, 45, 330, 20, 34, RED), x: 0, y: 320 },
    { g: beam(-60, 60, 352, 24, 48, BLACK), x: 0, y: 340 },
    {
      g: join([
        slab(46, 64, 10, 'iron', IRON).translate(0, 290, 8),
        slab(34, 52, 13, 'wood', BLACK, 0.2).translate(0, 290, 9),
      ]),
      x: 0,
      y: 290,
    },
  ];
  const mesh = (g: BufferGeometry, m: Material, to: Group) => {
    const q = new Mesh(g, m);
    q.castShadow = q.receiveShadow = true;
    to.add(q);
    return q;
  };
  mesh(
    s.once('gateWhole', () => join(parts.map((p) => p.g))),
    wood,
    whole,
  );
  // a straw rope with charms, sagging between the posts
  const sag = (x: number) => 205 + 26 * (x / POST) ** 2,
    cord = [-1, -0.5, 0, 0.5, 1].map((k) => v3(k * POST, sag(k * POST), 17));
  mesh(
    join([
      rope(cord, 9, 7),
      // it frays where it is tied
      ...both((q) =>
        rope([v3(q * POST, 230, 20), v3(q * (POST + 7), 206, 24), v3(q * (POST + 4), 180, 22)], 5, 7),
      ),
    ]),
    made,
    whole,
  );
  mesh(join([-66, -24, 20, 64].map((x) => charm().translate(x, sag(x) - 6, 21))), sheet(s), whole);
  // the feet stay where they are
  const feet = mesh(
    join(
      both((q) => [
        turned(
          [
            [0, 40],
            [20, 39],
            [26, 34],
            [28, 14],
            [34, 11],
            [36, 0],
          ],
          'stone',
          '#655a62',
        ).translate(q * POST, 0, 0),
        rod(15, 16, 30, 'lacquer', RED).translate(q * POST, 42, 0),
        ...torn(q * POST, 50),
      ]),
    ),
    made,
    object,
  );
  const falling = parts.map((p, i) => {
    const q = mesh(p.g.clone().translate(-p.x, -p.y, 0), wood, ruin),
      up = 5 + r(i + 3) * 9,
      side = r(i * 3 + 1) < 0.5 ? -1 : 1;
    return {
      q,
      p,
      up,
      vx: (r(i + 20) - 0.5) * 7 + p.x * 0.018,
      vz: (r(i + 31) - 0.6) * 3,
      /** Ticks until it is on the floor. */
      down: (up + Math.sqrt(up * up + 2 * 0.7 * (p.y - LOW))) / 0.7,
      turn: v3(
        (r(i + 5) - 0.5) * 0.2,
        (r(i + 6) - 0.5) * 1.6,
        side * (p.post ? Math.PI / 2 : Math.PI) + (r(i + 7) - 0.5) * 0.12,
      ),
    };
  });
  // behind the fighters, so that it never hides them
  for (const q of [whole, ruin, feet]) q.position.z = -80;
  object.add(whole, ruin);
  let broke = -1,
    last = 0,
    shake = 0;
  return {
    object,
    update(o, t) {
      const max = o.spec.hp!,
        rise = o.age / GROW;
      object.visible = true; // the pieces are still there when the gate is gone
      if (o.hp < last && !o.gone) shake = 1;
      last = o.hp;
      shake *= 0.93;
      hot.value = o.hp < max && !o.gone ? 0.6 + 0.3 * Math.sin(t * 0.2) : 0;
      whole.visible = !o.gone;
      whole.position.y = (rise - 1) * 400;
      const hurt = o.hp < max ? 0.035 : 0;
      whole.rotation.z = hurt + shake * 0.05 * Math.sin(t * 0.9);
      ruin.visible = o.gone > 0;
      if (!o.gone) {
        broke = -1;
        return;
      }
      if (broke < 0) broke = t;
      const age = t - broke,
        sink = Math.max(0, 60 - o.gone) * 0.8;
      for (const { q, p, up, vx, vz, down, turn } of falling) {
        const k = Math.min(age, down),
          hop = Math.min(1, Math.max(0, age - down) / 16);
        q.position.set(
          p.x + vx * k,
          (age < down ? p.y + up * k - 0.35 * k * k : LOW + 60 * hop * (1 - hop)) - sink,
          vz * k,
        );
        q.rotation.set((turn.x * k) / down, (turn.y * k) / down, (turn.z * k) / down);
      }
    },
  };
}

/** The giant eye stares at a spot on the causeway until it burns. */
function glare(s: Shared): Prop<Hazard> {
  const object = new Group(),
    /** 0 at rest, up to 1 as it takes aim. */
    aim = { value: 0 },
    burn = { value: 0 },
    HALF = 112,
    look = { time: s.time, aim, burn };
  const mark = new Mesh(
    new CircleGeometry(1, 48).rotateX(-Math.PI / 2).scale(HALF * 1.15, 1, HALF * 0.8),
    new ShaderMaterial({
      ...see(true),
      uniforms: look,
      vertexShader: `varying vec2 q; void main(){ q = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
      // an iris on the floor, closing in
      fragmentShader: /* glsl */ `
        uniform float time, aim, burn; varying vec2 q; ${NOISE}
        void main() {
          float r = length(q), a = atan(q.y, q.x), ring = mix(.95, .3, aim);
          float fib = n2(vec2(a * 9., r * 4. - time * 3.));
          float d = smoothstep(.09, .0, abs(r - .9)) + smoothstep(.07, .0, abs(r - ring)) + smoothstep(.0, .9, r) * fib * .35;
          d += smoothstep(.55, .95, sin(a * 12. + time * 3.)) * smoothstep(.12, .0, abs(r - .74)) * .8;
          vec3 c = mix(vec3(2.4, .35, .1), vec3(2.2, 1., .3), burn) * d * smoothstep(.0, .25, aim);
          c += vec3(2.4, 1.2, .5) * burn * (1.2 - r) * (.6 + .6 * n2(q * 6. - time * 4.));
          gl_FragColor = vec4(c * smoothstep(1., .93, r), 1.);
        }`,
    }),
  );
  mark.position.y = 2;
  mark.renderOrder = 2; // over the mouth, which is in the same place when the fighters meet in the middle
  // from the eye to the spot, always facing the viewer
  const ray = new Mesh(
    new PlaneGeometry(1, 1, 1, 30),
    new ShaderMaterial({
      ...see(true),
      side: DoubleSide,
      uniforms: { ...look, from: s.skyMid },
      vertexShader: /* glsl */ `
        uniform vec3 from; uniform float burn; varying vec2 vUv;
        void main() {
          vUv = uv; vec3 to = (modelMatrix * vec4(0., 0., 0., 1.)).xyz, p = mix(from, to, uv.y);
          vec3 side = normalize(cross(to - from, cameraPosition - p));
          p += side * position.x * mix(150., ${(HALF * 2).toFixed(1)}, uv.y) * mix(.3, 1.15, burn);
          gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
        }`,
      fragmentShader: /* glsl */ `
        uniform float time, aim, burn; varying vec2 vUv; ${NOISE}
        void main() {
          float x = abs(vUv.x * 2. - 1.), n = n2(vec2(vUv.x * 9., vUv.y * 60. - time * 26.));
          vec3 c = vec3(2., .3, .1) * aim * smoothstep(1., .2, x) * (.25 + .3 * n);
          c = mix(c, vec3(1.9, .5, .12) * smoothstep(1., .3, x) * (.5 + .7 * n) + vec3(2.2, 1.9, 1.3) * smoothstep(.42, .1, x), burn);
          gl_FragColor = vec4(c * smoothstep(0., .04, vUv.y), 1.);
        }`,
    }),
  );
  ray.frustumCulled = false;
  ray.renderOrder = 2;
  const fire = new InstancedMesh(new PlaneGeometry(1, 1).translate(0, 0.42, 0), fireMaterial(s), 9);
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    fire.setMatrixAt(
      i,
      new Matrix4()
        .makeScale(95, 210 + r(i) * 110, 95)
        .setPosition(Math.cos(a) * HALF * 0.8, 0, Math.sin(a) * HALF * 0.55),
    );
  }
  fire.frustumCulled = false;
  fire.renderOrder = 2;
  object.add(mark, ray, fire);
  return {
    object,
    update(h) {
      const warn = h.st === 'warn',
        on = h.st === 'on';
      aim.value = warn ? 1 - h.t / h.spec.warn : on ? 1 : aim.value * 0.9;
      burn.value += ((on ? 1 : 0) - burn.value) * (on ? 0.6 : 0.07);
      object.visible = aim.value > 0.01 || burn.value > 0.01;
      fire.visible = burn.value > 0.05;
      fire.position.y = (burn.value - 1) * 260;
    },
  };
}

/** A broken shrine wall with the dead built into it, and horns to land on. */
function wall(s: Shared): Prop<Wall> {
  const object = new Group(),
    body = new Group(),
    made = relic(s),
    FACE = -16; // where backs hit it
  const shape = s.once('wallShape', () => {
    const rough = [0, 1, 2, 3].map((i) =>
        hewn(i + 5, ['#6f6670', '#5f5862', '#7a6c70', '#665a68'][i], 19, 0.12),
      ),
      // only the sides that show: nobody gets behind the wall
      end = front(knuckle(5.6), (p) => p.z > -8),
      face = front(skull(4.8), (p, n) => p.z > -6 && n.z > -0.5),
      g: BufferGeometry[] = [];
    // courses of hewn stone, with the dead stacked in between
    for (let row = 0, y = 0; row < 7; row++) {
      const dead = row % 2 === 1,
        h = dead ? 58 : 92 + r(row + 11) * 14;
      if (dead) {
        const top = row === 5;
        for (let z = -330, i = 0; z < 60; i++) {
          const n = row * 40 + i,
            head = r(n) > 0.52,
            w = head ? 47 : 27;
          if (!top || r(n + 9) > 0.3)
            g.push(
              head
                ? copy(
                    face,
                    FACE + 14 + r(n + 1) * 7,
                    y + 36,
                    z + w / 2,
                    [0.86, 0.86, 0.86],
                    -Math.PI / 2 + (r(n + 2) - 0.5) * 0.9,
                    (r(n + 3) - 0.5) * 0.4,
                    (r(n + 4) - 0.5) * 0.5,
                  )
                : copy(
                    end,
                    FACE + 8 + r(n + 1) * 12,
                    y + 15 + (i % 2) * 6,
                    z + w / 2,
                    [0.86, 0.9, 1],
                    -Math.PI / 2,
                    r(n + 2) * 3,
                  ),
            );
          if (!head && (!top || r(n + 19) > 0.4))
            g.push(
              copy(
                end,
                FACE + 9 + r(n + 5) * 12,
                y + 41,
                z + w / 2,
                [0.86, 0.9, 1],
                -Math.PI / 2,
                r(n + 6) * 3,
              ),
            );
          z += w;
        }
        // the dark behind them
        g.push(slab(64, h + 12, 380, 'stone', '#1c1418').translate(FACE + 56, y + h / 2, -150));
      } else
        for (let i = 0, z = -350 - (row % 4) * 22; z < 60; i++) {
          const d = 96 + r(row * 7 + i) * 54,
            n = row * 9 + i;
          // the top is ragged
          if (row < 5 || r(n + 2) > 0.42)
            g.push(
              copy(
                rough[n % 4],
                FACE + 50 + r(n) * 8,
                y + h / 2,
                z + d / 2,
                [1, (h + 3) / 98, (d - 1) / 98],
                0,
                0,
                (r(n + 6) - 0.5) * 0.05,
              ),
            );
          z += d;
        }
      y += h;
    }
    // spikes to land on, and two great tusks curling in over the top
    for (const [i, [y, z]] of [
      [44, -52],
      [118, 34],
      [214, -78],
      [286, -20],
      [340, 44],
      [70, -196],
      [262, -236],
    ].entries())
      g.push(
        tusk(
          [v3(20, y, z), v3(-18, y - 5, z), v3(-40, y + 2, z), v3(-58 - r(i) * 16, y + 16, z)],
          13 + r(i + 2) * 4,
          16,
          '#c0a87e',
          0.42,
        ),
      );
    for (const [i, z] of [-300, 20].entries())
      g.push(
        tusk([v3(60, 330, z), v3(70, 500, z), v3(10, 600 + i * 30, z), v3(-110, 640 + i * 30, z)], 36, 34),
      );
    return front(join(g), (p, n) => p.x < FACE + 60 || n.x < 0.3);
  });
  const all = new Mesh(shape, made);
  all.receiveShadow = true;
  body.add(all, shade(box(92, 440, 380).translate(FACE + 54, 220, -150)));
  const show = smears(s, body, FACE - 1);
  object.add(body);
  return {
    object,
    update(w, t) {
      const shock = show(w);
      body.position.x = shock * (9 + 7 * Math.sin(t * 2.6));
    },
  };
}

const SKY = `
vec3 sky(vec2 q){ // q: centred on the eye, y up
  float t=time*.35, r=length(q), a=atan(q.y,q.x);
  vec2 w=vec2(fbm(q*2.3+t*.35),fbm(q*2.3+vec2(5.2,1.3)-t*.3));
  float f=fbm(q*2.6+w*2.4+vec2(0.,-t*.25));
  float tun=sin(log(r+.03)*9.-time*1.6+w.x*7.+sin(a*3.+t)*1.4);
  vec3 c=mix(vec3(.055,.01,.13),pal(f*1.15+t*.12+r*.35)*vec3(.62,.3,.72),smoothstep(.22,.85,f));
  c+=pal(w.y+t*.1+.5)*smoothstep(.35,1.,tun)*(.1+.2*trip)*smoothstep(.12,.6,r);
  float ray=smoothstep(.3,.95,sin(a*18.+w.x*5.-t*1.2)); c+=vec3(.55,.03,.2)*ray*.2*smoothstep(1.5,.2,r);
  c=mix(c,vec3(dot(c,vec3(.45)))*vec3(1.7,.12,.24)+c*.35,gore*.65);
  // the eye: a wet ball, deep in lids of flesh
  vec2 e=q/.27; float lid=mix(1.+.3*shock+.15*glare,.04,blink), ex=abs(e.x), up=smoothstep(-.16,.16,e.y)*2.-1., sh=abs(e.y)-lid*.98*(1.-pow(ex/1.62,2.2));
  float rim=.44+.16*n(e*1.6+3.), out_=abs(e.y)-(lid*.98+rim)*(1.-pow(ex/2.25,2.4));
  float in_=smoothstep(.02,-.02,sh)*step(ex,1.62);
  if(out_<.06){
    vec2 ip=e-look*vec2(.42,.2); float ir=length(ip); vec2 iw=ip/max(ir,.001);
    // the white, with veins that creep in from the corners
    vec2 vq=vec2(e.x*1.1,e.y*2.4); float v1=abs(n(vq*2.4+fbm(vq*2.)*2.2)-.5), v2=abs(n(vq*6.+fbm(vq*4.)*2.)-.5), red=clamp(pow(ex/1.5,2.4)+gore*.25+shock*.45+glare*.3,0.,1.);
    vec3 ec=mix(vec3(.93,.8,.7),vec3(.68,.16,.15),red*.75); ec=mix(ec,vec3(.55,.02,.05),smoothstep(.055,.0,v1)*(.35+red)*.9+smoothstep(.07,.0,v2)*(.1+red)*.6);
    // fibres in the iris, a paler ring round the pupil and a dark one round the edge
    float fib=n(iw*9.+vec2(ir*2.2,-time*.12))*.55+n(iw*24.+ir*3.)*.45, slit=length(ip*vec2(mix(3.1+1.8*sin(time*.7),6.5,max(shock,min(1.,glare*2.))),1.));
    vec3 irc=mix(vec3(.72,.06,.02),vec3(1.,.55,.08),smoothstep(.62,.2,ir+fib*.22))*(.25+fib*1.35); irc=mix(irc,pal(ir*1.3-time*.22+fib*.35)*(.35+fib),.12+.65*trip);
    irc*=mix(1.25,.55,smoothstep(-.6,.6,ip.y)); // light gathers low in it
    irc=mix(irc,vec3(1.7,.75,.25)*(.6+fib),smoothstep(.1,.9,glare));
    ec=mix(ec,irc,smoothstep(.73,.66,ir)); ec*=1.-.8*smoothstep(.1,0.,abs(ir-.7));
    ec=mix(ec,vec3(.012,.0,.012),smoothstep(.57,.49,slit));
    // round, and in the shade of the upper lid
    ec*=(1.1-.62*pow(ex/1.62,2.)-.2*e.y*e.y)*mix(1.,.3,smoothstep(-.42,.0,sh)*step(0.,e.y))*mix(1.,.6,smoothstep(-.16,.0,sh));
    ec+=vec3(1.6,1.1,.6)*smoothstep(.5,1.,glare)*smoothstep(.8,.1,ir);
    // what it reflects: the sky in one corner, the fires below, and the wet line along the lower lid
    vec2 g1=ip-vec2(-.25,.3); ec+=vec3(1.,.93,.9)*smoothstep(.15,.09,length(g1*vec2(1.,1.35)+.02*sin(time*.9)))*.95+vec3(.9,.4,.3)*smoothstep(.06,.03,length(ip-vec2(.3,-.32)))*.6;
    ec+=vec3(.9,.6,.55)*smoothstep(.035,.0,abs(sh+.05))*step(e.y,0.)*(.35+.5*n(vec2(e.x*9.,time*.4)));
    // the lids: thick at the edge, folded further out
    float k=clamp(sh/max(sh-out_,.001),0.,1.), wr=fbm(e*2.6+7.), a1=k*13.+wr*9.;
    float slope=cos(k*3.1416)*1.5+cos(a1)*.5*smoothstep(.12,.35,k)*(1.-k*.5)+(n(e*17.)-.5)*.6;
    vec3 N=normalize(vec3(-e.x*.28,-slope*up*1.,1.)); float warm=max(0.,dot(N,normalize(vec3(.25,-.75,.55)))), cool=max(0.,dot(N,normalize(vec3(-.5,.8,.35))));
    vec3 skin=mix(vec3(.46,.07,.09),vec3(.2,.045,.1),smoothstep(.05,.6,k))*(.6+.7*fbm(e*7.));
    vec3 lc=skin*(vec3(1.1,.42,.36)*warm+vec3(.42,.3,.7)*cool+.14)+vec3(1.,.55,.5)*pow(warm,20.)*.3*(1.-k);
    lc*=.35+.65*smoothstep(.0,.1,k); lc+=vec3(.5,.04,.06)*glare*(1.-k);
    float hold=smoothstep(.02,-.3,out_+.2*wr); c=mix(c,lc,hold*(1.-in_)); c=mix(c,ec,in_);
  }
  c*=mix(vec3(.5,.46,.52),vec3(.74),max(in_,smoothstep(.05,-.2,out_)*.7)); // dimmer than the fighters, so that they stand out
  c+=vec3(1.,.12+.4*glare,.3)*(.06+.1*glare+.05*shock)/(max(0.,out_)+.2)*(1.-in_)*smoothstep(-.3,.1,out_);
  return c;
}
`;

export const lake: Backdrop = {
  sky: SKY,
  skyHeight: 0.235,
  fog: { color: FOG, density: 0.00021 },
  damp: 0.45,
  light: {
    key: ['#ffe9dc', 2.1],
    back: ['#ff6a80', 3.6],
    ambient: ['#7a6ab0', '#4a1420', 0.7],
    around: {
      below: [0.1, 0.01, 0.03],
      above: [0.1, 0.06, 0.22],
      back: [2.6, 0.5, 0.8],
      front: [1.5, 1.2, 1.1],
    },
    drawn: { shade: [0.3, 0.2, 0.46], bounce: [0.74, 0.42, 0.52], rim: [1, 0.13, 0.26] },
  },
  build,
  objects: { boulder, gate },
  hazards: { maw, glare },
  wall,
  finisher: eater,
};
