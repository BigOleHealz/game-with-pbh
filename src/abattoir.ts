// Hog Heaven: a slaughterhouse on a rooftop above the clouds. Carcasses ride past on hooks, a neon pig watches,
// and the blood spilled in the match fills the vats at the back.
import {
  AdditiveBlending,
  BoxGeometry,
  BufferGeometry,
  CatmullRomCurve3,
  CircleGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DynamicDrawUsage,
  Group,
  IcosahedronGeometry,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  Object3D,
  Path,
  PlaneGeometry,
  PointLight,
  Quaternion,
  RepeatWrapping,
  ShaderMaterial,
  Shape,
  SphereGeometry,
  TorusGeometry,
  TubeGeometry,
  Vector3,
} from 'three';
import { GROW, type Hazard, type StageObject, type Wall } from './arena.ts';
import type { Backdrop, Feast, Prop, Scenery } from './backdrops.ts';
import {
  keep,
  mistMaterial,
  NOISE,
  painted,
  rand as r,
  SCENERY,
  see,
  v3,
  shaftMaterial,
  type Shared,
} from './world/materials.ts';
import { part } from './world/ahead.ts';
import { chain, hook } from './world/butchery.ts';
import { both, copy, join, plate, rod, slab, turned } from './world/relics.ts';
import { of, stuff } from './world/stuff.ts';
import { floorMaterial, shadeSheet } from './world/floor.ts';
import { at, box, merge, put, shade, smears, spread } from './world/shapes.ts';

type P2 = [number, number];

const FOG = '#0a1f45';
/** The edges of the roof, and how high the hooks run. */
const BACK = -430,
  FRONT = 760,
  RAIL = 668;

const STEEL = '#8b98a6',
  IRON = '#434b58',
  DARK = '#262d3b',
  YELLOW = '#c08d16';
/** Neon, in linear light. */
const PINK = new Color(1.7, 0.05, 0.62),
  CYAN = new Color(0.04, 1.15, 1.5),
  LIME = new Color(0.75, 1.5, 0.05),
  WHITE = new Color(1.5, 1.35, 1.5),
  RED = new Color(1.9, 0.03, 0.05);

const neon = (c: Color) => new MeshBasicMaterial({ color: c.clone() });
/** Everything here that is not a drawing or a light: metal, meat, bone and paint. */
const stock = (s: Shared) => s.once('stock', () => stuff(s));
/** The same, for blades, which have to be seen coming in the dark. */
const bright = (s: Shared) => s.once('bright', () => stuff(s, { emissive: '#1f2832' }));
/** The same, for what stands far off. */
const remote = (s: Shared) => s.once('remote', () => stuff(s, {}, { far: true }));
/** Hogs, near and far. */
const HOG = (s: Shared) => s.once('hog', () => part('hog'));
const farHog = (s: Shared) => s.once('hogFar', () => part('farHog'));
/** A bent glass tube through some points. */
const tube = (pts: P2[], thick: number, closed = false) =>
  new TubeGeometry(
    new CatmullRomCurve3(
      pts.map(([x, y]) => v3(x, y, 0)),
      closed,
      'catmullrom',
      0.35,
    ),
    pts.length * 5,
    thick,
    6,
    closed,
  );
const round = (x: number, y: number, a: number, b: number, n = 14): P2[] =>
  Array.from({ length: n }, (_, i) => {
    const q = (i / n) * Math.PI * 2;
    return [x + Math.cos(q) * a, y + Math.sin(q) * b];
  });
const smooth = (k: number) => {
  const q = Math.min(1, Math.max(0, k));
  return q * q * (3 - 2 * q);
};

/** A cleaver as wide as a door. Its edge is y = 0. */
function cleaver(s: Shared) {
  const object = new Group(),
    glow = neon(CYAN),
    blade = new Shape();
  blade.moveTo(-118, 47);
  blade.quadraticCurveTo(0, 19, 118, 47);
  blade.lineTo(118, 262);
  blade.lineTo(-84, 262);
  blade.quadraticCurveTo(-118, 258, -118, 222);
  blade.closePath();
  blade.holes.push(new Path().absarc(-78, 218, 15, 0, Math.PI * 2, true));
  // cut out above the edge, which is ground down on both sides
  const g = s.once('cleaver', () => {
    const N = 24,
      low = (x: number) => 14 - 14 * (1 - (x / 118) ** 2),
      edge = new PlaneGeometry(236, 1, N, 3),
      p = edge.attributes.position,
      sides = both((q) => {
        const e = edge.clone(),
          v = e.attributes.position;
        for (let i = 0; i < p.count; i++) {
          const k = p.getY(i) + 0.5,
            // chipped by bones
            nick = k ? 0 : Math.max(0, r(i * 3) - 0.72) * 16;
          v.setXYZ(i, p.getX(i) * q, low(p.getX(i)) + k * 34 + nick, q * (0.4 + k * 6.1));
        }
        e.computeVertexNormals();
        return of(e, 'steel', '#e3e9ee', 0.62);
      });
    const slabs = [
      plate(blade, 13, 'steel', '#ced8e2', 0.1, 1.4, 20),
      ...sides,
      slab(236, 26, 24, 'iron', '#4c5563', 0.1, 4).translate(0, 256, 0),
      // the handle: two halves of wood, riveted to the steel
      slab(196, 40, 11, 'iron', '#59626f', 0, 4).rotateZ(-0.06).translate(214, 232, 0),
      ...both((q) =>
        slab(188, 44, 14, 'plank', '#4a2417', 0.34, 7)
          .rotateZ(-0.06)
          .translate(216, 232, q * 11),
      ),
      ...[150, 214, 278].map((x) =>
        rod(7, 7, 39, 'steel', '#b98d3e', 0, 14)
          .rotateX(Math.PI / 2)
          .translate(x, 236 - (x - 150) * 0.06, 0),
      ),
      ...[-70, 190].map((x) => of(new TorusGeometry(15, 5, 8, 18).translate(x, 276, 0), 'iron', IRON)),
    ];
    // bloodiest near the edge
    const all = join(slabs),
      { position, mat } = all.attributes;
    for (let i = 0; i < mat.count; i++)
      if (position.getY(i) < 230) mat.setZ(i, Math.max(0.06, 0.62 - position.getY(i) / 210));
    return all;
  });
  const body = new Mesh(g, bright(s)),
    trim = new Mesh(
      s.once('trim', () =>
        merge([
          tube(
            [
              [-118, 60],
              [-118, 222],
              [-84, 266],
              [0, 270],
              [118, 270],
              [118, 60],
            ],
            4.5,
          ).translate(0, 0, 9),
        ]),
      ),
      glow,
    ),
    links = new Mesh(
      s.once('hoist', () => {
        const q = chain(1300);
        return join([q.clone().translate(-70, 1575, 0), q.translate(190, 1575, 0)]);
      }),
      stock(s),
    );
  for (const q of [body, links]) q.castShadow = q.receiveShadow = true;
  object.add(body, trim, links);
  return { object, glow };
}

/** The neon pig: what its tubes are made of, and in which colour. */
const FACE = {
  head: [round(0, 0, 252, 212, 18)],
  ears: [-1, 1].map((q): P2[] => [
    [q * 214, 112],
    [q * 268, 196],
    [q * 276, 282],
    [q * 196, 258],
    [q * 122, 192],
  ]),
  snout: [round(0, -48, 98, 66), ...[-1, 1].map((q) => round(q * 36, -48, 13, 24, 8))],
  eyes: [-1, 1].map((q) => round(q * 104, 58, 44, 46)),
  brows: [-1, 1].map((q): P2[] => [
    [q * 172, 142],
    [q * 108, 122],
    [q * 48, 88],
  ]),
  grin: [
    [
      [-168, -88],
      [-120, -146],
      [-50, -176],
      [50, -176],
      [120, -146],
      [168, -88],
    ],
    [
      [-120, -146],
      [-92, -124],
      [-72, -166],
      [-44, -136],
      [-22, -178],
      [0, -142],
      [22, -178],
      [44, -136],
      [72, -166],
      [92, -124],
      [120, -146],
    ],
  ] as P2[][],
  hat: [
    [
      [-132, 224],
      [-138, 282],
      [-222, 332],
      [-168, 420],
      [-70, 402],
      [0, 446],
      [70, 402],
      [168, 420],
      [222, 332],
      [138, 282],
      [132, 224],
    ],
    [
      [-138, 264],
      [0, 284],
      [138, 264],
    ],
  ] as P2[][],
};
/** The cleaver in the pig's fist, at one of the angles that light up in turn. */
const chop = (a: number): P2[][] => {
  const turn = ([x, y]: P2): P2 => [
    352 + x * Math.cos(a) - y * Math.sin(a),
    -196 + x * Math.sin(a) + y * Math.cos(a),
  ];
  return [
    (
      [
        [-14, 0],
        [-14, 130],
        [-88, 130],
        [-96, 210],
        [-88, 318],
        [0, 322],
        [16, 318],
        [16, 130],
        [14, 0],
      ] as P2[]
    ).map(turn),
  ];
};

/** A sign the size of a building. */
function sign(s: Shared) {
  const object = new Group(),
    lit: { m: MeshBasicMaterial; c: Color }[] = [];
  const add = (paths: P2[][], c: Color, closed: boolean, thick = 8.5) => {
    const m = neon(c),
      q = new Mesh(merge(paths.map((p) => tube(p, thick, closed))), m);
    object.add(q);
    lit.push({ m, c });
    return lit.length - 1;
  };
  const back = new Shape();
  back.moveTo(-430, -330);
  back.lineTo(560, -330);
  back.lineTo(560, 300);
  back.quadraticCurveTo(420, 520, 40, 530);
  back.quadraticCurveTo(-360, 520, -430, 300);
  back.closePath();
  const board = new Mesh(
    join([
      plate(back, 30, 'paint', '#141b36', 0, 5, 16).translate(0, 0, -45),
      // seams between its sheets, the brackets that hold the tubes, and what it stands on
      ...[-250, -60, 130, 320].map((x) => slab(7, 760, 5, 'iron', '#1c2340', 0, 1).translate(x, 60, -29)),
      ...[-150, 110].map((y) => slab(980, 7, 5, 'iron', '#1c2340', 0, 1).translate(65, y, -29)),
      ...[...round(0, 0, 252, 212, 12), ...round(0, -48, 98, 66, 6), [-222, 332], [222, 332], [0, 446]].map(
        ([x, y]) =>
          rod(4, 7, 34, 'iron', '#59627c', 0, 8)
            .rotateX(Math.PI / 2)
            .translate(x, y, -16),
      ),
      ...[-380, -130, 130, 380, 520].flatMap((x) => [
        slab(24, 420, 24, 'iron', '#2b3350').translate(x, -340, -80),
        slab(16, 480, 16, 'iron', '#2b3350').rotateX(0.5).translate(x, -330, -190),
      ]),
      slab(1080, 12, 90, 'iron', '#2b3350').translate(65, -368, 0),
    ]),
    remote(s),
  );
  board.renderOrder = 0.2;
  object.add(board);
  const face = [
    add(FACE.head, PINK, true, 11),
    add(FACE.ears, PINK, false, 10),
    add(FACE.snout, new Color(1.9, 0.32, 0.8), true),
  ];
  add(FACE.hat, WHITE, false);
  add(FACE.grin, WHITE, false, 6.5);
  const eyes = add(FACE.eyes, LIME, true),
    brows = add(FACE.brows, LIME, false, 10),
    chops = [0.62, 0.18, -0.3].map((a) => add(chop(a), CYAN, true));
  const pupils = [-104, 104].map((x) => {
    const q = new Mesh(new SphereGeometry(17, 12, 8), lit[eyes].m);
    q.position.set(x, 58, 4);
    object.add(q);
    return q;
  });
  // light spilling onto the board and into the haze
  const halo = painted(1024, 1024, (c) => {
    c.translate(490, 560);
    c.scale(0.84, -0.84);
    c.lineJoin = c.lineCap = 'round';
    const stroke = (paths: P2[][], col: string, closed: boolean) => {
      c.strokeStyle = c.shadowColor = col;
      for (const [w, blur, a] of [
        [16, 70, 0.5],
        [12, 26, 0.55],
      ]) {
        c.lineWidth = w;
        c.shadowBlur = blur;
        c.globalAlpha = a;
        for (const p of paths) {
          c.beginPath();
          p.forEach((q) => c.lineTo(...q));
          if (closed) c.closePath();
          c.stroke();
        }
      }
    };
    stroke([...FACE.head, ...FACE.ears, ...FACE.snout], '#ff1f96', true);
    stroke([...FACE.hat, ...FACE.grin], '#b9a6ff', false);
    stroke([...FACE.eyes, ...FACE.brows], '#a8ff20', false);
    stroke(chop(0.18), '#18c8ff', true);
  });
  const haze = new MeshBasicMaterial({
      map: halo,
      transparent: true,
      blending: AdditiveBlending,
      depthWrite: false,
      fog: false,
    }),
    wash = new Mesh(new PlaneGeometry(1024 / 0.84, 1024 / 0.84), haze);
  wash.position.set((512 - 490) / 0.84, (560 - 512) / 0.84, 14);
  wash.renderOrder = 1;
  object.add(wash);
  // bulbs that chase each other round the edge
  const spots = back.getSpacedPoints(76),
    bulbs = new InstancedMesh(new SphereGeometry(9, 8, 6), new MeshBasicMaterial(), spots.length),
    on = new Color(1.9, 1.2, 0.2),
    off = new Color(0.16, 0.07, 0.03);
  spots.forEach((q, i) => {
    bulbs.setMatrixAt(i, new Matrix4().makeTranslation(q.x, q.y, -20));
    bulbs.setColorAt(i, off);
  });
  bulbs.frustumCulled = false;
  object.add(bulbs);
  let beat = -1;
  return {
    object,
    update(t: number, look: [number, number], shock: number, blink: number) {
      // it chops now and then, and goes wild when something violent happens
      const pace = shock > 0.12 ? 5 : 11,
        step = Math.floor(t / pace),
        frame = shock > 0.12 ? [0, 1, 2, 2, 1][step % 5] : [0, 0, 0, 0, 0, 0, 1, 2, 2, 2, 1][step % 11],
        // one tube has a loose wire
        bad = r(Math.floor(t / 4)) > 0.965 ? 0.25 : 1;
      chops.forEach((n, i) => lit[n].m.color.copy(lit[n].c).multiplyScalar(i === frame ? 1 : 0.07));
      for (const n of face) lit[n].m.color.copy(lit[n].c).multiplyScalar(n === face[1] ? bad : 1);
      for (const n of [eyes, brows])
        lit[n].m.color
          .copy(LIME)
          .lerp(RED, Math.min(1, shock * 1.6))
          .multiplyScalar(1 - 0.85 * blink);
      haze.color.setScalar((0.8 + 0.5 * shock) * (0.85 + 0.15 * bad));
      pupils.forEach((q, i) => {
        q.position.x = (i ? 104 : -104) + look[0] * 23;
        q.position.y = 52 + look[1] * 20;
        q.scale.setScalar(1 - 0.35 * shock);
      });
      const now = Math.floor(t / 7);
      if (now === beat) return;
      beat = now;
      spots.forEach((_, i) => bulbs.setColorAt(i, (i + now) % 4 < 2 ? on : off));
      bulbs.instanceColor!.needsUpdate = true;
    },
  };
}

/** The front of a tower, 8 windows across and 16 down: what it is made of, and what is lit. */
const facade = () => {
  const cell = (c: CanvasRenderingContext2D, draw: (i: number, x: number, y: number) => void) => {
    c.scale(2, 2);
    for (let i = 0; i < 128; i++) draw(i, (i % 8) * 32, Math.floor(i / 8) * 32);
  };
  const map = painted(512, 1024, (c) => {
      c.fillStyle = '#7d85a0';
      c.fillRect(0, 0, 512, 1024);
      cell(c, (i, x, y) => {
        c.fillStyle = `rgba(20,24,48,${0.1 + r(i + 200) * 0.3})`;
        c.fillRect(x, y, 32, 32);
        c.fillStyle = '#aab2c8'; // a sill, and a joint under every floor
        c.fillRect(x + 4, y + 23, 24, 2);
        c.fillStyle = '#0a0d1c';
        c.fillRect(x, y + 30, 32, 2);
        c.fillRect(x + 6, y + 7, 20, 16);
        if (r(i + 31) > 0.86) {
          c.fillStyle = '#5a6176'; // something to keep them cool
          c.fillRect(x + 9, y + 17, 13, 9);
        }
        // rain has left streaks
        c.fillStyle = `rgba(4,5,16,${r(i + 77) * 0.55})`;
        c.fillRect(x + 6 + r(i) * 18, y + 24, 1.5 + r(i + 5) * 3, 32 * r(i + 8));
      });
    }),
    lit = painted(512, 1024, (c) => {
      c.fillStyle = '#000';
      c.fillRect(0, 0, 512, 1024);
      cell(c, (i, x, y) => {
        const on = r(i * 3 + 1);
        if (on < 0.66) return;
        c.globalAlpha = 0.25 + r(i + 60) * 0.65;
        const g = c.createLinearGradient(0, y + 7, 0, y + 23),
          col = ['#35d9ff', '#ff4fb8', '#ffc477', '#7a8cff', '#ffc477'][Math.floor(r(i + 9) * 5)];
        g.addColorStop(0, col);
        g.addColorStop(1, '#10142c');
        c.fillStyle = g;
        c.fillRect(x + 7, y + 8, 18, 14);
        c.fillStyle = '#000';
        c.globalAlpha = 0.85;
        c.fillRect(x + 15, y + 8, 1.4, 14);
        // someone is at home, or has drawn the blind
        if (r(i + 90) > 0.6) c.fillRect(x + 8, y + 8, 16, 4 + r(i + 91) * 6);
        if (r(i + 95) > 0.8) c.fillRect(x + 18, y + 13, 4, 9);
      });
    });
  for (const q of [map, lit]) q.wrapS = q.wrapT = RepeatWrapping;
  return { map, lit };
};
/** A tower whose roof is at y = 0, and goes down out of sight. */
function tower(kind: number) {
  const TALL = 3000,
    /** A block with windows as large as everyone else's. */
    block = (w: number, h: number, d: number) => {
      const g = box(w, h, d),
        { uv, normal } = g.attributes;
      for (let i = 0; i < uv.count; i++)
        uv.setXY(
          i,
          uv.getX(i) * Math.max(1, Math.round((normal.getX(i) ? d : w) / 37)) * 0.125,
          uv.getY(i) * Math.round(h / 37.5) * 0.0625,
        );
      return g;
    },
    plain = (g: BufferGeometry) => {
      const q = g.attributes.uv;
      for (let i = 0; i < q.count; i++) q.setXY(i, 0.003, 0.03); // unlit
      return g;
    };
  return merge([
    block(300, TALL, 300).translate(0, -TALL / 2, 0),
    // piers up the corners, ledges round it, and the parapet
    ...both((q) => both((e) => plain(box(20, TALL, 20).translate(q * 148, -TALL / 2 + 14, e * 148)))),
    ...[-160, -520, -1000, -1600].map((y) => plain(box(316, 14, 316).translate(0, y, 0))),
    ...both((q) => [
      plain(box(312, 30, 10).translate(0, 8, q * 151)),
      plain(box(10, 30, 312).translate(q * 151, 8, 0)),
    ]),
    ...[
      [
        block(190, 112, 190).translate(0, 56, 0),
        plain(box(200, 8, 200).translate(0, 114, 0)),
        plain(box(90, 80, 90).translate(20, 150, 0)),
        plain(new CylinderGeometry(3, 6, 330, 6).translate(20, 340, 0)),
        ...[220, 290, 360].map((y) => plain(box(44, 3, 3).translate(20, y, 0))),
      ],
      [
        // a water tank on legs
        plain(new CylinderGeometry(70, 70, 120, 16).translate(-50, 140, 0)),
        plain(new ConeGeometry(84, 50, 16).translate(-50, 225, 0)),
        ...[90, 140, 190].map((y) => plain(new CylinderGeometry(72.5, 72.5, 5, 16).translate(-50, y, 0))),
        ...both((q) => both((e) => plain(box(10, 90, 10).translate(-50 + q * 46, 42, e * 46)))),
        plain(box(120, 5, 5).rotateZ(0.7).translate(-50, 42, 47)),
        plain(box(120, 5, 5).rotateZ(-0.7).translate(-50, 42, 47)),
        plain(new CylinderGeometry(3, 4, 190, 6).translate(90, 95, 0)),
      ],
      [
        plain(box(330, 26, 330).translate(0, 0, 0)),
        block(75, 150, 75).translate(-80, 75, 0),
        block(75, 225, 75).translate(80, 112, 0),
        plain(box(84, 10, 84).translate(80, 226, 0)),
        plain(new CylinderGeometry(2, 3, 120, 5).translate(80, 285, 0)),
        ...[0, 1, 2].map((i) => plain(new CylinderGeometry(15, 15, 26, 10).translate(-30 + i * 34, 26, 100))),
      ],
    ][kind],
  ]);
}

/** Pictures for the signs in town. No words. */
const SIGNS: ((c: CanvasRenderingContext2D) => void)[] = [
  // a steak
  (c) => {
    c.ellipse(128, 128, 88, 66, -0.4, 0, 7);
    c.moveTo(120, 128);
    c.ellipse(104, 124, 20, 15, 0, 0, 7);
    c.moveTo(150, 168);
    c.quadraticCurveTo(186, 150, 186, 112);
  },
  // a bone
  (c) => {
    c.moveTo(84, 150);
    c.lineTo(156, 78);
    c.arc(172, 64, 20, 2.6, 6.6);
    c.arc(192, 88, 20, 5.2, 9);
    c.moveTo(172, 102);
    c.lineTo(102, 172);
    c.arc(88, 192, 20, 5.8, 9.7);
    c.arc(64, 170, 20, 2, 5.6);
  },
  // sausages
  (c) => {
    for (const [x, y] of [
      [62, 84],
      [128, 128],
      [194, 172],
    ]) {
      c.moveTo(x + 40, y + 14);
      c.ellipse(x, y, 42, 21, 0.35, 0.1, 6.3);
    }
  },
  // an eye
  (c) => {
    c.moveTo(30, 128);
    c.quadraticCurveTo(128, 30, 226, 128);
    c.quadraticCurveTo(128, 226, 30, 128);
    c.moveTo(166, 128);
    c.arc(128, 128, 38, 0, 6.3);
    c.moveTo(142, 128);
    c.arc(128, 128, 14, 0, 6.3);
  },
];

/** Rain and traffic move in the vertex shader, so they cost the processor nothing. `where` gives an offset from `o`,
 *  the place of each instance, and can use `time`. */
const drift = (s: Shared, where: string, color: string) =>
  new ShaderMaterial({
    ...see(true),
    uniforms: { time: s.time },
    vertexShader: /* glsl */ `
      uniform float time; varying vec2 vUv; varying vec3 vO;
      void main() { vUv = uv; vec3 o = instanceMatrix[3].xyz; vO = o; vec3 p = o + mat3(instanceMatrix) * position; ${where}
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); }`,
    fragmentShader: /* glsl */ `
      varying vec2 vUv; varying vec3 vO; void main() { vec2 q = abs(vUv * 2. - 1.); float a = (1. - q.x * q.x) * (1. - q.y * q.y); gl_FragColor = vec4(${color} * a, 1.); }`,
  });
const scatter = (n: number, g: BufferGeometry, m: ShaderMaterial, place: (i: number) => Vector3) => {
  const q = new InstancedMesh(g, m, n);
  for (let i = 0; i < n; i++) q.setMatrixAt(i, new Matrix4().setPosition(place(i)));
  q.frustumCulled = false;
  q.renderOrder = 1;
  return q;
};

/** Clouds far below, lit by the streets under them. */
const cloudMaterial = (s: Shared) =>
  new ShaderMaterial({
    uniforms: { time: s.time, fogColor: s.fogColor, fogDensity: s.fogDensity, spill: s.spill },
    vertexShader: `varying vec3 vAt; varying float vFar; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vAt = w.xyz; vec4 v = viewMatrix * w; vFar = -v.z; gl_Position = projectionMatrix * v; }`,
    fragmentShader: /* glsl */ `
      uniform float time, fogDensity, spill; uniform vec3 fogColor; varying vec3 vAt; varying float vFar; ${NOISE}
      void main() {
        vec2 p = vAt.xz * .0011 + vec2(time * .02, 0.);
        float w = n2(p * 2. + 7.), d = n2(p + w) * .55 + n2(p * 2.7 - w * .6) * .3 + n2(p * 7.) * .15;
        vec3 lamp = mix(vec3(.9, .04, .36), vec3(.02, .5, .75), smoothstep(.3, .7, n2(vAt.xz * .0006 + 3.)));
        lamp = mix(lamp, vec3(.95, .02, .05), spill * .6);
        vec2 g = abs(fract(vAt.xz * .0032) - .5);
        float street = smoothstep(.06, .0, min(g.x, g.y)) + .4;
        vec3 c = mix(lamp * street * .75, vec3(.09, .12, .3) + lamp * .34 * smoothstep(.75, .4, d), smoothstep(.32, .56, d));
        c += vec3(.12, .2, .42) * smoothstep(.6, .85, d);
        gl_FragColor = vec4(mix(fogColor, c, exp(-pow(vFar * fogDensity * .8, 2.))), .1);
      }`,
  });

/** Steam that rises and tears, one instance for each vent. */
const steamMaterial = (s: Shared) =>
  new ShaderMaterial({
    ...see(false),
    uniforms: { time: s.time },
    vertexShader: `varying vec2 vUv; varying float vId; void main(){ vUv = uv; vId = instanceMatrix[3].x * .013; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.); }`,
    fragmentShader: /* glsl */ `
      uniform float time; varying vec2 vUv; varying float vId; ${NOISE}
      void main() {
        float y = vUv.y, x = (vUv.x - .5) * 2. + (n2(vec2(vId, y * 2.2 - time * .5)) - .5) * y * 1.1;
        float d = n2(vec2(x * 2.2 + vId, y * 3. - time * .8)) * .6 + n2(vec2(x * 5., y * 7. - time * 1.5 + vId)) * .4;
        float a = smoothstep(.25, .8, d) * smoothstep(.16 + y * .7, .0, abs(x)) * smoothstep(0., .1, y) * smoothstep(1., .35, y) * .34;
        gl_FragColor = vec4(mix(vec3(.5, .16, .42), vec3(.16, .3, .5), clamp(y + sin(vId * 3.) * .4, 0., 1.)) * a, a);
      }`,
  });

const VAT = { r: 116, h: 430 };
/** Glass jars of blood. */
function vats(s: Shared, spots: P2[]) {
  const object = new Group(),
    where = spots.map(([x, z]) => put(x, 0, z)),
    around = (
      n: number,
      d: number,
      f: (x: number, z: number, a: number) => BufferGeometry | BufferGeometry[],
    ) =>
      Array.from({ length: n }, (_, i) => {
        const a = (i / n) * Math.PI * 2 + 0.3;
        return f(Math.cos(a) * d, Math.sin(a) * d, a);
      }).flat();
  object.add(
    spread(
      join([
        turned(
          [
            [0, 24],
            [VAT.r + 4, 24],
            [VAT.r + 5, 32],
            [VAT.r + 15, 32],
            [VAT.r + 17, 14],
            [VAT.r + 23, 8],
            [VAT.r + 23, -76],
            [70, -90],
            [90, -1400],
          ],
          'iron',
          IRON,
          0.25,
          28,
        ),
        turned(
          [
            [VAT.r + 4, VAT.h + 8],
            [VAT.r + 15, VAT.h + 10],
            [VAT.r + 17, VAT.h + 38],
            [VAT.r + 4, VAT.h + 50],
            [VAT.r * 0.62, VAT.h + 74],
            [VAT.r * 0.5, VAT.h + 96],
            [16, VAT.h + 104],
            [14, VAT.h + 800],
          ],
          'steel',
          STEEL,
          0.1,
          28,
        ),
        ...around(6, VAT.r + 8, (x, z) =>
          rod(5, 5, VAT.h + 10, 'steel', STEEL, 0.2, 8).translate(x, VAT.h / 2 + 24, z),
        ),
        ...around(18, VAT.r + 24, (x, z) =>
          of(new SphereGeometry(4.5, 6, 4).translate(x, -8, z), 'steel', '#a5afbb'),
        ),
        ...around(12, VAT.r + 17, (x, z) =>
          of(new SphereGeometry(4, 6, 4).translate(x, VAT.h + 24, z), 'steel', '#a5afbb'),
        ),
        // pipes that feed it, with a wheel to turn
        ...both((q) => [
          of(
            new TubeGeometry(
              new CatmullRomCurve3([
                v3(q * 50, VAT.h + 86, 30),
                v3(q * 60, VAT.h + 130, 36),
                v3(q * 130, VAT.h + 140, 40),
                v3(q * 172, VAT.h + 100, 40),
                v3(q * 176, VAT.h - 60, 40),
                v3(q * 176, -400, 40),
              ]),
              24,
              12,
              9,
            ),
            'iron',
            '#59414a',
            0.2,
          ),
          ...[60, 240, VAT.h - 40].map((y) => rod(17, 17, 12, 'iron', IRON, 0, 14).translate(q * 176, y, 40)),
          of(new TorusGeometry(19, 3.4, 8, 20).translate(q * 176, 150, 62), 'paint', '#a3121c'),
          rod(4, 4, 26, 'steel', STEEL, 0, 8)
            .rotateX(Math.PI / 2)
            .translate(q * 176, 150, 50),
          slab(36, 4, 4, 'paint', '#a3121c', 0, 1)
            .rotateZ(q)
            .translate(q * 176, 150, 62),
        ]),
      ]),
      stock(s),
      where,
    ),
    spread(
      new TorusGeometry(VAT.r + 11, 4, 6, 40).rotateX(Math.PI / 2).translate(0, 36, 0),
      neon(RED),
      where,
    ),
  );
  const level = { value: 0.2 },
    blood = new InstancedMesh(
      new CylinderGeometry(VAT.r - 3, VAT.r - 3, 1, 28, 1, false).translate(0, 0.5, 0),
      new ShaderMaterial({
        uniforms: { time: s.time, level },
        vertexShader: `varying vec3 vP; varying float vTop; varying vec3 vN; uniform float level;
          void main(){ vP = position * vec3(1., level * ${VAT.h.toFixed(1)}, 1.); vTop = normal.y; vN = normalize((viewMatrix * instanceMatrix * vec4(normal, 0.)).xyz);
          gl_Position = projectionMatrix * viewMatrix * instanceMatrix * vec4(vP + vec3(0., 24., 0.), 1.); }`,
        fragmentShader: /* glsl */ `
          uniform float time, level; varying vec3 vP; varying float vTop; varying vec3 vN; ${NOISE}
          void main() {
            float lit = pow(max(0., vN.z), 1.5), y = vP.y / ${VAT.h.toFixed(1)};
            float swirl = n2(vec2(vP.x * .03 + time * .2, vP.y * .025 - time * .5)) * .6 + n2(vP.xy * .07 - vec2(0., time * 1.4)) * .4;
            vec3 c = mix(vec3(.16, .0, .015), vec3(.8, .012, .05), lit * (.45 + swirl * .75));
            c += vec3(1.2, .1, .12) * smoothstep(.86, .93, swirl) * lit;
            // things that were never fished out turn over in it, and bump against the glass
            vec2 b = vec2(vP.x / 58. + sin(time * .4) * .3, (y - .14 - .05 * sin(time * .33)) * 5.2);
            float lump = n2(b * 2.6 + 3.), it = smoothstep(1.05, .7, length(b * vec2(1., 1.25)) + lump * .5);
            it = max(it, smoothstep(.2, .1, abs(b.x - .5 - sin(b.y * 3. + time * .5) * .12)) * smoothstep(1.7, 1.3, abs(b.y)));
            c *= 1. - it * .72;
            c += vec3(.5, .03, .05) * smoothstep(.05, .0, abs(it - .5)) * lit * .35;
            // bubbles
            vec2 g = vec2(vP.x * .06, vP.y * .035 - time * 1.5), f = fract(g) - .5; float id = h2(floor(g));
            c += vec3(1., .2, .2) * smoothstep(.2, .1, abs(length(f - (id - .5) * .4) - .12)) * step(.8, id) * lit * .7;
            c += vec3(1., .1, .14) * smoothstep(9., 0., level * ${VAT.h.toFixed(1)} - vP.y);
            if (vTop > .5) c = vec3(.9, .06, .1);
            gl_FragColor = vec4(c, .75);
          }`,
      }),
      where.length,
    ),
    glass = new InstancedMesh(
      new CylinderGeometry(VAT.r + 2, VAT.r + 2, VAT.h - 10, 32, 1, true).translate(0, VAT.h / 2 + 20, 0),
      new ShaderMaterial({
        ...see(true),
        uniforms: { time: s.time },
        vertexShader: `varying vec3 vN; varying vec2 vUv; void main(){ vUv = uv; vN = normalize((viewMatrix * instanceMatrix * vec4(normal, 0.)).xyz); gl_Position = projectionMatrix * viewMatrix * instanceMatrix * vec4(position, 1.); }`,
        // it is wet, so what it mirrors is broken up by drops that run down
        fragmentShader: `uniform float time; varying vec3 vN; varying vec2 vUv; ${NOISE}
          void main(){ float e = pow(1. - abs(vN.z), 2.4), run = n2(vec2(vUv.x * 90., vUv.y * 3. + time * .25)), x = vN.x + (run - .5) * .07;
          vec3 c = vec3(.08, .34, .46) * e * (.6 + run * .7) + vec3(.5, .75, .9) * (smoothstep(.055, .0, abs(x + .55)) + smoothstep(.02, .0, abs(x + .42)) * .5) * .5 + vec3(.9, .1, .5) * smoothstep(.045, .0, abs(x - .7)) * .55;
          vec2 g = vec2(vUv.x * 70., vUv.y * 40.), f = fract(g) - .5; float id = h2(floor(g));
          c += vec3(.35, .5, .6) * smoothstep(.22 * id, .0, length(f - (id - .5) * .5)) * step(.7, id) * .55;
          gl_FragColor = vec4(c, 1.); }`,
      }),
      where.length,
    );
  where.forEach((m, i) => {
    blood.setMatrixAt(i, m);
    glass.setMatrixAt(i, m);
  });
  glass.renderOrder = 1;
  for (const q of [blood, glass]) q.frustumCulled = false;
  object.add(blood, glass);
  return {
    object,
    fill(k: number, t: number) {
      level.value = 0.16 + 0.8 * k + 0.004 * Math.sin(t * 0.05);
    },
  };
}

/** Pigs on hooks, going past for ever. Big hits set them swinging. */
function line(s: Shared, n: number, gap: number, z: number, y: number, size: number, speed: number) {
  const object = new Group(),
    hogs = new InstancedMesh(
      s.once('hung', () => join([farHog(s).clone(), part('entrails')])),
      stock(s),
      n,
    ),
    hooks = new InstancedMesh(
      s.once('hangers', () =>
        join([
          hook(1.15).translate(0, 74, 0),
          chain(134).translate(20, 300, 0),
          // the trolley it rides on
          slab(56, 26, 22, 'paint', YELLOW, 0, 4).translate(20, 304, 0),
          ...both((q) => [
            slab(8, 50, 5, 'iron', IRON, 0, 2).translate(20 + q * 18, 326, 14),
            rod(11, 11, 8, 'steel', STEEL, 0, 16)
              .rotateX(Math.PI / 2)
              .translate(20 + q * 18, 344, 9),
          ]),
        ]),
      ),
      stock(s),
      n,
    );
  // a simpler hog casts the shadow
  const ghosts = new InstancedMesh(
    new SphereGeometry(38, 10, 8).scale(2.1, 1, 0.9),
    new MeshBasicMaterial({ colorWrite: false, depthWrite: false }),
    n,
  );
  ghosts.castShadow = true;
  for (const q of [hogs, hooks, ghosts]) {
    q.instanceMatrix.setUsage(DynamicDrawUsage);
    q.frustumCulled = false;
  }
  object.add(hogs, hooks, ghosts);
  const m = new Matrix4(),
    down = new Matrix4().makeRotationZ(-Math.PI / 2),
    q = new Quaternion(),
    axis = v3(0, 0, 1),
    pivot = 330;
  let swing = 0;
  return {
    object,
    update(t: number, shock: number) {
      swing = Math.max(swing * 0.985, shock);
      const all = n * gap;
      for (let i = 0; i < n; i++) {
        const x = ((((i * gap + t * speed) % all) + all) % all) - all / 2,
          a = Math.sin(t * 0.045 + i * 1.7) * (0.035 + swing * 0.24);
        q.setFromAxisAngle(axis, a);
        m.compose(
          v3(x + Math.sin(a) * pivot * size, y - Math.cos(a) * pivot * size, z),
          q,
          v3(size, size, size),
        );
        hooks.setMatrixAt(i, m);
        m.multiply(down); // head down
        hogs.setMatrixAt(i, m);
        ghosts.setMatrixAt(i, m);
      }
      ghosts.instanceMatrix.needsUpdate =
        hogs.instanceMatrix.needsUpdate =
        hooks.instanceMatrix.needsUpdate =
          true;
    },
  };
}

function build(s: Shared): Scenery {
  const root = new Group(),
    add = <T extends Object3D>(o: T) => (root.add(o), o),
    W = 5200,
    made = stock(s),
    /** Would be lost in the floor's reflection. */
    small: Object3D[] = [],
    shafts: Object3D[] = [];

  // the roof
  const deck = new PlaneGeometry(W, FRONT - BACK).rotateX(-Math.PI / 2).translate(0, 0, (FRONT + BACK) / 2),
    p = deck.attributes.position;
  for (let i = 0; i < p.count; i++) deck.attributes.uv.setXY(i, p.getX(i) / 900, p.getZ(i) / 900);
  const floor = add(
    new Mesh(
      deck,
      floorMaterial(
        s,
        s.once('tiles', () => part('tiles')),
        1,
        '#6df0ff',
        '#6a7278',
        1,
      ),
    ),
  );
  floor.receiveShadow = true;
  floor.renderOrder = 0.25; // after all that stands on it
  // the slot that the saws run in
  add(
    new Mesh(
      join([
        ...both((q) => of(box(1640, 3, 8).translate(0, 0.4, q * 11), 'steel', STEEL, 0.3)),
        of(box(1640, 1, 15).translate(0, 0.3, 0), 'iron', '#08090c'),
        // drains beside it
        ...[-420, 420].flatMap((x) =>
          Array.from({ length: 9 }, (_, i) =>
            of(box(6, 3, 60).translate(x - 48 + i * 12, 0.5, 74), 'iron', '#5b6470', 0.35),
          ),
        ),
        ...[-420, 420].map((x) => of(box(112, 1, 62).translate(x, 0.3, 74), 'iron', '#050608')),
      ]),
      made,
    ),
  );
  small.push(add(shadeSheet(s, 1640, 30, 2.2)));
  // the back edge: a kerb painted with warning stripes, then a rail with a neon tube along it
  const kerb: BufferGeometry[] = [];
  for (let i = 0; i < W / 40; i++) {
    const g = new BoxGeometry(40, 46, 40),
      p = g.attributes.position;
    for (let k = 0; k < p.count; k++) p.setX(k, p.getX(k) + p.getY(k) * 0.7);
    // a corner is missing here and there
    if (r(i + 11) > 0.8)
      for (let k = 0; k < p.count; k++) if (p.getY(k) > 0 && p.getZ(k) > 0) p.setY(k, 23 - r(i) * 13);
    g.translate(-W / 2 + i * 40 + 20, 10, BACK);
    g.computeVertexNormals();
    kerb.push(of(g, 'paint', i % 2 ? '#c99a18' : '#17181d'));
  }
  const edge = add(new Mesh(join(kerb), made));
  edge.receiveShadow = true;
  const posts: BufferGeometry[] = [];
  for (let x = -2400; x <= 2400; x += 240)
    posts.push(
      rod(6, 7, 118, 'steel', STEEL, 0.1, 10).translate(x, 78, BACK),
      slab(34, 7, 30, 'iron', IRON, 0, 2).translate(x, 36, BACK),
      ...both((q) =>
        of(new SphereGeometry(3.4, 6, 5).translate(x + q * 12, 40, BACK + 9), 'steel', '#a5afbb'),
      ),
      // clips that hold the tube
      slab(9, 16, 13, 'iron', IRON, 0, 2).translate(x, 137, BACK),
    );
  for (const y of [70, 100])
    posts.push(
      rod(4, 4, W, 'steel', STEEL, 0.1, 8)
        .rotateZ(Math.PI / 2)
        .translate(0, y, BACK),
    );
  small.push(add(new Mesh(join(posts), made)));
  add(
    shade(
      merge([
        ...[70, 100, 138].map((y) => box(W, 9, 9).translate(0, y, BACK)),
        ...Array.from({ length: 21 }, (_, i) => box(12, 118, 12).translate(i * 240 - 2400, 78, BACK)),
      ]),
    ),
  );
  add(new Mesh(at(new CylinderGeometry(4.2, 4.2, W, 6), 0, 140, BACK, 0, 0, Math.PI / 2), neon(PINK)));

  // the frame that carries the hooks
  const beam = (w: number, h: number, d: number, x: number, y: number, z: number, c = DARK) =>
      slab(w, h, d, 'paint', c, 0, 2.5).translate(x, y, z),
    /** Struts that go up and down between two edges, `long` apart end to end. */
    lattice = (n: number, long: number, high: number) =>
      Array.from({ length: n }, (_, i) => {
        const step = long / n;
        return of(
          box(Math.hypot(step, high), 9, 9)
            .rotateZ((i % 2 ? 1 : -1) * Math.atan2(high, step))
            .translate((i + 0.5) * step - long / 2, 0, 0),
          'paint',
          DARK,
        );
      });
  const frame: BufferGeometry[] = [
    beam(W, 12, 54, 0, RAIL + 18, -300),
    beam(W, 40, 10, 0, RAIL, -300),
    beam(W, 12, 54, 0, RAIL - 18, -300),
    beam(W, 14, 30, 0, RAIL + 112, -300),
    ...lattice(44, W, 76).map((g) => g.translate(0, RAIL + 65, -300)),
  ];
  for (const q of [-1, 1]) {
    const x = q * 1040,
      tall = RAIL + 60;
    frame.push(
      beam(16, tall, 60, x - 40, tall / 2, -330),
      beam(16, tall, 60, x + 40, tall / 2, -330),
      ...both((e) =>
        lattice(9, tall - 40, 68).map((g) =>
          g.rotateZ(Math.PI / 2).translate(x, tall / 2 + 20, -330 + e * 22),
        ),
      ),
      slab(150, 26, 130, 'iron', '#555e6b', 0.2, 4).translate(x, 13, -330),
      ...both((e) =>
        both((f) => rod(8, 8, 12, 'steel', '#a5afbb', 0, 6).translate(x + e * 62, 31, -330 + f * 52)),
      ),
      beam(20, 300, 24, 0, 0, 0)
        .rotateZ(q * 0.75)
        .translate(x - q * 100, RAIL - 90, -330),
    );
  }
  const truss = add(new Mesh(join(frame), made));
  truss.receiveShadow = true;
  add(
    shade(
      merge([
        box(W, 48, 40).translate(0, RAIL, -300),
        ...both((q) => box(90, RAIL, 60).translate(q * 1040, RAIL / 2, -330)),
      ]),
    ),
  );
  for (const [x, c] of [
    [-1040, CYAN],
    [1040, PINK],
  ] as const)
    add(new Mesh(new CylinderGeometry(9, 9, 480, 8).translate(x, 330, -288), neon(c)));
  const near = line(s, 9, 560, -300, RAIL - 8, 1.12, 1.1);
  add(near.object);
  const jars = vats(s, [
    [-560, -720],
    [560, -720],
    [-1160, -800],
    [1160, -800],
  ]);
  add(jars.object);

  // the town
  const front = facade(),
    concrete = new MeshLambertMaterial({
      color: '#3a4470',
      map: front.map,
      emissive: '#a9aed0',
      emissiveMap: front.lit,
    }),
    towers = [0, 1, 2].map(tower),
    shape = (x: number, y: number, z: number, w: number) =>
      new Matrix4().makeTranslation(x, y, z).multiply(new Matrix4().makeScale(w, 1, w));
  concrete.onBeforeCompile = (q) => {
    q.fragmentShader = keep(q.fragmentShader, SCENERY);
  };
  // the ones that carry signs, then a crowd behind them: x, height, z, width, sign
  const big: [number, number, number, number, number][] = [
    [-1330, 700, -1900, 1.35, 0],
    [1420, 420, -1750, 1.4, 1],
    [-2150, 330, -2000, 1.6, 2],
    [2350, 1000, -2300, 1.6, 3],
    [-3000, 1250, -3000, 1.9, 1],
    [3100, 460, -2700, 1.8, 2],
    [-1250, 330, -3100, 1.4, 3],
    [1500, 520, -3900, 1.7, 2],
  ];
  towers.forEach((g, k) => {
    const where = big.filter((_, i) => i % 3 === k).map(([x, y, z, w]) => shape(x, y, z, w));
    for (let i = k; i < 60; i += 3) {
      const z = -3200 - r(i + 5) * 5200;
      where.push(
        shape((r(i * 7 + 2) - 0.5) * (4200 - z * 1.25), -150 + r(i + 1) ** 2 * 1050, z, 1.2 + r(i) * 1.4),
      );
    }
    // from near to far, so that little is painted over
    where.sort((a, b) => b.elements[14] - a.elements[14]);
    add(spread(g, concrete, where)).renderOrder = 0.4;
  });
  SIGNS.forEach((draw, k) => {
    const col = ['#ff2f86', '#ffe14a', '#ff7a2a', '#28e0ff'][k],
      map = painted(256, 256, (c) => {
        c.lineCap = c.lineJoin = 'round';
        c.strokeStyle = c.shadowColor = col;
        for (const [w, blur] of [
          [9, 34],
          [9, 14],
          [4, 0],
        ]) {
          c.lineWidth = w;
          c.shadowBlur = blur;
          if (!blur) c.strokeStyle = '#ffffff';
          c.beginPath();
          draw(c);
          c.stroke();
        }
      }),
      m = new MeshBasicMaterial({
        map,
        transparent: true,
        blending: AdditiveBlending,
        depthWrite: false,
        color: new Color(1.5, 1.5, 1.5),
      }),
      where = big.filter((q) => q[4] === k).map(([x, y, z, w]) => put(x, y - 210 * w, z + 152 * w, w * 1.05));
    const q = add(spread(new PlaneGeometry(330, 330), m, where));
    q.renderOrder = 1;
  });
  const pig = sign(s);
  pig.object.position.set(-20, 560, -1800);
  pig.object.scale.setScalar(1.05);
  add(pig.object);
  const block = add(
    new Mesh(
      // the building it stands on: shutters, vents and pipes on its top floor
      join([
        slab(1250, 2400, 420, 'stone', '#39405c', 0, 6).translate(0, -1040, -2050),
        slab(1290, 24, 460, 'stone', '#4a5272', 0, 4).translate(0, 164, -2050),
        slab(1270, 14, 440, 'stone', '#4a5272', 0, 3).translate(0, -96, -2050),
        ...[-440, -150, 140, 430].flatMap((x, i) => [
          slab(210, 170, 14, 'iron', '#20263d', 0, 3).translate(x, 30, -1838),
          ...Array.from({ length: 7 }, (_, k) =>
            slab(190, 13, 16, 'iron', i % 2 ? '#4c5878' : '#5a4660', 0, 3).translate(x, -36 + k * 22, -1834),
          ),
        ]),
        ...[-585, -298, 285, 580].flatMap((x) => [
          rod(9, 9, 900, 'iron', '#4a3a50', 0, 8).translate(x, -290, -1830),
          ...[110, -60].map((y) => rod(14, 14, 14, 'iron', '#59627c', 0, 8).translate(x, y, -1830)),
        ]),
        ...[-500, -330, 420].flatMap((x) => [
          slab(110, 80, 80, 'iron', '#59627c', 0, 5).translate(x, 216, -1960),
          rod(30, 30, 10, 'iron', '#20263d', 0, 16)
            .rotateX(Math.PI / 2)
            .translate(x, 216, -1918),
        ]),
      ]),
      remote(s),
    ),
  );
  block.renderOrder = 0.3;
  // lamps along its ledge, that light up the wall below
  add(
    new Mesh(
      merge([-440, -150, 140, 430].map((x) => box(150, 7, 7).translate(x, 134, -1822))),
      neon(new Color(1.3, 0.5, 0.95)),
    ),
  );
  // light from the sign on the clouds behind the towers, and traffic between them
  const sea = add(new Mesh(new PlaneGeometry(30000, 14000).rotateX(-Math.PI / 2), cloudMaterial(s)));
  sea.position.set(0, -640, BACK - 6900);
  sea.renderOrder = 0.5;
  for (const [z, y, h, col, a] of [
    [-1450, -160, 760, '#123a6e', 0.55],
    [-2650, 60, 1300, '#5a1260', 0.5],
    [-4300, 200, 1900, '#0f4f78', 0.55],
  ] as const) {
    const q = add(new Mesh(new PlaneGeometry(12000, h), mistMaterial(s, col, a)));
    q.position.set(0, y, z);
    q.renderOrder = 1;
  }
  // light from the sign, falling through the smoke towards the roof
  const beams = add(
    new Mesh(
      new PlaneGeometry(4600, 2100),
      shaftMaterial(s, { value: v3(-20, 640, -1790) }, '#e044b8', 0.17, 9),
    ),
  );
  beams.position.set(0, 760, -900);
  beams.renderOrder = 1;
  shafts.push(beams);
  // steam from the vents behind the rail
  const steam = add(
    spread(new PlaneGeometry(1, 1).translate(0, 0.5, 0), steamMaterial(s), [
      ...[-1420, -860, -250, 330, 900, 1500].map((x, i) =>
        new Matrix4()
          .makeScale(260 + r(i) * 160, 430 + r(i + 3) * 260, 1)
          .setPosition(x, -60, -520 - r(i + 6) * 80),
      ),
    ]),
  );
  steam.renderOrder = 2;
  shafts.push(steam);
  const lane = (i: number) => i % 5;
  add(
    scatter(
      110,
      new PlaneGeometry(74, 13),
      drift(
        s,
        `float way = mod(o.z, 2.) < 1. ? 1. : -1.; p.x = position.x + mod(o.x + way * time * (260. + mod(o.z, 7.) * 40.), 9000.) - 4500.; p.y += sin(o.x) * 26.;`,
        `(mod(vO.z, 2.) < 1. ? vec3(1.5, 1.4, 1.) : vec3(1.8, .1, .12))`,
      ),
      (i) =>
        v3(
          r(i * 3) * 9000,
          [120, 330, 560, -60, 820][lane(i)] + r(i + 4) * 22,
          -[1500, 2480, 3105, 1351, 3802][lane(i)],
        ),
    ),
  );
  const rain = add(
    scatter(
      260,
      new PlaneGeometry(1.7, 84),
      drift(
        s,
        `p.y = position.y + mod(o.y - time * (1500. + mod(o.x, 7.) * 60.), 1300.) - 60.;`,
        `vec3(.12, .3, .42)`,
      ),
      (i) => v3((r(i * 3) - 0.5) * 3600, r(i * 5) * 1300, -900 + r(i * 7) * 1150),
    ),
  );

  const lamps = (
    [
      ['#22c8ff', -720],
      ['#ff2f9c', 720],
    ] as const
  ).map(([c, x]) => {
    const l = add(new PointLight(c, 1, 1500, 1.1));
    l.position.set(x, 300, -230);
    return l;
  });
  return {
    object: root,
    unreflected: [floor, rain, sea, ...shafts, ...small],
    update(t, q) {
      lamps.forEach((l, i) => (l.intensity = 760 * (r(Math.floor(t / 3) + i * 50) > 0.97 ? 0.4 : 1)));
      pig.update(t, q.look, q.shock, q.blink);
      near.update(t, q.shock);
      jars.fill(q.spill, t);
    },
  };
}

/** Comes down off the line when it is due back. */
const fromAbove = (o: StageObject) => (1 - o.age / GROW) ** 1.5 * 720;

/** Frozen solid. */
function frozen(s: Shared): Prop<StageObject> {
  const object = new Group(),
    m = stuff(s, { emissive: '#04222f' }, { ice: true }),
    body = new Mesh(HOG(s), m);
  body.receiveShadow = true;
  // icicles under it, and a crust of ice round its feet
  const drips = new Mesh(
    s.once('icicles', () =>
      join([
        ...Array.from({ length: 15 }, (_, i) => {
          const h = 9 + r(i + 2) * 17;
          return of(
            new ConeGeometry(2.6 + r(i) * 1.6, h, 7)
              .rotateX(Math.PI)
              .translate(
                -52 + i * 8.4 + r(i + 5) * 5,
                -31 - h / 2 + Math.abs(i - 7) * 0.7,
                (r(i + 8) - 0.5) * 36,
              ),
            'bone',
            '#cfe6f2',
          );
        }),
        ...both((q) =>
          [32, -46].map((x) =>
            of(new SphereGeometry(13, 12, 7).scale(1.1, 0.5, 1).translate(x, -62, q * 18), 'bone', '#cfe6f2'),
          ),
        ),
      ]),
    ),
    m,
  );
  body.add(
    drips,
    shade(
      s.once('hogShade', () =>
        merge([
          new SphereGeometry(38, 14, 10).scale(1.9, 1, 0.9),
          new SphereGeometry(24, 10, 8).translate(70, 5, 0),
        ]),
      ),
    ),
  );
  object.add(body);
  return {
    object,
    update(o) {
      const hurt = o.hp < (o.spec.hp ?? 0);
      body.position.y = 52 + fromAbove(o);
      body.rotation.set(0, o.spec.x > 0 ? Math.PI : 0, 0);
      if (o.spec.x > 0) body.rotation.set(0, 0, 0);
      body.scale.set(o.spec.x > 0 ? -0.92 : 0.92, 0.92, 0.92);
      body.rotation.z = -o.rot;
      m.emissive.set(hurt ? '#5a0614' : '#04222f');
    },
  };
}

/** A drum of what they don't put in the sausages. */
function barrel(s: Shared): Prop<StageObject> {
  const object = new Group(),
    turn = new Group();
  const drum = new Mesh(
    s.once('drum', () =>
      join([
        turned(
          [
            [0, -58],
            [44, -58],
            [48.5, -60],
            [48.5, -55],
            [46, -53],
            [46, -26],
            [49.5, -22],
            [46, -18],
            [46, 10],
            [49.5, 14],
            [46, 18],
            [46, 45],
            [49, 47],
            [49, 51],
            [45, 51],
            [44, 40],
          ],
          'paint',
          '#aebb16',
          0.12,
          40,
        ),
        // a skull, so that nobody asks what is in it
        ...[
          of(new SphereGeometry(13, 18, 12).scale(1, 0.95, 0.3).translate(0, 1, 44.4), 'paint', '#17180f'),
          slab(13, 12, 5, 'paint', '#17180f', 0, 2).translate(0, -11, 45),
          ...both((q) =>
            of(new SphereGeometry(3.6, 10, 8).scale(1, 1.1, 0.5).translate(q * 5, 0, 48), 'paint', '#a3ae1c'),
          ),
          ...[-3.6, 0, 3.6].map((x) => slab(1.2, 6, 2, 'paint', '#a3ae1c', 0, 0.5).translate(x, -14, 47)),
        ],
        rod(6, 6, 5, 'iron', IRON, 0, 10)
          .rotateX(Math.PI / 2)
          .rotateY(1.2)
          .translate(43, -38, 17),
      ]),
    ),
    stock(s),
  );
  const guts = new Mesh(
    s.once('drumGuts', () => part('offal')),
    stock(s),
  );
  for (const q of [drum, guts]) q.castShadow = q.receiveShadow = true;
  turn.add(drum, guts);
  object.add(turn);
  return {
    object,
    update(o, t) {
      turn.position.y = 60 + fromAbove(o);
      turn.rotation.z = -o.rot;
      guts.position.y = Math.sin(t * 0.11) * 1.6;
    },
  };
}

/** A circular saw that comes up through the floor at one end and runs to the other. */
function saw(s: Shared): Prop<Hazard> {
  const object = new Group(),
    R = 92,
    TEETH = 26,
    disc = new Shape();
  for (let i = 0; i < TEETH; i++) {
    const a = (i / TEETH) * Math.PI * 2,
      b = ((i + 0.82) / TEETH) * Math.PI * 2;
    if (!i) disc.moveTo(R - 15, 0);
    disc.lineTo(Math.cos(b) * R, Math.sin(b) * R);
    disc.lineTo(Math.cos(a + 0.24) * (R - 15), Math.sin(a + 0.24) * (R - 15));
  }
  for (let i = 0; i < 5; i++)
    disc.holes.push(
      new Path().absarc(Math.cos(i * 1.2566) * 45, Math.sin(i * 1.2566) * 45, 9, 0, Math.PI * 2, true),
    );
  const m = stuff(s, { emissive: '#1f2832' }),
    blade = new Mesh(
      s.once('saw', () => {
        const all = join([
            plate(disc, 6, 'steel', '#dfe7ee', 0, 1, 8),
            // carbide, brazed to every tooth
            ...Array.from({ length: TEETH }, (_, i) => {
              const a = ((i + 0.74) / TEETH) * Math.PI * 2;
              return of(
                box(9, 5, 8.4)
                  .rotateZ(a)
                  .translate(Math.cos(a) * (R - 7), Math.sin(a) * (R - 7), 0),
                'steel',
                '#c9a04a',
              );
            }),
            ...both((q) => [
              rod(31, 34, 5, 'iron', '#59626f', 0.2, 30)
                .rotateX((q * Math.PI) / 2)
                .translate(0, 0, q * 5),
              rod(13, 13, 8, 'paint', '#a3121c', 0, 6)
                .rotateX(Math.PI / 2)
                .translate(0, 0, q * 9),
              ...[0, 1, 2, 3, 4, 5].map((i) =>
                rod(3.4, 3.4, 4, 'steel', '#a5afbb', 0, 6)
                  .rotateX(Math.PI / 2)
                  .translate(Math.cos(i * 1.047) * 23, Math.sin(i * 1.047) * 23, q * 8.5),
              ),
            ]),
          ]),
          { position, mat } = all.attributes;
        // it has been used
        for (let i = 0; i < mat.count; i++) {
          const x = position.getX(i),
            y = position.getY(i);
          mat.setZ(
            i,
            Math.max(
              mat.getZ(i),
              Math.min(0.55, (Math.hypot(x, y) / R - 0.45) * (0.6 + 0.6 * Math.sin(Math.atan2(y, x) * 3))),
            ),
          );
        }
        return all;
      }),
      m,
    ),
    rim = new Mesh(
      s.once('sawRim', () => new TorusGeometry(R - 24, 4.4, 8, 48)),
      neon(LIME),
    );
  blade.castShadow = true;
  const heat = { value: 0 },
    way = { value: 1 },
    track = new Mesh(
      new PlaneGeometry(1640, 60).rotateX(-Math.PI / 2),
      new ShaderMaterial({
        ...see(true),
        uniforms: { time: s.time, heat, way },
        vertexShader: `varying vec2 q; void main(){ q = vec2(position.x, uv.y * 2. - 1.); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
        // arrows running the way the saw will
        fragmentShader: `uniform float time, heat, way; varying vec2 q;
          void main(){ float a = fract((q.x * way - abs(q.y) * -26. ) / 90. - time * 3.2), f = smoothstep(.0, .2, a) * smoothstep(.62, .5, a);
          gl_FragColor = vec4(vec3(2.4, .5, .05) * heat * (f + .25) * smoothstep(1., .5, abs(q.y)), 1.); }`,
      }),
    );
  track.position.y = 2.5;
  track.renderOrder = 1;
  const wheel = new Group();
  wheel.add(blade, rim);
  object.add(wheel, track);
  let up = 0;
  return {
    object,
    update(h, t) {
      const warn = h.st === 'warn',
        on = h.st === 'on',
        near = warn ? 1 - h.t / h.spec.warn : 0,
        dir = Math.sign(h.spec.to! - h.spec.x!);
      way.value = dir;
      up += ((on ? 1 : warn ? 0.35 + near * 0.6 : 0) - up) * (warn ? 0.09 : 0.3);
      heat.value +=
        ((on ? 0.7 : warn ? 0.55 + 0.45 * Math.sin(t * (0.25 + near * 0.3)) : 0) - heat.value) * 0.2;
      object.visible = up > 0.01 || heat.value > 0.01;
      wheel.visible = up > 0.01;
      wheel.position.set(warn ? Math.sin(t * 2.3) * 2.5 * near : 0, -12 - (1 - up) * 96, 14);
      blade.rotation.z = -dir * t * 0.55;
      track.position.x = -h.x; // the track stays where it is
      m.color.set(on && (h.hurt[0] || h.hurt[1]) ? '#ff5a5a' : '#ffffff');
    },
  };
}

/** The cleaver comes down halfway between the fighters. */
function guillotine(s: Shared): Prop<Hazard> {
  const object = new Group(),
    { object: blade, glow } = cleaver(s),
    aim = { value: 0 },
    hit = { value: 0 };
  const mark = new Mesh(
    new CircleGeometry(1, 40).rotateX(-Math.PI / 2).scale(124, 1, 96),
    new ShaderMaterial({
      ...see(false),
      uniforms: { time: s.time, aim, hit },
      vertexShader: `varying vec2 q; void main(){ q = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
      // its shadow, and a dotted line to cut along
      fragmentShader: `uniform float time, aim, hit; varying vec2 q;
        void main(){ float r = length(q), a = atan(q.y, q.x);
          float ring = smoothstep(.12, .07, abs(r - .86)) * step(-.3, sin(a * 14. + time * 5.));
          float cut = smoothstep(.13, .06, abs(q.y)) * step(.0, sin(q.x * 26.)) * step(r, .74);
          float dark = smoothstep(1., .5, r) * aim * .85;
          vec3 c = (vec3(2.4, 1.7, .05) * ring + vec3(2., 1.9, 1.6) * cut) * smoothstep(.0, .2, aim) * (.85 + .15 * sin(time * 30.)) + vec3(2.4, 1.2, .6) * hit * smoothstep(1., .2, r);
          gl_FragColor = vec4(c, dark); }`,
    }),
  );
  mark.position.y = 3;
  mark.renderOrder = 2;
  blade.position.z = -34;
  object.add(mark, blade);
  let y = 1100;
  return {
    object,
    update(h, t) {
      const warn = h.st === 'warn',
        on = h.st === 'on',
        near = warn ? 1 - h.t / h.spec.warn : 0;
      aim.value = warn ? near : on ? 1 : aim.value * 0.88;
      hit.value = on ? 1 : hit.value * 0.86;
      if (on) y += (-22 - y) * 0.75;
      else if (warn) y += (372 + (near > 0.82 ? 70 : 0) - y) * 0.1;
      else if (h.t < h.spec.rest - 24) y += (1100 - y) * 0.05;
      blade.position.y = y;
      blade.position.x = warn ? Math.sin(t * 1.7) * 4 * near : 0;
      blade.rotation.z = warn ? Math.sin(t * 0.09) * 0.05 * (1 - near) : 0;
      blade.visible = y < 1050;
      glow.color.copy(CYAN).lerp(RED, aim.value);
      object.visible = aim.value > 0.01 || blade.visible;
    },
  };
}

/** A steel plate studded like a meat hammer, with the heads of the staff's favourites above it. */
function wall(s: Shared): Prop<Wall> {
  const object = new Group(),
    body = new Group(),
    X = -14, // where backs hit it
    parts: BufferGeometry[] = [];
  for (let i = 0; i < 4; i++)
    parts.push(
      slab(74, 452, 97, 'steel', i % 2 ? '#6d7988' : '#808c9a', 0.3, 4).translate(
        X + 37,
        226,
        -300 + i * 100,
      ),
    );
  for (let y = 40, row = 0; y < 440; y += 50, row++)
    for (let z = -330 + (row % 2) * 25; z < 48; z += 50) {
      // some are bent, and some have kept a piece of someone
      const used = r(row * 9 + z),
        stud = new CylinderGeometry(2.6, 24, 32, 4, 1)
          .rotateY(Math.PI / 4)
          .toNonIndexed()
          .rotateZ(Math.PI / 2 + (used > 0.9 ? 0.2 : 0));
      stud.computeVertexNormals();
      parts.push(
        of(stud.translate(X - 15, y, z), 'steel', '#a5b0bc', used > 0.62 ? 0.85 : 0.25 + used * 0.3),
      );
      if (used > 0.86)
        parts.push(
          of(
            new IcosahedronGeometry(8, 2)
              .scale(0.5, 1.5, 0.9)
              .rotateZ(used * 9)
              .translate(X - 17, y - 9, z + 3),
            'meat',
            '#6a1418',
            0.6,
          ),
        );
    }
  // what holds it up, seen from behind
  const BEHIND = X + 74;
  parts.push(
    slab(104, 22, 412, 'paint', DARK, 0.2, 4).translate(X + 37, 462, -150),
    ...[-344, 44].map((z) => slab(110, 474, 16, 'paint', DARK, 0.2, 4).translate(X + 37, 237, z)),
    ...[-300, -150, 0].flatMap((z) => [
      slab(26, 440, 10, 'paint', '#39435a', 0, 2).translate(BEHIND + 13, 226, z),
      slab(6, 440, 34, 'paint', '#39435a', 0, 2).translate(BEHIND + 26, 226, z),
      slab(14, 330, 14, 'paint', YELLOW, 0, 3)
        .rotateZ(0.5)
        .translate(BEHIND + 84, 144, z),
      slab(60, 12, 50, 'iron', IRON, 0, 3).translate(BEHIND + 162, 6, z),
    ]),
    ...[90, 230, 370].map((y) => slab(14, 22, 380, 'paint', '#39435a', 0, 2).translate(BEHIND + 8, y, -150)),
    ...[-225, -75].map((z) => rod(20, 20, 300, 'steel', '#7c8794', 0.1, 18).translate(BEHIND + 26, 200, z)),
    ...[-225, -75].map((z) => rod(26, 26, 40, 'paint', '#8a1a1e', 0, 18).translate(BEHIND + 26, 60, z)),
    // bolts round the front
    ...[14, 84, 154, 224, 294, 364, 434].flatMap((y) =>
      [-344, 44].map((z) =>
        rod(5, 5, 6, 'steel', '#a5afbb', 0, 6)
          .rotateZ(Math.PI / 2)
          .translate(X - 20, y, z),
      ),
    ),
  );
  const add = (g: BufferGeometry) => {
    const q = new Mesh(g, stock(s));
    q.receiveShadow = true;
    body.add(q);
  };
  add(s.once('wallPlate', () => join(parts)));
  body.add(shade(box(110, 474, 400).translate(X + 37, 237, -150)));
  // heads on the top edge, looking in
  add(
    s.once('wallHeads', () => {
      const one = part('severed');
      return join(
        [
          [-270, 0.92, 0.25],
          [-140, 1.1, -0.1],
          [-10, 0.96, -0.3],
        ].map(([z, k, turn]) => copy(one, X + 26, 473 + 58 * k, z, [k, k, k], turn)),
      );
    }),
  );
  const lamp = neon(LIME);
  for (const z of [-344, 44])
    body.add(
      new Mesh(
        s.once(`wallLamp${z}`, () => new CylinderGeometry(6, 6, 430, 8).translate(X - 22, 226, z)),
        lamp,
      ),
    );
  const show = smears(s, body, X - 14);
  object.add(body);
  return {
    object,
    update(w, t) {
      const shock = show(w);
      body.position.x = shock * (9 + 7 * Math.sin(t * 2.6));
      lamp.color.copy(LIME).lerp(RED, Math.min(1, shock * 1.5));
    },
  };
}

/** A hook for the loser, and the cleaver for what hangs on it. */
function finisher(s: Shared): Prop<Feast> {
  const object = new Group(),
    { object: blade, glow } = cleaver(s),
    rig = new Mesh(join([hook(2.1), chain(1100).translate(38, 1290, 0)]), stock(s));
  rig.castShadow = true;
  rig.position.z = 26;
  object.add(rig, blade);
  /** Height of the hook over the feet of whoever hangs on it. */
  const HANG = 205;
  /** While it is on offer, the hook comes down and swings over the loser's head. */
  let near = 0;
  return {
    object,
    update({ sim, part, n: at }, t) {
      const w = sim.f[sim.winner],
        v = sim.f[sim.winner ? 0 : 1],
        n = part === 'scene' ? at : 0,
        { beats, kill } = sim.arena.def.finisher!,
        caught = beats.find((b) => b.do === 'fly')!,
        ready = -v.lift + HANG;
      near += ((part === 'offer' ? 1 : 0) - near) * 0.08;
      object.visible = part === 'scene' || near > 0.01;
      blade.visible = part === 'scene';
      rig.rotation.z = part === 'scene' ? 0 : Math.sin(t * 0.05) * 0.035;
      if (part !== 'scene') {
        rig.position.set(v.x, 322 + 900 * (1 - near), -60);
        return;
      }
      rig.position.z = 26;
      if (n < caught.to) {
        rig.position.x = sim.arena.clamp(w.x + w.face * caught.x, caught.room ?? 130);
        rig.position.y = caught.height + HANG + 700 * (1 - smooth((n - 18) / 36));
      } else
        rig.position.set(v.x, ready + (n > kill.at + 24 ? Math.min(900, (n - kill.at - 24) * 9) : 0), 26);
      blade.rotation.y = -0.55 * w.face; // turned to the camera, which has moved round behind the winner
      const over = 455 + 720 * (1 - smooth((n - 112) / 34)),
        fall = Math.max(0, n - (kill.at - 5)) / 5;
      blade.position.set(
        v.x + (n > kill.at - 24 && n < kill.at - 5 ? Math.sin(t * 1.9) * 5 : 0),
        n > kill.at + 40
          ? Math.min(1200, 60 + (n - kill.at - 40) * 8)
          : over + (60 - over) * Math.min(1, fall * fall),
        -42,
      );
      glow.color.copy(n > kill.at - 30 ? RED : CYAN);
    },
  };
}

const SKY = `
vec3 sky(vec2 q){
  float t=time*.05, y=q.y+.2;
  vec3 c=mix(vec3(.01,.17,.27),vec3(.035,.02,.15),smoothstep(-.05,.5,y));
  c=mix(c,vec3(.42,.03,.3),smoothstep(.24,-.02,y)*.8);
  // stars, where the clouds let them through
  vec2 g=q*46.; float st=smoothstep(.975,1.,h(floor(g)))*smoothstep(.32,.0,length(fract(g)-.5))*(.6+.4*sin(time*3.+h(floor(g))*40.));
  c+=vec3(.7,.85,1.)*st*smoothstep(.2,.6,y);
  // the moon is a slice of ham
  vec2 m=q-vec2(.6,.17); m*=rot(.25); m.x*=.9; float a=atan(m.y,m.x), r=length(m)/(.23*(1.+.035*sin(a*3.+1.)+.02*sin(a*5.)));
  float in_=smoothstep(1.01,.985,r), meat=fbm(m*13.+fbm(m*7.)*2.), vein=smoothstep(.09,.0,abs(fbm(m*9.+vec2(3.,7.))-.5));
  vec3 ham=mix(vec3(.95,.36,.43),vec3(.76,.16,.27),smoothstep(.3,.7,meat));
  ham=mix(ham,vec3(1.,.8,.76),vein*.6); ham=mix(ham,vec3(.8,.02,.08),gore*.65+shock*.25);
  ham=mix(ham,vec3(1.,.88,.8),smoothstep(.86,.9,r)); ham=mix(ham,vec3(.6,.2,.16),smoothstep(.955,.975,r));
  float b=length((m-vec2(-.045,.03))*vec2(1.,1.2)); ham=mix(ham,vec3(1.,.93,.84),smoothstep(.052,.048,b)); ham=mix(ham,vec3(.55,.12,.16),smoothstep(.026,.022,b));
  c+=vec3(.9,.2,.42)*.13/(.25+max(0.,r-1.)*2.2)*(1.-in_);
  c=mix(c,ham,in_);
  // clouds slide across all of it, lit pink from the left and blue from the right
  float f=fbm(vec2(q.x*1.7+t*2.4,q.y*5.2)+fbm(q*2.6-t)*1.5), d=smoothstep(.46,.8,f);
  vec3 lit=mix(vec3(.5,.06,.42),vec3(.05,.33,.52),smoothstep(-.9,.9,q.x+f-.5));
  lit=mix(lit,pal(f+t*2.)*vec3(.6,.4,.7),trip*.45);
  c=mix(c,lit*(.35+1.1*smoothstep(.5,.95,f)),d*.72);
  // searchlights
  for(float i=0.;i<3.;i++){ vec2 o=q-vec2(-1.+i*.95,-.3); o*=rot(sin(time*(.21+i*.05)+i*2.)*.5); c+=mix(vec3(.1,.5,.7),vec3(.7,.1,.5),i*.5)*smoothstep(.02+o.y*.07,.0,abs(o.x))*step(0.,o.y)*.16*smoothstep(1.5,.1,o.y); }
  c+=vec3(.55,.5,.9)*shock*shock*d*.55; // sheet lightning
  return c;
}
`;

export const abattoir: Backdrop = {
  sky: SKY,
  skyHeight: 0.235,
  fog: { color: FOG, density: 0.00017 },
  damp: 0.8,
  light: {
    key: ['#e6efff', 2],
    back: ['#ff5cc0', 3.3],
    ambient: ['#2f8dff', '#4a0c4a', 0.8],
    around: {
      below: [0.03, 0.02, 0.1],
      above: [0.02, 0.12, 0.26],
      back: [2.4, 0.3, 1.5],
      front: [0.7, 1.4, 1.7],
    },
    drawn: { shade: [0.14, 0.24, 0.5], bounce: [0.5, 0.52, 0.8], rim: [0.1, 0.85, 1] },
  },
  build,
  objects: { hog: frozen, barrel },
  hazards: { saw, cleaver: guillotine },
  wall,
  finisher,
};
