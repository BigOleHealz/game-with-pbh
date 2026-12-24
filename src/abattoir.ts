// Hog Heaven: a slaughterhouse on a rooftop above the clouds. Carcasses ride past on hooks, a neon pig watches,
// and the blood spilled in the match fills the vats at the back.
import {
  AdditiveBlending,
  BufferGeometry,
  CatmullRomCurve3,
  CircleGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DynamicDrawUsage,
  ExtrudeGeometry,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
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
  mistMaterial,
  NOISE,
  painted,
  rand as r,
  see,
  solid,
  tiles,
  v3,
  type Shared,
} from './world/materials.ts';
import { floorMaterial } from './world/floor.ts';
import { at, box, dye, merge, put, smears, spread } from './world/shapes.ts';

type P2 = [number, number];

const FOG = '#0a1f45';
/** The edges of the roof, and how high the hooks run. */
const BACK = -430,
  FRONT = 760,
  RAIL = 668;

const STEEL = '#8fa0b4',
  DARK = '#1a2233',
  RAW = '#8c0a1e',
  BONE = '#ffe6cc';
/** Neon, in linear light. */
const PINK = new Color(1.7, 0.05, 0.62),
  CYAN = new Color(0.04, 1.15, 1.5),
  LIME = new Color(0.75, 1.5, 0.05),
  WHITE = new Color(1.5, 1.35, 1.5),
  RED = new Color(1.9, 0.03, 0.05);

const neon = (c: Color) => new MeshBasicMaterial({ color: c.clone() });
/** Metal, meat and bone: whatever colours its shapes were dyed. */
const dyed = (s: Shared) =>
  s.once('dyed', () => solid({ vertexColors: true, roughness: 0.42, metalness: 0.15 }));
const metal = (s: Shared) =>
  s.once('metal', () => solid({ vertexColors: true, roughness: 0.3, metalness: 0.62 }));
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

/** A pig, on its side as seen from above: tail at x = -80, snout at 100, opened up along the side that faces the viewer. */
const hog = (s: Shared) =>
  s.once('hog', () => {
    const skin = '#ff8fa6',
      ball = (q: number, x: number, y: number, z: number, k: [number, number, number], c: string, n = 14) =>
        dye(new SphereGeometry(q, n, 10).scale(...k).translate(x, y, z), c),
      both = <T>(f: (q: number) => T) => [-1, 1].map(f);
    return merge([
      ball(40, -4, 0, 0, [1.5, 1, 0.92], skin, 22),
      ball(35, -42, 3, 0, [1, 1, 1], skin, 18),
      ball(29, 57, 8, 0, [1.05, 1, 0.95], skin, 18),
      dye(at(new CylinderGeometry(14, 17, 24, 14), 86, 2, 0, 0, 0, -Math.PI / 2), '#ff6f8e'),
      ...both((q) => ball(3.6, 98, 3, q * 6, [0.5, 1.4, 1], '#4a0a1a', 8)),
      ...both((q) => dye(at(new ConeGeometry(12, 30, 4), 46, 38, q * 17, q * 0.5, 0, 0.5), '#e8617f')),
      ...both((q) =>
        both((e) => dye(at(box(17, 4, 3), 70, 17, q * 25, 0, 0, (e * Math.PI) / 4), '#2a0610')),
      ).flat(),
      ...both((q) =>
        [-46, 30].flatMap((x) => [
          dye(at(new CylinderGeometry(10, 7, 34, 8), x, -40, q * 17), skin),
          dye(at(new CylinderGeometry(7.5, 9, 11, 8), x, -61, q * 17), '#3a1420'),
        ]),
      ).flat(),
      dye(at(new TorusGeometry(9, 3, 6, 14), -80, 16, 0, 0, 0.6, 0), '#ff6f8e'),
      ball(30, -6, -5, 18, [1.45, 0.72, 0.78], RAW, 18),
      ball(22, -6, -5, 26, [1.5, 0.66, 0.75], '#3c0210', 14),
      ...[-34, -20, -6, 8, 22].map((x) =>
        dye(
          new TorusGeometry(17, 2.7, 6, 10, Math.PI)
            .rotateZ(-Math.PI / 2)
            .rotateY(-Math.PI / 2)
            .translate(x, -5, 27),
          BONE,
        ),
      ),
    ]);
  });

const LINK = 17;
/** A chain hanging down `long` from y = 0. */
const chain = (long: number) =>
  merge(
    Array.from({ length: Math.ceil(long / LINK) }, (_, i) =>
      dye(
        new TorusGeometry(6.4, 2.1, 5, 9)
          .scale(1, 1.6, 1)
          .rotateY(i % 2 ? Math.PI / 2 : 0)
          .translate(0, -9 - i * LINK, 0),
        STEEL,
      ),
    ),
  );
/** A butcher's hook. The lowest point of its bend is y = 0. */
const hook = (k = 1) =>
  merge([
    dye(new TorusGeometry(19, 4.6, 8, 18, Math.PI * 1.25).rotateZ(Math.PI * 0.95).translate(0, 22, 0), STEEL),
    dye(new ConeGeometry(4.6, 17, 8).rotateZ(0.25).translate(-20, 34, 0), '#ffffff'),
    dye(new CylinderGeometry(4.6, 4.6, 60, 8).translate(18, 52, 0), STEEL),
  ]).scale(k, k, k);

/** A cleaver as wide as a door. Its edge is y = 0. */
function cleaver(s: Shared) {
  const object = new Group(),
    glow = neon(CYAN),
    blade = new Shape();
  blade.moveTo(-118, 14);
  blade.quadraticCurveTo(0, -14, 118, 14);
  blade.lineTo(118, 262);
  blade.lineTo(-84, 262);
  blade.quadraticCurveTo(-118, 258, -118, 222);
  blade.closePath();
  blade.holes.push(new Path().absarc(-78, 218, 15, 0, Math.PI * 2, true));
  const edge = new Shape();
  edge.moveTo(-117, 14);
  edge.quadraticCurveTo(0, -14, 117, 14);
  edge.lineTo(117, 44);
  edge.quadraticCurveTo(0, 14, -117, 44);
  edge.closePath();
  const flat = (q: Shape, deep: number) =>
    new ExtrudeGeometry(q, { depth: deep, bevelEnabled: false, curveSegments: 12 }).translate(
      0,
      0,
      -deep / 2,
    );
  const g = s.once('cleaver', () =>
    merge([
      dye(flat(blade, 13), '#a9b8c9'),
      dye(flat(edge, 14.5), '#ffffff'),
      dye(box(236, 24, 22).translate(0, 256, 0), '#5d6c80'),
      dye(at(new CylinderGeometry(22, 27, 190, 10), 214, 232, 0, 0, 0, Math.PI / 2 - 0.06), '#5a1f16'),
      ...[160, 214, 268].map((x) =>
        dye(at(new CylinderGeometry(7, 7, 58, 8), x, 232, 0, Math.PI / 2), '#ffd76a'),
      ),
      // blood from the last customer
      ...[-92, -40, -14, 38, 66, 90].map((x, i) =>
        dye(
          new SphereGeometry(16 + r(i + 8) * 14, 12, 8)
            .scale(1, 1 + r(i) * 1.5, 0.32)
            .translate(x, 46 + r(i + 4) * 30, 0),
          '#c4001c',
        ),
      ),
    ]),
  );
  const body = new Mesh(g, metal(s)),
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
        return merge([q.clone().translate(-70, 1550, 0), q.translate(190, 1550, 0)]);
      }),
      metal(s),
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
    new ExtrudeGeometry(back, { depth: 30, bevelEnabled: false, curveSegments: 16 }).translate(0, 0, -60),
    solid({ color: '#141a38', roughness: 0.5, metalness: 0.3 }),
  );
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

/** Lit windows, 8 across and 16 down. */
const windows = () => {
  const t = painted(256, 512, (c) => {
    c.fillStyle = '#02040c';
    c.fillRect(0, 0, 256, 512);
    for (let i = 0; i < 128; i++) {
      const on = r(i * 3 + 1);
      if (on < 0.64) continue;
      c.globalAlpha = 0.35 + r(i + 60) * 0.65;
      c.fillStyle = ['#35d9ff', '#ff4fb8', '#ffd98a', '#7a8cff', '#ffd98a'][Math.floor(r(i + 9) * 5)];
      c.fillRect((i % 8) * 32 + 7, Math.floor(i / 8) * 32 + 8, on > 0.9 ? 25 : 17, 14);
    }
  });
  t.wrapS = t.wrapT = RepeatWrapping;
  return t;
};
/** A tower whose roof is at y = 0, and goes down out of sight. */
function tower(kind: number) {
  const TALL = 3000,
    main = box(300, TALL, 300).translate(0, -TALL / 2, 0),
    uv = main.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i), uv.getY(i) * 5);
  const plain = (g: BufferGeometry) => {
    const q = g.attributes.uv;
    for (let i = 0; i < q.count; i++) q.setXY(i, 0.005, 0.005); // unlit
    return g;
  };
  return merge([
    main,
    ...(
      [
        [
          box(190, 90, 190).translate(0, 45, 0),
          box(90, 80, 90).translate(20, 130, 0),
          new CylinderGeometry(3, 6, 330, 6).translate(20, 330, 0),
        ],
        [
          new CylinderGeometry(70, 70, 120, 12).translate(-50, 110, 0),
          new ConeGeometry(82, 50, 12).translate(-50, 195, 0),
          box(12, 60, 12).translate(-100, 25, 40),
          box(12, 60, 12).translate(0, 25, 40),
          new CylinderGeometry(3, 4, 190, 6).translate(90, 95, 0),
        ],
        [
          box(320, 26, 320).translate(0, 0, 0),
          box(60, 150, 60).translate(-80, 75, 0),
          box(60, 210, 60).translate(80, 105, 0),
        ],
      ][kind] as BufferGeometry[]
    ).map(plain),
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

const VAT = { r: 116, h: 430 };
/** Glass jars of blood. */
function vats(s: Shared, spots: P2[]) {
  const object = new Group(),
    where = spots.map(([x, z]) => put(x, 0, z)),
    ring = (y: number, h: number, q: number) =>
      dye(new CylinderGeometry(q, q, h, 28).translate(0, y, 0), y > 100 ? STEEL : DARK);
  object.add(
    spread(
      merge([
        ring(-30, 90, VAT.r + 22),
        ring(22, 16, VAT.r + 12),
        ring(VAT.h + 26, 30, VAT.r + 14),
        ring(VAT.h + 58, 40, VAT.r * 0.6),
        ...[0, 1, 2, 3, 4, 5].map((i) => {
          const a = (i / 6) * Math.PI * 2 + 0.3;
          return dye(
            new CylinderGeometry(5, 5, VAT.h, 6).translate(
              Math.cos(a) * (VAT.r + 7),
              VAT.h / 2 + 20,
              Math.sin(a) * (VAT.r + 7),
            ),
            STEEL,
          );
        }),
        dye(new CylinderGeometry(13, 13, 700, 8).translate(0, VAT.h + 420, 0), DARK),
        dye(new CylinderGeometry(70, 90, 1300, 10).translate(0, -720, 0), DARK),
      ]),
      metal(s),
      where,
    ),
    spread(
      new TorusGeometry(VAT.r + 13, 5, 6, 40).rotateX(Math.PI / 2).translate(0, 34, 0),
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
        vertexShader: `varying vec3 vN; void main(){ vN = normalize((viewMatrix * instanceMatrix * vec4(normal, 0.)).xyz); gl_Position = projectionMatrix * viewMatrix * instanceMatrix * vec4(position, 1.); }`,
        fragmentShader: `varying vec3 vN; void main(){ float e = pow(1. - abs(vN.z), 2.); vec3 c = vec3(.1, .5, .7) * e + vec3(.5, .75, .9) * smoothstep(.05, .0, abs(vN.x + .55)) * .55 + vec3(.9, .1, .5) * smoothstep(.04, .0, abs(vN.x - .7)) * .5; gl_FragColor = vec4(c, 1.); }`,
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
    hogs = new InstancedMesh(hog(s), dyed(s), n),
    hooks = new InstancedMesh(
      s.once('hangers', () =>
        merge([
          hook(1.15).translate(0, 74, 0),
          chain(150).translate(20, 300, 0),
          dye(box(56, 34, 30).translate(20, 312, 0), '#d9a51f'),
        ]),
      ),
      metal(s),
      n,
    );
  hogs.castShadow = size >= 1;
  for (const q of [hogs, hooks]) {
    q.instanceMatrix.setUsage(DynamicDrawUsage);
    q.frustumCulled = false;
  }
  object.add(hogs, hooks);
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
      }
      hogs.instanceMatrix.needsUpdate = hooks.instanceMatrix.needsUpdate = true;
    },
  };
}

const stripes = (s: Shared) =>
  s.once('stripes', () => {
    const t = painted(64, 64, (c) => {
      c.fillStyle = '#12131c';
      c.fillRect(0, 0, 64, 64);
      c.fillStyle = '#f2c21a';
      for (const x of [-64, 0, 64]) {
        c.beginPath();
        c.moveTo(x, 64);
        c.lineTo(x + 32, 64);
        c.lineTo(x + 96, 0);
        c.lineTo(x + 64, 0);
        c.fill();
      }
    });
    t.wrapS = t.wrapT = RepeatWrapping;
    return t;
  });

function build(s: Shared): Scenery {
  const root = new Group(),
    add = <T extends Object3D>(o: T) => (root.add(o), o),
    W = 5200;

  // the roof
  const deck = new PlaneGeometry(W, FRONT - BACK).rotateX(-Math.PI / 2).translate(0, 0, (FRONT + BACK) / 2),
    p = deck.attributes.position;
  for (let i = 0; i < p.count; i++) deck.attributes.uv.setXY(i, p.getX(i) / 900, p.getZ(i) / 900);
  const floor = add(new Mesh(deck, floorMaterial(s, s.once('tiles', tiles), 1, '#6df0ff', '#6a7278', 1)));
  floor.receiveShadow = true;
  // the slot that the saws run in
  add(
    new Mesh(
      merge([
        dye(box(1640, 2, 7).translate(0, 0.4, -11), STEEL),
        dye(box(1640, 2, 7).translate(0, 0.4, 11), STEEL),
        dye(box(1640, 1, 15).translate(0, 0.3, 0), '#05060c'),
      ]),
      metal(s),
    ),
  );
  // the back edge: warning stripes, then a rail with a neon tube along it
  const kerb = box(W, 46, 40);
  for (let i = 0; i < kerb.attributes.uv.count; i++)
    kerb.attributes.uv.setX(i, kerb.attributes.uv.getX(i) * (W / 70));
  const edge = add(new Mesh(kerb, solid({ map: stripes(s), roughness: 0.5 })));
  edge.position.set(0, 10, BACK);
  edge.castShadow = edge.receiveShadow = true;
  const posts: BufferGeometry[] = [];
  for (let x = -2400; x <= 2400; x += 240)
    posts.push(dye(new CylinderGeometry(6, 7, 118, 8).translate(x, 78, BACK), STEEL));
  for (const y of [70, 100])
    posts.push(dye(at(new CylinderGeometry(4, 4, W, 6), 0, y, BACK, 0, 0, Math.PI / 2), STEEL));
  add(new Mesh(merge(posts), metal(s))).castShadow = true;
  add(new Mesh(at(new CylinderGeometry(5, 5, W, 6), 0, 138, BACK, 0, 0, Math.PI / 2), neon(PINK)));

  // the frame that carries the hooks
  const beam = (w: number, h: number, d: number, x: number, y: number, z: number, c = DARK) =>
    dye(box(w, h, d).translate(x, y, z), c);
  const frame: BufferGeometry[] = [
    beam(W, 12, 54, 0, RAIL + 18, -300),
    beam(W, 40, 10, 0, RAIL, -300),
    beam(W, 12, 54, 0, RAIL - 18, -300),
  ];
  for (const q of [-1, 1]) {
    const x = q * 1040;
    frame.push(
      beam(18, RAIL + 60, 70, x - 26, (RAIL + 60) / 2, -330),
      beam(18, RAIL + 60, 70, x + 26, (RAIL + 60) / 2, -330),
      beam(52, RAIL + 60, 16, x, (RAIL + 60) / 2, -330),
      beam(130, 34, 120, x, 17, -330, STEEL),
      at(dye(box(20, 300, 24), DARK), x - q * 100, RAIL - 90, -330, 0, 0, q * 0.75),
    );
  }
  const truss = add(new Mesh(merge(frame), metal(s)));
  truss.castShadow = truss.receiveShadow = true;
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
  const lights = windows(),
    concrete = solid({ color: '#141d42', roughness: 0.7, emissive: '#8f96c0', emissiveMap: lights }),
    towers = [0, 1, 2].map(tower),
    shape = (x: number, y: number, z: number, w: number) =>
      new Matrix4().makeTranslation(x, y, z).multiply(new Matrix4().makeScale(w, 1, w));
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
    add(spread(g, concrete, where));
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
  add(
    new Mesh(
      merge([
        dye(box(1250, 2400, 420).translate(0, -1040, -2050), '#0d1430'),
        ...[-380, -130, 130, 380, 520].map((x) => dye(box(22, 340, 22).translate(x, 250, -1900), '#2a3458')),
      ]),
      metal(s),
    ),
  );
  // light from the sign on the clouds behind the towers, and traffic between them
  const sea = add(new Mesh(new PlaneGeometry(30000, 14000).rotateX(-Math.PI / 2), cloudMaterial(s)));
  sea.position.set(0, -640, BACK - 6900);
  for (const [z, y, h, col, a] of [
    [-1450, -160, 760, '#123a6e', 0.55],
    [-2650, 60, 1300, '#5a1260', 0.5],
    [-4300, 200, 1900, '#0f4f78', 0.55],
  ] as const) {
    const q = add(new Mesh(new PlaneGeometry(12000, h), mistMaterial(s, col, a)));
    q.position.set(0, y, z);
    q.renderOrder = 1;
  }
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
    unreflected: [floor, rain, sea],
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
    m = new MeshStandardMaterial({
      vertexColors: true,
      color: '#8fd0ff',
      roughness: 0.16,
      emissive: '#0b6fae',
      emissiveIntensity: 0.6,
    }),
    body = new Mesh(hog(s), m);
  body.castShadow = body.receiveShadow = true;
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
      m.emissive.set(hurt ? '#a0102c' : '#0b6fae');
    },
  };
}

/** A drum of what they don't put in the sausages. */
function barrel(s: Shared): Prop<StageObject> {
  const object = new Group(),
    turn = new Group();
  const drum = new Mesh(
    s.once('drum', () =>
      merge([
        dye(new CylinderGeometry(46, 46, 108, 22).translate(0, -5, 0), '#c7d620'),
        ...[-56, -22, 12, 46].map((y) =>
          dye(new TorusGeometry(47, 3.6, 6, 24).rotateX(Math.PI / 2).translate(0, y, 0), '#5c6a12'),
        ),
        dye(new CylinderGeometry(47, 47, 24, 22).translate(0, -5, 0), '#15170c'),
        // a skull, so that nobody asks what is in it
        dye(new SphereGeometry(13, 12, 8).scale(1, 0.95, 0.4).translate(0, 29, 46), '#15170c'),
        dye(box(13, 11, 6).translate(0, 17, 46), '#15170c'),
        ...[-5, 5].map((x) => dye(new SphereGeometry(3.4, 6, 5).translate(x, 28, 51), '#c7d620')),
      ]),
    ),
    metal(s),
  );
  const guts = new Mesh(
    s.once('drumGuts', () =>
      merge([
        dye(new CylinderGeometry(43, 43, 6, 20).translate(0, 48, 0), RAW),
        ...Array.from({ length: 9 }, (_, i) => {
          const a = i * 2.4,
            d = 8 + r(i) * 24;
          return dye(
            new TorusGeometry(13 + r(i + 3) * 7, 7, 7, 14)
              .rotateX(Math.PI / 2 + (r(i + 5) - 0.5) * 1.5)
              .translate(Math.cos(a) * d, 53 + r(i + 7) * 9, Math.sin(a) * d),
            ['#ff8fa0', '#e8617f', '#ffb0a8'][i % 3],
          );
        }),
        dye(new SphereGeometry(9, 10, 8).translate(18, 66, 24), '#ffffff'),
        dye(new SphereGeometry(4.5, 8, 6).translate(20, 67, 31), '#15101c'),
        // some has already found its way out
        ...[-20, -6, 30].map((x, i) =>
          dye(
            new CylinderGeometry(6, 3, 34 + i * 13, 7).translate(
              x,
              38 - i * 6,
              Math.sqrt(46 * 46 - x * x) + 1,
            ),
            i === 1 ? '#e8617f' : RAW,
          ),
        ),
      ]),
    ),
    dyed(s),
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
  const m = new MeshStandardMaterial({ vertexColors: true, roughness: 0.24, metalness: 0.6 }),
    blade = new Mesh(
      s.once('saw', () =>
        merge([
          dye(new ExtrudeGeometry(disc, { depth: 7, bevelEnabled: false }).translate(0, 0, -3.5), '#cfdbe8'),
          dye(new CylinderGeometry(68, 68, 8.5, 36).rotateX(Math.PI / 2), '#76879d'),
          dye(new CylinderGeometry(61, 61, 9.5, 36).rotateX(Math.PI / 2), '#a3b3c6'),
          ...[0.4, 1.9, 2.5, 4.4].map((a, i) =>
            dye(
              new SphereGeometry(11 + i * 2, 8, 6)
                .scale(1.5, 0.8, 0.4)
                .translate(Math.cos(a) * 74, Math.sin(a) * 74, 0),
              '#b3001a',
            ),
          ),
          ...[0, 1, 2, 3, 4].map((i) => {
            const a = (i / 5) * Math.PI * 2;
            return dye(at(box(20, 20, 11), Math.cos(a) * 42, Math.sin(a) * 42, 0, 0, 0, a), '#20293c');
          }),
          dye(new CylinderGeometry(26, 26, 13, 18).rotateX(Math.PI / 2), '#d3122e'),
        ]),
      ),
      m,
    ),
    rim = new Mesh(
      s.once('sawRim', () => new TorusGeometry(R - 20, 2.4, 6, 40)),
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
    parts.push(dye(box(74, 452, 94).translate(X + 37, 226, -300 + i * 100), i % 2 ? '#64748a' : '#7d8ea3'));
  for (let y = 40, row = 0; y < 440; y += 50, row++)
    for (let z = -330 + (row % 2) * 25; z < 48; z += 50)
      parts.push(
        dye(
          new ConeGeometry(25, 32, 4)
            .rotateY(Math.PI / 4)
            .rotateZ(Math.PI / 2)
            .translate(X - 15, y, z),
          r(row * 9 + z) > 0.8 ? '#8f2434' : '#b4c1d0',
        ),
      );
  parts.push(
    dye(box(104, 22, 412).translate(X + 37, 462, -150), DARK),
    ...[-344, 44].map((z) => dye(box(110, 474, 16).translate(X + 37, 237, z), DARK)),
  );
  const add = (g: BufferGeometry, m: MeshStandardMaterial) => {
    const q = new Mesh(g, m);
    q.castShadow = q.receiveShadow = true;
    body.add(q);
  };
  add(
    s.once('wallPlate', () => merge(parts)),
    metal(s),
  );
  // heads on the top edge, looking in
  const head = (z: number, k: number) => {
    const ball = (q: number, x: number, y: number, w: number, c: string) =>
        dye(new SphereGeometry(q, 14, 10).translate(x, y, w), c),
      g = merge([
        ball(46, 0, 0, 0, '#ff8fa6'),
        dye(at(new CylinderGeometry(22, 26, 36, 14), -46, -10, 0, 0, 0, Math.PI / 2), '#ff6f8e'),
        ...[-1, 1].flatMap((q) => [
          ball(5, -64, -8, q * 9, '#4a0a1a'),
          dye(at(new ConeGeometry(17, 44, 4), 8, 46, q * 26, q * 0.5, 0, 0), '#e8617f'),
          dye(at(box(6, 26, 6), -33, 14, q * 27, 0.8, 0, 0), '#2a0610'),
          dye(at(box(6, 26, 6), -33, 14, q * 27, -0.8, 0, 0), '#2a0610'),
        ]),
        dye(new CylinderGeometry(34, 22, 40, 12).translate(6, -46, 0), RAW),
      ]);
    return g.scale(k, k, k).translate(X + 20, 520, z);
  };
  add(
    s.once('wallHeads', () => merge([head(-270, 0.9), head(-140, 1.1), head(-10, 0.95)])),
    dyed(s),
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
    rig = new Mesh(merge([hook(2.1), chain(1100).translate(38, 1270, 0)]), metal(s));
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
        rig.position.x = sim.arena.clamp(w.x + w.face * caught.x, 130);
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
