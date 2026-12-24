// The blood lake: a stone causeway in front of a giant eye, with an avenue of gates standing in the water.
import {
  BoxGeometry,
  BufferGeometry,
  CatmullRomCurve3,
  CircleGeometry,
  Color,
  CylinderGeometry,
  DoubleSide,
  DynamicDrawUsage,
  ExtrudeGeometry,
  Float32BufferAttribute,
  Group,
  IcosahedronGeometry,
  InstancedMesh,
  LatheGeometry,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  PlaneGeometry,
  PointLight,
  Quaternion,
  ShaderMaterial,
  Shape,
  SphereGeometry,
  TorusGeometry,
  Vector2,
  Vector3,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { GROW, type Hazard, type StageObject, type Wall } from './arena.ts';
import type { Backdrop, Prop, Scenery } from './backdrops.ts';
import {
  fireMaterial,
  floorMaterial,
  mistMaterial,
  NOISE,
  painted,
  paving,
  rand as r,
  rock,
  see,
  solid,
  v3,
  waterMaterial,
  type Shared,
} from './world/materials.ts';

const FOG = '#4c0826';
/** Top of the water, below the causeway. */
const WATER = -46;

const at = (g: BufferGeometry, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) =>
  g.rotateX(rx).rotateY(ry).rotateZ(rz).translate(x, y, z);
const merge = (g: BufferGeometry[]) => mergeGeometries(g.map((q) => (q.index ? q.toNonIndexed() : q)))!;
const box = (w: number, h: number, d: number) => new BoxGeometry(w, h, d);

/** A gate 1000 units tall. */
function gateGeometry() {
  const beam = (w: number, y: number, h: number, rise: number, deep: number) => {
    const s = new Shape();
    s.moveTo(-w, y + rise);
    s.quadraticCurveTo(0, y - rise * 0.35, w, y + rise);
    s.lineTo(w * 0.965, y + rise - h);
    s.quadraticCurveTo(0, y - rise * 0.35 - h, -w * 0.965, y + rise - h);
    return new ExtrudeGeometry(s, { depth: deep, bevelEnabled: false, curveSegments: 14 }).translate(
      0,
      0,
      -deep / 2,
    );
  };
  return merge([
    ...[-1, 1].flatMap((s) => [
      at(new CylinderGeometry(38, 50, 960, 14), s * 360, 470, 0, 0, 0, s * 0.045),
      at(new CylinderGeometry(66, 72, 90, 14), s * 382, 20, 0),
    ]),
    beam(640, 985, 60, 62, 120),
    beam(585, 925, 52, 40, 84),
    box(960, 62, 46).translate(0, 720, 0),
    box(70, 140, 40).translate(0, 815, 0),
  ]);
}

/** A leaning tower of `n` floors, and its lit windows. */
function pagoda(n: number, w: number, seed: number) {
  const walls: BufferGeometry[] = [],
    lit: BufferGeometry[] = [];
  let y = 0;
  for (let i = 0; i < n; i++) {
    const k = 1 - i / (n + 1.6),
      a = w * k,
      h = 95 * k + 45;
    walls.push(box(a * 0.72, h, a * 0.72).translate(0, y + h / 2, 0));
    const eave = [
      [a * 0.86, h + 26],
      [a * 0.6, h + 8],
      [a * 0.36, h + 22],
      [a * 0.2, h + 62 * k],
    ].map(([q, v]) => new Vector2(q, v));
    walls.push(new LatheGeometry(eave, 4).rotateY(Math.PI / 4).translate(0, y, 0));
    for (let j = -1; j <= 1; j++)
      if (r(seed + i * 7 + j) > 0.3)
        lit.push(new PlaneGeometry(a * 0.1, h * 0.42).translate(j * a * 0.21, y + h * 0.48, a * 0.362));
    y += h + 22 * k;
  }
  walls.push(new CylinderGeometry(3, 7, 170, 6).translate(0, y + 70, 0));
  return { walls: merge(walls), lit: merge(lit) };
}

/** A curved spike, thick at its root. */
function horn(points: Vector3[], thick: number, seg = 22) {
  const c = new CatmullRomCurve3(points),
    f = c.computeFrenetFrames(seg),
    pos: number[] = [],
    uv: number[] = [],
    ix: number[] = [],
    N = 9;
  for (let i = 0; i <= seg; i++) {
    const p = c.getPoint(i / seg),
      k = thick * (1 - (i / seg) ** 2 * 0.93) * (1 + 0.1 * Math.sin(i * 2.1));
    for (let j = 0; j <= N; j++) {
      const a = (j / N) * Math.PI * 2,
        q = f.normals[i]
          .clone()
          .multiplyScalar(Math.cos(a) * k)
          .addScaledVector(f.binormals[i], Math.sin(a) * k * 0.7);
      pos.push(p.x + q.x, p.y + q.y, p.z + q.z);
      uv.push(j / N, (i / seg) * 4);
      if (i < seg && j < N) {
        const o = i * (N + 1) + j;
        ix.push(o, o + 1, o + N + 1, o + 1, o + N + 2, o + N + 1);
      }
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  g.setIndex(ix);
  g.computeVertexNormals();
  return g.toNonIndexed();
}

/** A skull about 60 units across, looking along +z, and the dark hollows in it. */
function skull() {
  const both = (f: (q: number) => BufferGeometry) => [-1, 1].map(f);
  return {
    bone: merge([
      new SphereGeometry(30, 18, 14).scale(0.88, 0.92, 1.05),
      new SphereGeometry(20, 14, 10).scale(1, 0.95, 0.9).translate(0, -18, 14),
      ...both((q) => new SphereGeometry(9, 8, 6).scale(1, 0.7, 1).translate(q * 19, -13, 17)),
      box(24, 13, 18).translate(0, -35, 17),
      new TorusGeometry(15, 4, 6, 14, Math.PI).rotateX(Math.PI / 2 + 0.25).translate(0, -41, 10),
    ]),
    holes: merge([
      ...both((q) => new SphereGeometry(8.5, 10, 8).scale(1, 1.05, 0.7).translate(q * 11, -5, 27)),
      new SphereGeometry(4.5, 6, 5).scale(0.8, 1.3, 0.6).translate(0, -18, 32),
      ...[-2, -1, 0, 1, 2].map((i) => box(1.4, 11, 2).translate(i * 4.4, -35, 25.8)),
    ]),
  };
}

function spread(
  g: BufferGeometry,
  m: MeshStandardMaterial | MeshBasicMaterial,
  where: Matrix4[],
  cast = false,
) {
  const q = new InstancedMesh(g, m, where.length);
  where.forEach((w, i) => q.setMatrixAt(i, w));
  q.castShadow = cast;
  q.receiveShadow = cast;
  q.frustumCulled = false;
  return q;
}
const put = (x: number, y: number, z: number, s = 1, ry = 0, rz = 0, rx = 0) =>
  new Matrix4().compose(
    v3(x, y, z),
    new Quaternion().setFromEuler(Object.assign(new Object3D().rotation, {}).set(rx, ry, rz)),
    v3(s, s, s),
  );

/** Twisted straw, for the ropes. */
const straw = (s: Shared) =>
  s.once('straw', () =>
    painted(64, 64, (c) => {
      c.fillStyle = '#c9a768';
      c.fillRect(0, 0, 64, 64);
      c.lineWidth = 7;
      for (let i = -64; i < 128; i += 16) {
        c.strokeStyle = i % 32 ? '#8d6a35' : '#e8cf96';
        c.beginPath();
        c.moveTo(i, 0);
        c.lineTo(i + 40, 64);
        c.stroke();
      }
    }),
  );
/** A folded paper charm, hanging down from y = 0. */
function charm() {
  return merge(
    [0, 1, 2].map((i) =>
      at(new PlaneGeometry(13, 17), (i % 2 ? 5 : -4) + i, -9 - i * 14, i % 2 ? 2 : 0, 0, i % 2 ? 0.5 : -0.4),
    ),
  );
}

function build(s: Shared): Scenery {
  const root = new Group(),
    stone = s.once('rock', rock),
    wood = solid({ color: '#6a0e18', roughness: 0.62, normalMap: stone.normalMap }),
    dark = solid({ ...stone, color: '#4a3d62', roughness: 0.9 }),
    bone = solid({ color: '#a8927a', roughness: 0.55, normalMap: stone.normalMap }),
    iron = solid({ color: '#1b1522', roughness: 0.45, metalness: 0.7 }),
    glow = new MeshBasicMaterial({ color: new Color(2.4, 0.28, 0.42) }),
    paper = solid({ color: '#fff4e4', roughness: 0.9, side: DoubleSide, emissive: '#4a2030' }),
    rope = solid({ map: straw(s), roughness: 0.95 });
  const add = (o: Object3D) => (root.add(o), o);

  // the causeway
  const W = 5200,
    BACK = -430,
    FRONT = 760,
    deck = new PlaneGeometry(W, FRONT - BACK, 1, 1);
  deck.rotateX(-Math.PI / 2).translate(0, 0, (FRONT + BACK) / 2);
  const p = deck.attributes.position,
    uv = deck.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 760, p.getZ(i) / 760);
  const floor = new Mesh(deck, floorMaterial(s, s.once('paving', paving), 0.8, '#ff8fb4'));
  floor.receiveShadow = true;
  add(floor);
  // broken edging stones along the back, and a drop to the water
  const kerbs: Matrix4[] = [];
  for (let x = -W / 2, i = 0; x < W / 2; i++) {
    const w = 0.8 + r(i) * 0.5;
    if (r(i + 40) > 0.12)
      kerbs.push(
        put(x + 55 * w, 4 - r(i + 9) * 16, BACK - 8, w, (r(i + 3) - 0.5) * 0.16, (r(i + 5) - 0.5) * 0.1),
      );
    x += 112 * w;
  }
  add(spread(box(104, 60, 62), dark, kerbs, true));

  // the lake
  const water = new Mesh(new PlaneGeometry(26000, 13000).rotateX(-Math.PI / 2), waterMaterial(s));
  water.position.set(0, WATER, BACK - 6500);
  add(water);

  // an avenue of gates leading to the eye
  const gate = gateGeometry();
  add(
    spread(gate, wood, [
      put(0, WATER, -1250, 1.12),
      put(0, WATER, -2500, 1.22, 0.02),
      put(0, WATER, -4100, 1.35, -0.02),
      put(-2150, WATER - 60, -2700, 0.9, 0.35, 0.09),
      put(2350, WATER - 90, -3000, 0.95, -0.3, -0.12),
    ]),
  );
  // drowned towers
  const towers = [0, 1, 2].map((i) => pagoda(4 + i, 330, i * 13)),
    win = new MeshBasicMaterial({ color: new Color(1.9, 0.32, 0.5) });
  towers.forEach(({ walls, lit }, k) => {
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
    add(spread(walls, dark, w));
    add(spread(lit, win, w));
  });
  // the ribs of something enormous
  const ribs = [-1, 1].flatMap((side) =>
    [0, 1, 2, 3, 4].map((i) => {
      const k = 1 - Math.abs(i - 1.6) * 0.13;
      return horn(
        [
          v3(0, -80, 0),
          v3(side * 210 * k, 230 * k, 10),
          v3(side * 200 * k, 520 * k, 20),
          v3(-side * 10, 720 * k, 36),
          v3(-side * 190 * k, 740 * k, 44),
        ].map((q) => q.add(v3(side * (1010 + i * 50), WATER, -760 - i * 235))),
        38 * k,
      );
    }),
  );
  add(new Mesh(merge(ribs), bone));

  // heads on poles
  const poles: Matrix4[] = [],
    skulls: Matrix4[] = [];
  for (let i = 0; i < 34; i++) {
    const near = i < 12,
      x = near ? (i - 5.5) * 335 + (r(i) - 0.5) * 120 : (r(i * 3) - 0.5) * 5200,
      z = near ? BACK - 90 - r(i + 7) * 90 : -900 - r(i * 5) * 1500,
      h = 210 + r(i * 7) * 170,
      lean = (r(i + 1) - 0.5) * 0.22;
    if (!near && Math.abs(x) < 560) continue;
    poles.push(put(x, WATER, z, 1, 0, lean).multiply(new Matrix4().makeScale(1, h, 1)));
    skulls.push(put(x - Math.sin(lean) * h, WATER + h + 22, z, 0.95, (r(i + 4) - 0.5) * 1.3, lean * 2));
  }
  add(spread(new CylinderGeometry(4, 6, 1, 7).translate(0, 0.5, 0), iron, poles));
  const head = skull();
  add(spread(head.bone, bone, skulls));
  add(spread(head.holes, solid({ color: '#0c0208', roughness: 1 }), skulls));
  add(spread(merge([-1, 1].map((q) => new SphereGeometry(3, 8, 6).translate(q * 11, -5, 33))), glow, skulls));

  // fire bowls, a low rope with paper charms between them
  const bowlsAt = [-1230, -640, 640, 1230],
    bowls = bowlsAt.map((x) => put(x, 0, BACK + 70));
  add(
    spread(
      merge([
        new LatheGeometry(
          [
            [0, 118],
            [30, 120],
            [56, 142],
            [66, 172],
            [58, 170],
            [40, 146],
            [0, 138],
          ].map(([a, b]) => new Vector2(a, b)),
          18,
        ),
        ...[0, 1, 2].map((i) => {
          const a = (i / 3) * Math.PI * 2 + 0.4;
          return at(
            new CylinderGeometry(6, 8, 150, 7),
            Math.cos(a) * 34,
            68,
            Math.sin(a) * 34,
            Math.sin(a) * -0.3,
            0,
            Math.cos(a) * 0.3,
          );
        }),
      ]),
      iron,
      bowls,
      true,
    ),
  );
  const flames = new InstancedMesh(
    new PlaneGeometry(1, 1).translate(0, 0.42, 0),
    fireMaterial(s),
    bowlsAt.length,
  );
  bowlsAt.forEach((x, i) =>
    flames.setMatrixAt(i, new Matrix4().makeScale(150, 250, 150).setPosition(x, 150, BACK + 70)),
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
    const c = new CatmullRomCurve3([
      v3(x, 104, 0),
      v3(x + 80, 76, 0),
      v3(x + 160, 68, 0),
      v3(x + 240, 76, 0),
      v3(x + 320, 104, 0),
    ]);
    for (let k = 0; k < 12; k++) {
      const a = c.getPoint(k / 12),
        b = c.getPoint((k + 1) / 12);
      lines.push(
        at(
          new CylinderGeometry(7.5, 7.5, a.distanceTo(b) + 3, 7),
          (a.x + b.x) / 2,
          (a.y + b.y) / 2,
          BACK + 26,
          0,
          0,
          0,
        ).applyMatrix4(
          new Matrix4()
            .makeTranslation((a.x + b.x) / 2, (a.y + b.y) / 2, 0)
            .multiply(new Matrix4().makeRotationZ(Math.atan2(b.y - a.y, b.x - a.x) - Math.PI / 2))
            .multiply(new Matrix4().makeTranslation(-(a.x + b.x) / 2, -(a.y + b.y) / 2, 0)),
        ),
      );
      if (k % 3 === 1) tags.push(put(a.x, a.y - 5, BACK + 30, 1));
    }
  }
  const lineMesh = add(new Mesh(merge(lines), rope));
  lineMesh.castShadow = true;
  add(spread(charm(), paper, tags));
  add(spread(new CylinderGeometry(12, 16, 124, 8).translate(0, 62, 0), wood, posts, true));

  // paper lanterns adrift on the water
  const N = 26,
    lantern = new InstancedMesh(
      new CylinderGeometry(20, 16, 40, 8, 1, false),
      new MeshBasicMaterial({ color: new Color(2.1, 0.75, 0.3) }),
      N,
    );
  lantern.instanceMatrix.setUsage(DynamicDrawUsage);
  lantern.frustumCulled = false;
  add(lantern);
  // mist lying on the lake, in sheets
  for (const [z, h, a] of [
    [-620, 300, 0.32],
    [-1700, 620, 0.5],
    [-3300, 1100, 0.65],
  ]) {
    const m = new Mesh(new PlaneGeometry(9000, h), mistMaterial(s, '#7a1238', a));
    m.position.set(0, WATER + h / 2, z);
    m.renderOrder = 1;
    add(m);
  }

  // embers
  const E = 130,
    ember = new InstancedMesh(
      new PlaneGeometry(5, 5),
      new MeshBasicMaterial({ color: new Color(2.6, 0.7, 0.2) }),
      E,
    );
  ember.instanceMatrix.setUsage(DynamicDrawUsage);
  ember.frustumCulled = false;
  add(ember);

  const M = new Matrix4();
  return {
    object: root,
    unreflected: [floor, water, ember],
    update(t) {
      lamps.forEach(
        (l, i) => (l.intensity = 620 + 130 * Math.sin(t * 0.31 + i * 2) + 90 * Math.sin(t * 0.83 + i)),
      );
      for (let i = 0; i < N; i++) {
        const x = ((((r(i) * 4600 + t * (0.25 + r(i + 3) * 0.3)) % 4600) + 4600) % 4600) - 2300,
          z = -620 - r(i * 7 + 1) * 1900;
        M.makeRotationZ(Math.sin(t * 0.02 + i) * 0.1).setPosition(
          x,
          WATER + 20 + Math.sin(t * 0.03 + i * 2) * 5,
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
    stone = s.once('rock', rock),
    hot = { value: 0 };
  const g = s.once('boulder', () => {
    const q = new IcosahedronGeometry(60, 9),
      a = q.attributes.position,
      v = new Vector3();
    for (let i = 0; i < a.count; i++) {
      v.fromBufferAttribute(a, i).normalize();
      // flat facets, as if hacked into shape
      let k = 1.12;
      for (let j = 0; j < 22; j++) {
        const y = 1 - (j + 0.5) / 11,
          e = Math.sqrt(1 - y * y),
          d = v.x * Math.cos(j * 2.4) * e + v.y * y + v.z * Math.sin(j * 2.4) * e;
        if (d > 0.1) k = Math.min(k, (0.9 + r(j) * 0.1) / d);
      }
      v.multiplyScalar(62 * k);
      a.setXYZ(i, v.x, v.y, v.z);
    }
    q.computeVertexNormals();
    return q;
  });
  const m = new MeshStandardMaterial({ ...stone, color: '#a58cc0', roughness: 0.85 });
  m.onBeforeCompile = (q) => {
    q.uniforms.hot = hot;
    q.vertexShader = q.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vRock;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRock = position;');
    q.fragmentShader = q.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vRock; uniform float hot;')
      .replace(
        '#include <emissivemap_fragment>',
        `vec3 c = vRock * .05; float f = abs(sin(c.x * 1.3 + sin(c.y * 2.1) * 1.4) + sin(c.y * 1.7 + c.z * 1.9 + sin(c.x * 3.) * .8));
        totalEmissiveRadiance += hot * vec3(1.6, .08, .1) * smoothstep(.13, .0, f);`,
      );
  };
  const ball = new Mesh(g, m),
    cord = new Mesh(
      s.once('cord', () => {
        const q = new TorusGeometry(60, 6, 8, 40).rotateX(Math.PI / 2 - 0.1),
          uv = q.attributes.uv;
        for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 22, uv.getY(i) * 2);
        return q.translate(0, -8, 0);
      }),
      s.once('cordMat', () => new MeshStandardMaterial({ map: straw(s), roughness: 0.9 })),
    ),
    tags = new Mesh(
      s.once('tags', () =>
        merge([-0.75, 0, 0.75, 2.4, 3.9].map((a) => charm().translate(0, -8, 67).rotateY(a))),
      ),
      s.once(
        'tagMat',
        () => new MeshStandardMaterial({ color: '#fff6ea', side: DoubleSide, roughness: 0.9 }),
      ),
    );
  const eye = new Mesh(
    new SphereGeometry(22, 24, 16),
    s.once(
      'eye',
      () =>
        new MeshStandardMaterial({
          roughness: 0.15,
          map: painted(256, 128, (c) => {
            c.fillStyle = '#ffeee4';
            c.fillRect(0, 0, 256, 128);
            c.strokeStyle = '#c81030';
            for (let i = 0; i < 26; i++) {
              c.lineWidth = 0.6 + r(i) * 1.4;
              c.beginPath();
              c.moveTo(64 + Math.cos(i) * 60, 64 + Math.sin(i) * 60);
              c.quadraticCurveTo(
                64 + Math.cos(i + 0.3) * 42,
                64 + Math.sin(i + 0.2) * 42,
                64 + Math.cos(i) * 24,
                64 + Math.sin(i) * 24,
              );
              c.stroke();
            }
            for (const [q, col] of [
              [21, '#4a0010'],
              [18, '#ff1f3c'],
              [12, '#ff7a30'],
              [8, '#000'],
            ] as const) {
              c.fillStyle = col;
              c.beginPath();
              c.arc(64, 64, q, 0, 7);
              c.fill();
            }
          }),
        }),
    ),
  );
  const socket = new Group();
  socket.position.set(2, 26, 42);
  socket.rotation.x = -0.35;
  const lids = [1, -1].map((q) => {
    const l = new Mesh(new SphereGeometry(25, 20, 8, 0, Math.PI * 2, 0, Math.PI / 2), m);
    l.scale.y = q;
    socket.add(l);
    return l;
  });
  socket.add(eye);
  turn.add(ball, cord, tags, socket);
  object.add(turn);
  for (const q of [ball, cord, tags]) q.castShadow = q.receiveShadow = true;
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
  const object = new Group(),
    TEETH = 18,
    TALL = 235,
    WIDE = 118,
    DEEP = 78,
    open = { value: 0 },
    heat = { value: 0 };
  const lips = new Mesh(
    new CircleGeometry(1, 48).rotateX(-Math.PI / 2).scale(WIDE * 1.3, 1, DEEP * 1.45),
    new ShaderMaterial({
      ...see(false),
      uniforms: { time: s.time, open, heat },
      vertexShader: `varying vec2 q; void main(){ q = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
      fragmentShader: /* glsl */ `
        uniform float time, open, heat; varying vec2 q; ${NOISE}
        void main() {
          float r = length(q), w = n2(q * 5. + time * .4) - .5, g = n2(q * vec2(9., 22.) + 4.);
          float gap = open * .74 * sqrt(max(0., 1. - q.x * q.x * 1.45)), e = abs(q.y + w * .07) - gap;
          // wet lips around a throat that glows from below
          vec3 flesh = mix(vec3(.2, .0, .03), vec3(.72, .07, .13), g) * (.55 + .7 * smoothstep(.45, .0, e)) + vec3(1., .5, .5) * smoothstep(.82, .95, g) * .3;
          float ring = sin(length(q * vec2(1., 1.5)) * 26. + time * 9. + w * 5.);
          vec3 throat = mix(vec3(.03, .0, .015), vec3(1.7, .16, .06), heat * smoothstep(.2, 1., ring) * .8 + heat * .14);
          vec3 c = mix(flesh, throat, smoothstep(.02, -.03, e));
          c += vec3(2., .2, .12) * heat * smoothstep(.12, .0, abs(e)) * .8;
          float a = smoothstep(.98, .8, r + w * .25) * (.78 + .22 * smoothstep(.0, .4, open + heat));
          c += vec3(1.8, .12, .1) * heat * smoothstep(.16, .0, abs(r - .84)); 
          gl_FragColor = vec4(c * a, a);
        }`,
    }),
  );
  lips.position.y = 1.5;
  lips.renderOrder = 1;
  const teeth = new InstancedMesh(
    horn([v3(0, -30, 0), v3(16, 70, 0), v3(6, 160, 0), v3(-34, TALL, 0)], 21, 14),
    solid({ color: '#e2cda6', roughness: 0.32, normalMap: s.once('rock', rock).normalMap }),
    TEETH,
  );
  teeth.instanceMatrix.setUsage(DynamicDrawUsage);
  teeth.castShadow = true;
  teeth.frustumCulled = false;
  object.add(lips, teeth);
  const m = new Matrix4(),
    turn = new Quaternion(),
    up = v3(0, 1, 0);
  let out = 0;
  return {
    object,
    update(h, t) {
      const warn = h.st === 'warn',
        on = h.st === 'on',
        near = warn ? 1 - h.t / h.spec.warn : on ? 1 : 0;
      out += ((on ? 1 : warn ? 0.14 + near * 0.12 : 0) - out) * (on ? 0.55 : 0.14);
      open.value += ((on ? 0.8 : warn ? 0.5 + near * 0.5 : 0.09) - open.value) * 0.14;
      heat.value +=
        ((on ? 1 : warn ? 0.7 + 0.3 * Math.sin(t * (0.2 + near * 0.35)) : 0.16) - heat.value) * 0.3;
      teeth.visible = out > 0.01;
      for (let i = 0; i < TEETH; i++) {
        const a = ((i + 0.5) / TEETH) * Math.PI * 2,
          k = 0.72 + r(i + 3) * 0.36,
          shake = warn ? Math.sin(t * 1.4 + i * 2.3) * 5 * near : 0,
          // they lean in as they come up, so that they meet over the middle
          reach = 1 - 0.16 * out;
        turn.setFromAxisAngle(up, -a);
        m.compose(
          v3(Math.cos(a) * WIDE * reach, (out - 1) * TALL * k + shake, Math.sin(a) * DEEP * reach),
          turn,
          v3(k, k, k),
        );
        teeth.setMatrixAt(i, m);
      }
      teeth.instanceMatrix.needsUpdate = true;
    },
  };
}

/** A broken shrine wall with the dead built into it, and horns to land on. */
function wall(s: Shared): Prop<Wall> {
  const object = new Group(),
    body = new Group(),
    stone = s.once('rock', rock),
    dark = s.once('wallStone', () => solid({ ...stone, color: '#7d6a98', roughness: 0.88 })),
    bone = s.once('wallBone', () => solid({ color: '#c0a988', roughness: 0.5, normalMap: stone.normalMap })),
    FACE = -16; // where backs hit it
  const blocks: BufferGeometry[] = [],
    skulls: Matrix4[] = [];
  for (let row = 0, y = 0; row < 5; row++) {
    const h = 88 + r(row + 11) * 26;
    for (let i = -1, z = -350 + (row % 2) * -60; z < 60; i++) {
      const d = 105 + r(row * 7 + i) * 50,
        n = row * 9 + i;
      // the top is ragged
      if (row < 3 || r(n + 2) > (row - 2) * 0.36) {
        const w = 92 + r(n + 4) * 34;
        blocks.push(
          box(w, h - 4, d - 4)
            .rotateX((r(n + 6) - 0.5) * 0.05)
            .translate(FACE + w / 2 + r(n) * 9, y + h / 2, z + d / 2),
        );
        if (r(n + 5) > 0.45)
          skulls.push(put(FACE - 3, y + h / 2, z + d / 2, 0.95, -Math.PI / 2 + (r(n) - 0.5) * 0.5, 0, 0));
      }
      z += d;
    }
    y += h;
  }
  const spikes = [
    [70, -52],
    [150, 38],
    [205, -70],
    [285, -20],
    [320, 44],
    [120, -190],
    [260, -230],
  ].map(([y, z], i) =>
    horn(
      [v3(20, y, z), v3(-18, y - 5, z), v3(-40, y + 2, z), v3(-58 - r(i) * 16, y + 16, z)],
      12 + r(i + 2) * 4,
      10,
    ),
  );
  // two great tusks curling in over the top
  spikes.push(
    ...[-300, 20].map((z, i) =>
      horn([v3(60, 330, z), v3(70, 500, z), v3(10, 600 + i * 30, z), v3(-110, 640 + i * 30, z)], 34),
    ),
  );
  const head = s.once('wallSkull', skull),
    add = (q: Mesh) => {
      q.castShadow = q.receiveShadow = true;
      body.add(q);
    };
  add(new Mesh(merge(blocks), dark));
  add(new Mesh(merge(spikes), bone));
  body.add(
    spread(head.bone, bone, skulls),
    spread(
      head.holes,
      s.once('wallHoles', () => solid({ color: '#0c0208', roughness: 1 })),
      skulls,
    ),
  );
  // what the last few to hit it left behind
  const gore = s.once('wallGore', () =>
    solid({
      alphaTest: 0.5,
      roughness: 0.18,
      map: painted(256, 512, (c) => {
        const blob = (x: number, y: number, q: number) => {
          c.beginPath();
          c.arc(x, y, q, 0, 7);
          c.fill();
        };
        for (const [col, k] of [
          ['#5c0012', 1],
          ['#a80020', 0.78],
        ] as const) {
          c.fillStyle = col;
          blob(128, 120, 62 * k);
          for (let i = 0; i < 34; i++) {
            const a = i * 2.4,
              d = 50 + r(i) * 66;
            blob(128 + Math.cos(a) * d, 120 + Math.sin(a) * d, (3 + r(i + 5) * 17) * k);
          }
          for (let i = 0; i < 9; i++) {
            const x = 72 + i * 14,
              l = 120 + r(i + 8) * 250,
              w = (3 + r(i + 1) * 7) * k;
            c.fillRect(x - w, 120, w * 2, l);
            blob(x, 120 + l, w * 1.5);
          }
        }
      }),
    }),
  );
  const marks = [0, 1, 2, 3].map((i) => {
    const q = new Mesh(new PlaneGeometry(230, 460).translate(0, -120, 0).rotateY(-Math.PI / 2), gore);
    q.position.set(FACE - 1 - i * 0.6, 0, 0);
    q.receiveShadow = true;
    q.visible = false;
    body.add(q);
    return q;
  });
  object.add(body);
  let seen = 0,
    shock = 0;
  return {
    object,
    update(w, t) {
      if (w.hits > seen) {
        const q = marks[(w.hits - 1) % marks.length];
        q.visible = true;
        q.position.y = 150 - w.y;
        q.position.z = (r(w.hits) - 0.5) * 70 - 10;
        q.scale.setScalar(0.85 + r(w.hits + 4) * 0.4);
        shock = 1;
      } else if (w.hits < seen) for (const q of marks) q.visible = false; // a new match
      seen = w.hits;
      shock *= 0.86;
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
  // the eye
  vec2 e=q/.27; float lid=mix(1.,.04,blink), sh=abs(e.y)-lid*(1.-pow(abs(e.x)/1.55,2.))*.98;
  float in_=smoothstep(.03,-.03,sh)*step(abs(e.x),1.55);
  vec2 ip=e-look*vec2(.42,.2); float ir=length(ip), ia=atan(ip.y,ip.x);
  float vein=smoothstep(.55,.62,n(vec2(ia*6.,ir*2.6)+fbm(e*3.)*2.));
  vec3 ec=mix(vec3(1.,.86,.8),vec3(.8,.04,.13),clamp(vein*.75+pow(abs(e.x)/1.5,3.)+gore*.25,0.,1.));
  float fib=n(vec2(ia*14.,ir*3.-time*.9))*.6+n(vec2(ia*34.,ir*7.))*.4;
  vec3 irc=mix(vec3(1.,.13,.05),pal(ir*1.3-time*.22+fib*.35),.35+.55*trip)*(.35+fib*1.15);
  ec=mix(ec,irc,smoothstep(.72,.68,ir)); ec*=1.-.75*smoothstep(.07,0.,abs(ir-.7));
  float pup=length(ip*vec2(3.1+1.8*sin(time*.7),1.)); ec=mix(ec,vec3(.02,0.,.03),smoothstep(.56,.48,pup));
  ec+=smoothstep(.13,.07,length(ip-vec2(-.24,.27)))*.9; ec*=smoothstep(0.,-.5,sh)*.5+.5;
  c=mix(c,ec*.92,in_); c*=1.-.9*smoothstep(.09,0.,abs(sh))*step(abs(e.x),1.62);
  c+=vec3(1.,.12,.3)*.09/(abs(sh)+.16)*(1.-in_);
  return c;
}
`;

export const lake: Backdrop = {
  sky: SKY,
  skyHeight: 0.235,
  fog: { color: FOG, density: 0.00021 },
  build,
  objects: { boulder },
  hazards: { maw },
  wall,
};
