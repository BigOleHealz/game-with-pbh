// Malpractice: an instrument tray in a giant's operating theatre. The patient is as big as a hill, has been opened from
// one end to the other, and is awake. Whoever is operating has noticed that something on the tray is moving.
import {
  BufferGeometry,
  CatmullRomCurve3,
  CircleGeometry,
  CylinderGeometry,
  Group,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  Object3D,
  PlaneGeometry,
  PointLight,
  ShaderMaterial,
  SphereGeometry,
  TubeGeometry,
  Vector3,
  type Material,
} from 'three';
import { GROW, type Hazard, type StageObject, type Wall } from './arena.ts';
import type { Backdrop, Feast, Prop, Scenery } from './backdrops.ts';
import { dishAt, halves, OP as P, taken } from './finishers/theatre.ts';
import { part } from './world/ahead.ts';
import { chain, hook } from './world/butchery.ts';
import { range } from './world/fairground.ts';
import { floorMaterial } from './world/floor.ts';
import { mistMaterial, NOISE, rand as r, see, shaftMaterial, v3, type Shared } from './world/materials.ts';
import { both, join, rod, slab } from './world/relics.ts';
import { put, shade, shaken, spread } from './world/shapes.ts';
import { of, stuff } from './world/stuff.ts';
import {
  bag,
  barrel,
  CHROME,
  clampArm,
  coils,
  dish,
  drip,
  eyeball,
  EYES,
  HOLE,
  jarEnds,
  jarGlass,
  jarSkin,
  lampHead,
  LAMPS7,
  lightbox,
  monitor,
  NEEDLE,
  plaster,
  plunger,
  retractor,
  ribs,
  SAW,
  sawBody,
  sawDisc,
  scalpel,
  tank,
  toeTag,
  TOOLS,
} from './world/surgery.ts';

const FOG = '#103334',
  BACK = -430,
  FRONT = 760;

const stock = (s: Shared) => s.once('ward', () => stuff(s, {}, { wear: -0.1 }));
/** What lies behind the fight, darker so that the fighters stand out from it. */
const remote = (s: Shared) =>
  s.once('wardFar', () => {
    const m = stuff(s, {}, { far: true, wear: -0.2 });
    m.color.set('#9fabaa');
    return m;
  });
/** Wet, and lit from inside. */
const innards = (s: Shared) =>
  s.once('innards', () => {
    const m = stuff(s, { emissive: '#2a0505' }, { wear: -0.3 });
    // duller than what comes out of the fighters, which has to stand out in front of it
    m.color.set('#8d7c90');
    return m;
  });
const smooth = (k: number) => {
  const q = Math.min(1, Math.max(0, k));
  return q * q * (3 - 2 * q);
};
const FLAT = `varying vec2 q; void main(){ q = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;

/** Glass, or what is in it: clear in the middle, and bright round the edge. */
const glass = (s: Shared, tint: [number, number, number], full = 0.3) =>
  new ShaderMaterial({
    ...see(false),
    uniforms: { time: s.time, tint: { value: new Vector3(...tint) }, full: { value: full } },
    vertexShader: `varying vec3 n, v, p; void main(){ p = position; vec4 m = modelViewMatrix * vec4(position, 1.); n = normalize(normalMatrix * normal); v = normalize(-m.xyz); gl_Position = projectionMatrix * m; }`,
    fragmentShader: `uniform float time, full; uniform vec3 tint; varying vec3 n, v, p; ${NOISE}
      void main(){ vec3 m = normalize(n); float f = 1. - abs(dot(m, normalize(v))), a = mix(full, .86, f * f);
        // a window on one side, a lamp on the other, and bubbles
        float w = smoothstep(.13, .05, abs(m.x + .52)) * .55 + smoothstep(.05, .0, abs(m.x - .66)) * .35;
        vec2 b = vec2(atan(p.x, p.z) * 3., p.y * .09 - time * 1.3); vec2 c = floor(b); float u = smoothstep(.17, .1, length(fract(b) - .5 + (h2(c) - .5) * .5)) * step(.8, h2(c + 4.));
        gl_FragColor = vec4(tint * a * (.45 + .75 * f) + vec3(.85, 1., .95) * (w + u * .25), a); }`,
  });
/** A soft glow that faces the camera. */
const haloed = (color: [number, number, number], size: number) => {
  const k = { value: 1 },
    object = new Mesh(
      new PlaneGeometry(2, 2),
      new ShaderMaterial({
        ...see(true),
        uniforms: { k, size: { value: size }, tint: { value: new Vector3(...color) } },
        vertexShader: `uniform float size; varying vec2 q; void main(){ q = position.xy; gl_Position = projectionMatrix * (modelViewMatrix * vec4(0., 0., 0., 1.) + vec4(q * size, 8., 0.)); }`,
        fragmentShader: `uniform float k; uniform vec3 tint; varying vec2 q; void main(){ float r = 1. - min(1., length(q)); gl_FragColor = vec4(tint * k * (r * r * .2 + pow(r, 7.) * .6), 0.); }`,
      }),
    );
  object.frustumCulled = false;
  object.renderOrder = 1.1;
  return { object, k };
};

/** Everything that is meant to be inside. It is all still working. */
function works(s: Shared) {
  const object = new Group(),
    m = innards(s),
    add = (g: BufferGeometry, x: number, y: number, z: number, k = 1, turn = 0) => {
      const q = new Mesh(g, m);
      q.position.set(x, y, z);
      q.scale.setScalar(k);
      q.rotation.z = turn;
      object.add(q);
      return q;
    },
    lungs = s.once('lung', () => part('lung')),
    pump = add(
      s.once('heart', () => part('heart')),
      -40,
      218,
      -790,
      1.02,
      0.12,
    ),
    air = [add(lungs, -250, 214, -880, 1.18), add(lungs, 84, 224, -930, 0.94)];
  air[0].scale.x *= -1;
  add(
    s.once('plumbing', () => part('plumbing')),
    300,
    236,
    -850,
    1.02,
  );
  const guts = [
    add(coils(1, 400, 130, 30), 300, 96, -800),
    add(coils(5, 330, 120, 26), 420, 160, -835),
    add(coils(9, 420, 90, 28), 60, 58, -775),
  ];
  let beat = 0,
    joy = 0;
  return {
    object,
    /** How hard it is beating right now, for whatever else goes with it. */
    pulse: 0,
    update(t: number, shock: number, gore: number) {
      joy = Math.max(joy * 0.99, shock);
      beat += 0.017 + gore * 0.011 + joy * 0.03;
      // lub, dub
      const k = beat % 1,
        lub = Math.exp(-(((k - 0.08) / 0.05) ** 2)) + 0.6 * Math.exp(-(((k - 0.26) / 0.06) ** 2));
      this.pulse = lub;
      pump.scale.set(1.04 + lub * 0.13, 1.04 - lub * 0.07, 1.04 + lub * 0.16);
      pump.rotation.y = Math.sin(t * 0.02) * 0.12;
      const breath = Math.sin(t * (0.028 + joy * 0.05)) * 0.5 + 0.5;
      air.forEach((q, i) => {
        const w = (i ? 0.94 : 1.18) * (0.94 + breath * 0.13);
        q.scale.set(i ? w : -w, w * 0.99, w * (0.95 + breath * 0.1));
      });
      guts.forEach((q, i) => {
        // it creeps
        q.rotation.z = Math.sin(t * 0.017 + i * 2.1) * 0.035;
        q.scale.set(
          1 + Math.sin(t * 0.031 + i * 1.7) * 0.03,
          1 + Math.sin(t * 0.043 + i) * 0.06 + shock * 0.08,
          1 + Math.sin(t * 0.037 + i * 3) * 0.1,
        );
      });
    },
  };
}

/** Who all of this belongs to. */
function awake(s: Shared) {
  const object = new Group(),
    far = remote(s),
    head = new Group();
  head.add(
    new Mesh(
      s.once('face', () => part('face')),
      far,
    ),
  );
  const eyes = both((q) => {
    const e = new Mesh(s.once('patientEye', eyeball), stock(s));
    e.position.set(q * EYES.x, EYES.y, EYES.z);
    head.add(e);
    return e;
  });
  head.position.set(-1010, 250, -905);
  head.scale.setScalar(0.98);
  object.add(head);
  const feet = both((q) => {
    const f = new Mesh(
      s.once('foot', () => part('foot')),
      far,
    );
    f.position.set(1290 + q * 122, 214 + q * 12, -800 - q * 26);
    f.scale.set(-q * 1.05, 1.05, 1.05);
    object.add(f);
    return f;
  });
  const tag = new Mesh(s.once('toeTag', toeTag), far);
  tag.position.set(1290 - 122 - 52, 320, -768);
  tag.scale.setScalar(1.15);
  object.add(tag);
  let fear = 0;
  return {
    object,
    update(t: number, shock: number, look: [number, number]) {
      fear = Math.max(fear * 0.985, shock);
      head.rotation.set(
        0.04 + Math.sin(t * 0.021) * 0.03 - fear * 0.12,
        0.52 + Math.sin(t * 0.013) * 0.08,
        Math.sin(t * 0.017) * 0.04 + Math.sin(t * 1.3) * fear * 0.03,
      );
      eyes.forEach((e, i) => {
        e.rotation.set(0.12 + Math.sin(t * 0.9 + i) * fear * 0.1, 0.3 + look[0] * 0.35, 0);
        e.scale.setScalar(1 + fear * 0.12);
      });
      feet.forEach(
        (f, i) => (f.rotation.z = Math.sin(t * (0.03 + fear * 0.3) + i * 2) * (0.03 + fear * 0.12)),
      );
      tag.rotation.z = Math.sin(t * 0.045) * (0.09 + fear * 0.5);
    },
  };
}

/** The hands that are doing it. They jump when something on the tray does. */
function surgeon(s: Shared) {
  const object = new Group(),
    m = stock(s),
    shape = s.once('hand', () => part('hand')),
    side = (q: number, tool: BufferGeometry) => {
      const arm = new Group(),
        fist = new Mesh(shape, m),
        holds = new Mesh(tool, m);
      fist.scale.x = q;
      arm.add(fist, holds);
      object.add(arm);
      return arm;
    },
    right = side(1, scalpel(250, 1.5, 0.5).rotateZ(-0.5).translate(-104, -196, 22)),
    left = side(
      -1,
      join(both((q) => clampArm(210, 190, 17, q).rotateZ(q * 0.14)))
        .rotateZ(0.42)
        .translate(66, -122, 18),
    );
  let jump = 0;
  return {
    object,
    update(t: number, shock: number) {
      jump = Math.max(jump * 0.94, shock);
      // cut, and cut, and pull
      const cut = (t % 420) / 420,
        stroke = smooth(cut * 4) * (1 - smooth(cut * 4 - 2.4));
      right.position.set(
        560 + Math.sin(t * 0.019) * 16 - stroke * 120,
        520 + Math.sin(t * 0.027) * 10 - stroke * 34 + jump * 90,
        -640,
      );
      right.rotation.set(
        0,
        -0.2,
        0.06 + Math.sin(t * 0.023) * 0.04 + stroke * 0.12 + Math.sin(t * 1.7) * jump * 0.05,
      );
      const tug = Math.max(0, Math.sin(t * 0.011)) ** 4;
      left.position.set(
        -560 + Math.sin(t * 0.016 + 2) * 18,
        530 + tug * 60 + Math.sin(t * 0.031) * 8 + jump * 80,
        -650,
      );
      left.rotation.set(0, 0.2, -0.05 - tug * 0.1 + Math.sin(t * 1.9) * jump * 0.05);
    },
  };
}

/** It goes up with every blow. */
function screen(s: Shared) {
  const object = new Group(),
    k = { shock: { value: 0 }, beat: { value: 0 }, gore: { value: 0 } },
    view = new Mesh(
      new PlaneGeometry(462, 304),
      new ShaderMaterial({
        uniforms: { time: s.time, ...k },
        vertexShader: FLAT,
        fragmentShader: `uniform float time, shock, beat, gore; varying vec2 q; ${NOISE}
          float line(float x){ float f = fract(x), a = 1. + gore; return a * (.5 * exp(-pow((f - .3) / .022, 2.)) - .26 * exp(-pow((f - .35) / .025, 2.)) + .1 * exp(-pow((f - .55) / .06, 2.))) + shock * .7 * (n2(vec2(x * 60., time)) - .5); }
          void main(){ float x = q.x * 1.3, run = fract(time * .22), here = q.x * .5 + .5, age = fract(run - here);
            float y = q.y - .18, d = abs(y - line(x + floor(time * .22) * 3.)) ;
            float glow = (smoothstep(.055, .0, d) + .22 * smoothstep(.3, .0, d)) * pow(1. - age, 1.6);
            vec3 tint = mix(vec3(.15, 1.5, .75), vec3(1.9, .16, .1), smoothstep(.45, .9, gore));
            vec3 c = vec3(.004, .03, .028) + vec3(.01, .075, .06) * (step(.94, fract(q.x * 7.)) + step(.94, fract(q.y * 5.)));
            c += tint * glow;
            // and a heart, in case somebody can't read it
            vec2 h = (q - vec2(.72, -.62)) * vec2(1.5, 1.) / (.17 + beat * .04); h.y -= .35 * sqrt(abs(h.x)); c += tint * smoothstep(1.05, .95, length(h));
            c += tint * .6 * step(.5, h2(floor(vec2(q.x * 26., q.y * 3. + floor(time * 3.))))) * step(abs(q.y + .68), .06) * step(q.x, .2) * step(-.86, q.x);
            c *= .85 + .15 * sin(q.y * 210.); gl_FragColor = vec4(c * smoothstep(1.02, .94, max(abs(q.x), abs(q.y))), .3); }`,
      }),
    ),
    halo = haloed([0.12, 0.8, 0.5], 420);
  view.position.z = 3;
  object.add(new Mesh(monitor(), remote(s)), view, halo.object);
  return {
    object,
    update(shock: number, beat: number, gore: number) {
      k.shock.value = shock;
      k.beat.value = beat;
      k.gore.value = gore;
      halo.k.value = 0.5 + beat * 0.5;
    },
  };
}

/** What somebody wanted to keep. */
function specimenJar(s: Shared) {
  const object = new Group(),
    inside = new Mesh(
      s.once('specimen', () => part('specimen')),
      s.once('pickled', () => stuff(s, { emissive: '#1a120a' }, { wear: -0.3 })),
    ),
    shell = new Mesh(
      s.once('jarGlass', jarGlass),
      s.once('brine', () => glass(s, [0.42, 0.62, 0.16], 0.26)),
    ),
    ends = new Mesh(s.once('jarEnds', jarEnds), stock(s));
  shell.renderOrder = 0.8;
  // what is drawn is the far side of the glass, but blood lands on the near one, and never on who is in there
  shell.userData.wet = s.once('jarSkin', jarSkin);
  inside.userData.dry = true;
  object.add(inside, shell, ends);
  return { object, inside, ends };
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
        s.once('drain', () => part('drain')),
        1,
        '#c8fff0',
        '#6c8683',
      ),
    ),
  );
  floor.receiveShadow = true;
  floor.renderOrder = 0.25;
  // the sheet that everything lies on
  add(
    new Mesh(
      of(
        new PlaneGeometry(14000, 5000).rotateX(-Math.PI / 2).translate(0, -40, BACK - 2500),
        'linen',
        '#1f5e58',
      ),
      far,
    ),
  ).renderOrder = 0.5;

  // the edge of the tray is rolled over, and has something in every hole
  add(
    new Mesh(
      join([
        ...range(W / 260, (i) =>
          slab(259, 44, 26, 'steel', CHROME, 0.05, 10).translate(-W / 2 + i * 260 + 130, 14, BACK),
        ),
        rod(15, 15, W, 'steel', '#c6d6d4', 0.04, 16)
          .rotateZ(Math.PI / 2)
          .translate(0, 38, BACK),
      ]),
      made,
    ),
  ).receiveShadow = true;
  const racks = [-1480, -1120, -690, 690, 1120, 1480];
  small.push(
    ...TOOLS.map((make, k) =>
      add(
        spread(
          make(),
          made,
          racks.flatMap((x, i) =>
            [0, 1].flatMap((n) =>
              (i + n * 2) % TOOLS.length === k
                ? [
                    put(
                      x + (n - 0.5) * 92,
                      26,
                      BACK + 4,
                      1,
                      (r(i + n) - 0.5) * 0.6,
                      (r(i * 3 + n) - 0.5) * 0.2,
                    ),
                  ]
                : [],
            ),
          ),
        ),
      ),
    ),
  );
  for (const x of racks) add(shade(rod(12, 12, 280, 'steel', CHROME, 0, 6).translate(x, 160, BACK)));
  // jars, whose tenants have an opinion
  const jars = [-905, -555, 555, 905].map((x, i) => {
    const j = specimenJar(s);
    j.object.position.set(x, 44 + 62 * 1.3, BACK);
    j.object.scale.setScalar(1.3);
    j.object.rotation.y = -x / 1600;
    small.push(add(j.object));
    return { ...j, i };
  });

  add(
    new Mesh(
      s.once('patient', () => part('patient')),
      made,
    ),
  );
  add(new Mesh(ribs(), innards(s)));
  const inside = works(s);
  add(inside.object);
  const who = awake(s);
  add(who.object);
  // held open by hooks, and by whatever they are tied to
  const HOOKS = [-0.86, -0.52, -0.16, 0.2, 0.54, 0.86];
  add(
    new Mesh(
      join(
        HOOKS.flatMap((k) => {
          const x = HOLE.x + k * HOLE.half,
            y = HOLE.y + Math.sqrt(1 - k * k) * HOLE.high,
            lean = k * 0.5;
          return [
            hook(1.15)
              .rotateY(Math.PI / 2 + 0.4 * k)
              .translate(x, y - 34, HOLE.z + 52),
            chain(620)
              .translate(0, 620, 0)
              .rotateZ(-lean)
              .translate(x, y + 66, HOLE.z + 66),
          ];
        }),
      ),
      far,
    ),
  );
  const hands = surgeon(s);
  add(hands.object);
  const heartline = screen(s);
  heartline.object.position.set(960, 590, -1420);
  heartline.object.rotation.y = -0.3;
  add(heartline.object);
  // blood goes in on one side and something else on the other
  const drips = [
    { x: -640, z: -700, c: '#a01420' },
    { x: -1500, z: -620, c: '#8fae2a' },
    { x: 1560, z: -660, c: '#a01420' },
  ].map(({ x, z, c }) => {
    const stand = add(new Mesh(drip(640), far)),
      bags = both((q) => {
        const b = new Mesh(bag(c), made);
        b.position.set(x + q * 80, 636, z);
        return add(b);
      });
    stand.position.set(x, -40, z);
    add(
      new Mesh(
        of(
          new TubeGeometry(
            new CatmullRomCurve3([
              v3(x + 80, 400, z),
              v3(x + 96, 250, z + 20),
              v3(x + 200, 300, z - 30),
              v3(x + 330, 330, z - 130),
            ]),
            30,
            6,
            7,
          ),
          'steel',
          c,
        ),
        made,
      ),
    );
    return bags;
  });
  // lamps on arms
  const lamps = (
    [
      [-820, 800, -1700, 1.2, 0.35],
      [1650, 860, -1900, 1.3, -0.5],
      [-1900, 760, -2300, 1.2, 0.5],
    ] as const
  ).map(([x, y, z, k, ry]) => {
    const q = new Group(),
      bulbs = new Mesh(
        join(
          LAMPS7.map(([a, b]) =>
            of(new SphereGeometry(39, 14, 8).scale(1, 1, 0.3).translate(a, b, 8), 'paint', '#fff'),
          ),
        ),
        new MeshBasicMaterial({ color: '#ffffff' }),
      ),
      halo = haloed([0.75, 1, 0.9], 560);
    bulbs.material.color.setRGB(1.15, 1.2, 0.95);
    q.add(new Mesh(s.once('lampHead', lampHead), far), bulbs, halo.object);
    q.position.set(x, y, z);
    q.scale.setScalar(k);
    q.rotation.set(0.35, ry, 0);
    add(q);
    return { q, halo };
  });

  // hills of sheet, beyond
  add(
    spread(
      of(new SphereGeometry(1, 18, 10), 'linen', '#2a6e68'),
      far,
      range(16, (i) =>
        new Matrix4()
          .makeScale(640 + r(i) * 500, 210 + r(i + 4) * 240, 300)
          .setPosition((i - 7.5) * 620, -60, -3000 - r(i + 2) * 900),
      ),
    ),
  ).renderOrder = 0.5;
  // gas, which is leaking
  for (const [z, y, h, c, k] of [
    [-560, 20, 300, '#2c625c', 0.22],
    [-1300, 80, 640, '#336c66', 0.26],
    [-2500, 160, 1200, '#3c7c74', 0.36],
  ] as const) {
    const q = add(new Mesh(new PlaneGeometry(11000, h), mistMaterial(s, c, k)));
    q.position.set(0, y, z);
    q.renderOrder = 1;
    small.push(q);
  }
  const rays = add(
    new Mesh(
      new PlaneGeometry(4600, 2100),
      shaftMaterial(s, { value: v3(0, 1500, -3000) }, '#c8fff0', 0.07, 8),
    ),
  );
  rays.position.set(0, 760, -690);
  rays.renderOrder = 1;
  small.push(rays);

  const lights = (
    [
      ['#ff3a30', 0, 240, -560],
      ['#a8ffe8', 700, 380, -280],
    ] as const
  ).map(([c, x, y, z]) => {
    const l = add(new PointLight(c, 1, 1300, 1.1));
    l.position.set(x, y, z);
    return l;
  });
  return {
    object: root,
    unreflected: [floor, ...small],
    update(t, q) {
      inside.update(t, q.shock, q.gore);
      who.update(t, q.shock, q.look);
      hands.update(t, q.shock);
      heartline.update(q.shock, inside.pulse, q.gore);
      lights[0].intensity = 420 + inside.pulse * 420;
      lights[1].intensity = 420;
      jars.forEach(({ inside: small, i }) => {
        small.position.y = Math.sin(t * 0.03 + i) * 4;
        small.rotation.set(
          0,
          q.look[0] * 0.8 + Math.sin(t * 0.013 + i * 2) * 0.4,
          Math.sin(t * 0.02 + i) * 0.16,
        );
        small.scale.setScalar(1 + q.shock * 0.12);
      });
      drips
        .flat()
        .forEach((b, i) => (b.rotation.z = Math.sin(t * 0.027 + i * 1.3) * 0.05 * (1 + q.shock * 4)));
      lamps.forEach(({ q: l, halo }, i) => {
        l.rotation.z = Math.sin(t * 0.011 + i) * 0.08;
        // they have been meaning to get that seen to
        halo.k.value = i === 1 && Math.sin(t * 0.9) * Math.sin(t * 0.13) > 0.6 ? 0.4 : 1;
      });
    },
  };
}

/** New ones are put down from above. */
const fromAbove = (o: StageObject) => (1 - o.age / GROW) ** 1.5 * 720;

/** Under pressure. */
function gas(s: Shared): Prop<StageObject> {
  const object = new Group(),
    turn = new Group(),
    hot = { value: 0 },
    q = new Mesh(s.once('tank', tank), stuff(s, {}, { hot, wear: -0.05 }));
  q.castShadow = q.receiveShadow = true;
  turn.add(q);
  object.add(turn);
  return {
    object,
    update(o, t) {
      const loose = o.by !== null || o.hot !== null,
        hurt = o.hp < (o.spec.hp ?? 0);
      hot.value += ((hurt || loose ? 0.55 : 0) - hot.value) * 0.1;
      turn.position.y = 76 + fromAbove(o);
      // it hisses, and wants to go somewhere
      const shiver = hurt ? 1 : loose ? 0.6 : 0;
      turn.rotation.z = -o.rot + Math.sin(t * 2.3) * 0.02 * shiver;
      turn.position.x = Math.sin(t * 2.9) * 1.6 * shiver;
      turn.rotation.y = o.spec.x > 0 ? -0.5 : 0.5;
    },
  };
}
function pickle(s: Shared): Prop<StageObject> {
  const object = new Group(),
    turn = new Group(),
    { object: jar, inside, ends } = specimenJar(s);
  jar.scale.setScalar(1.06);
  ends.castShadow = ends.receiveShadow = true;
  turn.add(jar, shade(new CylinderGeometry(42, 42, 110, 14)));
  object.add(turn);
  return {
    object,
    update(o, t) {
      turn.position.y = 66 + fromAbove(o);
      turn.rotation.z = -o.rot;
      const loose = o.by !== null || o.hot !== null;
      inside.position.y = Math.sin(t * 0.04) * 4;
      inside.rotation.set(
        0,
        (o.spec.x > 0 ? -0.6 : 0.6) + Math.sin(t * 0.02) * 0.3,
        Math.sin(t * (loose ? 0.6 : 0.03)) * (loose ? 0.5 : 0.12) + o.rot * 0.7,
      );
    },
  };
}

/** Half of how far apart the paddles are. */
const APART = 262;
/** Clear! */
function paddles(s: Shared): Prop<Hazard> {
  const object = new Group(),
    m = stuff(s, { emissive: '#0c1210' }),
    heat = { value: 0 },
    live = { value: 0 },
    pair = both((q) => {
      const g = new Group(),
        pad = new Mesh(
          s.once('paddle', () =>
            join([
              rod(58, 62, 14, 'steel', '#dfe9e8', 0.1, 30).translate(0, 7, 0),
              rod(50, 56, 26, 'paint', '#20282a', 0, 26).translate(0, 26, 0),
              rod(22, 30, 40, 'paint', '#e8b020', 0, 18).translate(0, 58, 0),
              slab(30, 40, 116, 'paint', '#e8b020', 0.05, 12).translate(0, 92, 0),
              rod(8, 8, 10, 'paint', '#d02a2a', 0, 12).translate(0, 114, 36),
              // a curly lead
              of(
                new TubeGeometry(
                  new CatmullRomCurve3(
                    range(90, (i) => v3(Math.cos(i * 0.9) * 15, 116 + i * 10, Math.sin(i * 0.9) * 15 - 30)),
                  ),
                  270,
                  4.6,
                  6,
                ),
                'paint',
                '#20282a',
              ),
            ]),
          ),
          m,
        ),
        halo = haloed([0.4, 0.9, 1.3], 190);
      pad.castShadow = true;
      halo.object.position.y = 16;
      g.add(pad, halo.object);
      g.position.set(q * APART, 900, -6);
      object.add(g);
      return { g, halo, q };
    }),
    // what goes from one to the other: upright, and along the floor
    bolts = [0, 1].map((lies) => {
      const b = new Mesh(
        lies
          ? new PlaneGeometry(APART * 2, 230).rotateX(-Math.PI / 2).translate(0, 3, 0)
          : new PlaneGeometry(APART * 2, 92).translate(0, 34, 6),
        new ShaderMaterial({
          ...see(true),
          uniforms: { time: s.time, heat, live },
          vertexShader: FLAT,
          fragmentShader: `uniform float time, heat, live; varying vec2 q; ${NOISE}
            float arc(float k){ float t = floor(time * 34.) + k * 7.3, w = 1. - q.x * q.x; float y = (n2(vec2(q.x * 3.1 + t * 3.7, k)) - .5) * 1.1 * w + (n2(vec2(q.x * 11. - t * 5.1, k + 3.)) - .5) * .5 * w; float d = abs(q.y - y * .8); return smoothstep(.09, .0, d) * 1.6 + .10 / (.06 + d) * .18; }
            void main(){ float end = smoothstep(1., .82, abs(q.x)) * smoothstep(1., .35, abs(q.y));
              vec3 c = vec3(.55, 1.25, 1.9) * (arc(1.) + arc(2.) + arc(3.)) * live;
              // while it charges, it creeps in from both sides
              float in_ = smoothstep(1. - heat, 1.05 - heat, abs(q.x)); float dash = step(.35, fract(abs(q.x) * 9. + time * 3.));
              c += vec3(1.7, 1.15, .1) * in_ * dash * smoothstep(${lies ? '.16, .12' : '-1., -1.1'}, abs(q.y)) * step(.01, heat) * (1. - live);
              c += vec3(.12, .4, .6) * in_ * heat * smoothstep(1., .0, abs(q.y)) * (.4 + .3 * sin(time * 40.));
              gl_FragColor = vec4(c * end, 0.); }`,
        }),
      );
      b.renderOrder = 2;
      object.add(b);
      return b;
    });
  let y = 900;
  return {
    object,
    update(h, t) {
      const warn = h.st === 'warn',
        on = h.st === 'on',
        near = warn ? 1 - h.t / h.spec.warn : 0;
      live.value = on ? 1 : live.value * 0.7;
      heat.value = warn ? near : on ? 1 : heat.value * 0.8;
      if (warn || on) y += (0 - y) * 0.16;
      else y += (h.spec.rest - h.t > 16 ? 960 - y : 0) * 0.05;
      for (const { g, halo, q } of pair) {
        const buzz = on ? 5 : near * 1.4;
        g.position.set(
          q * APART + Math.sin(t * 2.7 + q) * buzz,
          Math.max(0, y) + Math.abs(Math.sin(t * 3.1)) * buzz,
          -6,
        );
        g.rotation.z = Math.sin(t * 0.09 + q) * 0.12 * Math.min(1, y / 300);
        g.visible = y < 900;
        halo.k.value = on ? 2 : near * (0.6 + 0.4 * Math.sin(t * 1.7));
      }
      for (const b of bolts) b.visible = heat.value > 0.01;
      object.visible = y < 900 || heat.value > 0.01;
    },
  };
}

/** The syringe, pointing down with its needle's point at 0. How full it is goes from 0 to 1. */
function syringe(s: Shared) {
  const object = new Group(),
    body = new Mesh(s.once('barrel', barrel), stock(s)),
    push = new Mesh(s.once('plunger', plunger), stock(s)),
    juice = new Mesh(
      s.once('juice', () => new CylinderGeometry(37, 37, 1, 20).translate(0, 0.5, 0)),
      s.once('serum', () => {
        const m = new MeshBasicMaterial();
        m.color.setRGB(0.25, 1.1, 0.12);
        return m;
      }),
    ),
    shell = new Mesh(
      s.once('syringeGlass', () =>
        new CylinderGeometry(43, 43, 280, 26, 1, true).translate(0, NEEDLE + 170, 0),
      ),
      s.once('clear', () => glass(s, [0.55, 0.85, 0.78], 0.1)),
    );
  for (const q of [body, push]) q.castShadow = true;
  shell.renderOrder = 0.8;
  juice.position.y = NEEDLE + 32;
  object.add(body, push, juice, shell);
  return {
    object,
    fill(k: number) {
      juice.scale.y = Math.max(0.5, 232 * k);
      push.position.y = NEEDLE + 32 + 232 * k;
    },
  };
}
/** Halfway between the two of them, since it isn't clear who the appointment is for. */
function jab(s: Shared): Prop<Hazard> {
  const object = new Group(),
    { object: needle, fill } = syringe(s),
    aim = { value: 0 },
    hit = { value: 0 },
    mark = new Mesh(
      new CircleGeometry(1, 40).rotateX(-Math.PI / 2).scale(124, 1, 96),
      new ShaderMaterial({
        ...see(false),
        uniforms: { time: s.time, aim, hit },
        vertexShader: FLAT,
        // a cross to aim for, in its shadow, and then a puddle that nobody should touch
        fragmentShader: `uniform float time, aim, hit; varying vec2 q; ${NOISE}
          void main(){ float r = length(q);
            float ring = smoothstep(.1, .05, abs(r - .88)) * step(-.2, sin((q.x * q.y > 0. ? 1. : -1.) * time * 4. + r * 20.)) ;
            vec2 a = abs(q); float cross_ = step(min(a.x, a.y), .11) * step(max(a.x, a.y), .56);
            float dark = smoothstep(1., .5, r) * aim * .8, wet = smoothstep(.0, .12, hit * .95 - r + (n2(q * 4.) - .5) * .4);
            vec3 c = (vec3(2.3, .16, .12) * cross_ + vec3(1.8, 2.1, 1.9) * ring) * smoothstep(0., .2, aim) * (1. - hit) * (.8 + .2 * sin(time * 30.)) + vec3(.2, .95, .08) * wet * hit * (.6 + .8 * n2(q * 7. + time));
            gl_FragColor = vec4(c, max(dark * (1. - hit), wet * hit * .7)); }`,
      }),
    );
  mark.position.y = 3;
  mark.renderOrder = 2;
  needle.position.z = -8;
  needle.scale.setScalar(1.1);
  object.add(mark, needle);
  let y = 1100,
    full = 1;
  return {
    object,
    update(h, t) {
      const warn = h.st === 'warn',
        on = h.st === 'on',
        near = warn ? 1 - h.t / h.spec.warn : 0,
        after = h.st === 'rest' ? h.spec.rest - h.t : 999;
      aim.value = warn ? near : on ? 1 : aim.value * 0.88;
      hit.value = on ? Math.min(1, hit.value + 0.16) : hit.value * 0.965;
      if (on) {
        y += (-22 - y) * 0.75;
        full += (0 - full) * 0.16;
      } else if (warn) {
        // a drop is squeezed out first, for the bubbles
        y += ((near > 0.8 ? 420 : 340) - y) * 0.09;
        full += (1 - full) * 0.2;
      } else if (after > 20) y += (1150 - y) * 0.07;
      needle.position.y = y;
      needle.position.x = warn ? Math.sin(t * 1.7) * 3 * near : 0;
      needle.rotation.z = Math.sin(t * 0.05) * 0.03;
      needle.visible = y < 1000;
      fill(full);
      object.visible = aim.value > 0.01 || hit.value > 0.01 || needle.visible;
    },
  };
}

/** The way out: an X-ray as tall as a house, of somebody who was just smashed into it. */
function wall(s: Shared): Prop<Wall> {
  const object = new Group(),
    body = new Group(),
    m = stock(s),
    MID = -120,
    frame = new Mesh(s.once('lightbox', lightbox), m),
    hurt = { value: 0 },
    jolt = { value: 0 },
    high = { value: 200 },
    film = new Mesh(
      new PlaneGeometry(340, 420).rotateY(-Math.PI / 2).translate(-3, 238, 0),
      new ShaderMaterial({
        uniforms: { time: s.time, hurt, jolt, high },
        vertexShader: `varying vec2 q; void main(){ q = vec2(position.z / 170., (position.y - 238.) / 210.); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
        fragmentShader: `uniform float time, hurt, jolt, high; varying vec2 q; ${NOISE}
          float bar(vec2 p, vec2 a, vec2 b, float w){ vec2 d = b - a; float k = clamp(dot(p - a, d) / dot(d, d), 0., 1.); w *= .8 + .55 * pow(abs(k * 2. - 1.), 3.); return smoothstep(w, w * .45, length(p - a - d * k)); }
          void main(){ vec2 p = q; float side = sign(p.x + .0001);
            // every hit breaks it in a new place
            float broken = min(3., hurt); p.x += (broken > .5 ? .1 * step(p.y, -.12) : 0.) + (broken > 1.5 ? -.13 * step(.12, p.y) : 0.); p.y += broken > 2.5 ? .09 * step(.0, p.x) : 0.;
            p += jolt * .05 * vec2(sin(time * 90. + p.y * 9.), cos(time * 70.)); vec2 a = vec2(abs(p.x), p.y);
            float b = 0.;
            // skull, with the lights on
            float sk = length((p - vec2(0., .7)) / vec2(.23, .21)); b = max(b, smoothstep(1.05, .7, sk) * .55 + smoothstep(.16, .05, abs(sk - .95)) * .5);
            b = max(b, smoothstep(1.05, .8, length((p - vec2(0., .53)) / vec2(.14, .1))) * .6);
            b *= 1. - .85 * smoothstep(1.1, .8, length((a - vec2(.095, .69)) / vec2(.065, .06))); b *= 1. - .6 * smoothstep(1.1, .7, length((p - vec2(0., .6)) / vec2(.03, .05)));
            // backbone, ribs, hips, arms and legs
            b = max(b, smoothstep(.05, .03, abs(p.x)) * step(-.2, p.y) * step(p.y, .44) * (.55 + .45 * step(.3, fract(p.y * 17.))));
            for (float i = 0.; i < 7.; i++) { float y = .36 - i * .068, w = .25 + .05 * sin(i * .55); b = max(b, smoothstep(.022, .008, abs(p.y - y + a.x * a.x * 1.1 - .04)) * step(a.x, w) * .75); }
            b = max(b, smoothstep(.06, .02, abs(length((p - vec2(0., -.23)) / vec2(.2, .12)) - .8)) * .85);
            b = max(b, bar(a, vec2(.27, .39), vec2(.4, .06), .042)); b = max(b, bar(a, vec2(.4, .04), vec2(.36, -.28), .035));
            b = max(b, bar(a, vec2(.14, -.3), vec2(.17, -.62), .055)); b = max(b, bar(a, vec2(.17, -.64), vec2(.16, -.94), .045));
            b = max(b, bar(a, vec2(.04, .42), vec2(.27, .4), .028));
            // swallowed: a spanner, a year ago
            vec2 k = (p - vec2(.07, -.05)) * mat2(.8, .6, -.6, .8); float sp = max(smoothstep(.022, .015, abs(k.x)) * step(abs(k.y), .12), smoothstep(.03, .015, abs(length(k - vec2(0., .14)) - .035)));
            float flesh = smoothstep(.62, .2, a.x) * .16 * n2(p * 5. + 3.);
            vec3 c = mix(vec3(.01, .05, .09), vec3(.55, 1.05, 1.25), clamp(b, 0., 1.)) + vec3(.05, .13, .17) * flesh * 4.; c = mix(c, vec3(1.5, 1.7, 1.7), sp);
            // where they landed
            float y = (high - 238.) / 210., d = length(q - vec2(.1, y)), an = n2((q - vec2(.1, y)) / max(d, .01) * 5.);
            float web = hurt < .5 ? 0. : smoothstep(.05, .0, abs(an - .5)) * smoothstep(.75, .05, d); c = mix(c, vec3(.9, 1.2, 1.3), web * .8);
            c = mix(c, vec3(.2, .0, .01), min(1., hurt) * smoothstep(.5, .1, d + (n2(q * 9.) - .5) * .4) * .8);
            float lit = (.86 + .06 * sin(time * 50.)) * (1. - jolt * step(.3, fract(time * 17.)));
            gl_FragColor = vec4(c * lit * .9, .75); }`,
      }),
    ),
    halo = haloed([0.2, 0.5, 0.65], 430),
    show = shaken();
  frame.receiveShadow = true;
  body.add(
    frame,
    film,
    halo.object,
    shade(new CylinderGeometry(40, 40, 440, 6).scale(1, 1, 4.6).translate(40, 220, 0)),
  );
  halo.object.position.set(-30, 240, 0);
  body.position.z = MID;
  body.rotation.y = 0.32; // so that it can be read from inside
  object.add(body);
  let seen = 0;
  return {
    object,
    update(w, t) {
      const shock = show(w);
      if (w.hits > seen) high.value = Math.min(380, Math.max(60, Math.abs(w.y)));
      seen = w.hits;
      hurt.value = w.hits;
      jolt.value = shock;
      body.position.x = 34 + shock * (7 + 6 * Math.sin(t * 2.6));
      halo.k.value = 0.7 * (1 - shock * 0.6);
    },
  };
}

/** Forceps, whose jaws are at 0. */
function clamps(s: Shared, k: number, m: Material) {
  const object = new Group(),
    LOW = 118,
    arms = both((q) => {
      const a = new Mesh(
        s.once('clamp' + q, () => clampArm(LOW, 190, 15, q)),
        m,
      );
      a.castShadow = true;
      a.position.y = LOW;
      object.add(a);
      return { a, q };
    });
  object.scale.setScalar(k);
  return {
    object,
    /** 1 is shut. */
    grip(on: number) {
      for (const { a, q } of arms) a.rotation.z = q * (0.04 + (1 - on) * 0.38);
    },
  };
}
/** The next patient. */
function finisher(s: Shared): Prop<Feast> {
  const object = new Group(),
    m = s.once('sterile', () => stuff(s, { emissive: '#0a100f' }, { wear: -0.1 })),
    add = <T extends Object3D>(o: T) => (object.add(o), o),
    solid = (g: BufferGeometry) => {
      const q = new Mesh(g, m);
      q.castShadow = q.receiveShadow = true;
      return q;
    },
    grips = [clamps(s, 1.15, m), clamps(s, 1.15, m), clamps(s, 0.8, m)],
    [near, far, tweezers] = grips,
    fists = [1, -1].map((q) => {
      const h = solid(s.once('hand', () => part('hand')));
      h.scale.set(q * 0.62, 0.62, 0.62);
      return add(h);
    }),
    { object: needle, fill } = syringe(s),
    knife = add(new Group()),
    bowl = add(solid(s.once('dish', dish))),
    clock = add(solid(s.once('stolen', () => part('clock')))),
    pulls = both((q) => ({ g: add(solid(s.once('retractor' + q, () => retractor(q)))), q })),
    saw = add(new Group()),
    disc = solid(s.once('sawDisc', sawDisc)),
    patch = add(solid(s.once('plaster', plaster)));
  for (const g of grips) add(g.object);
  add(needle);
  needle.scale.setScalar(0.72);
  knife.add(solid(s.once('knife', () => scalpel(260, 1.05, 0.5))));
  // edge on to whoever is watching would show nothing of it, so it comes in a little turned
  const motor = solid(s.once('sawBody', sawBody));
  saw.add(disc, motor);
  saw.rotation.y = Math.PI / 2 - 0.5;
  for (const { g } of pulls) g.scale.setScalar(0.62);
  const TOP = 900;
  let offer = 0,
    spin = 0;
  return {
    object,
    update({ sim, own, foe, part: now, n: at }, t) {
      const w = sim.f[sim.winner],
        v = sim.f[sim.winner ? 0 : 1],
        dir = w.face,
        n = now === 'scene' ? at : 0,
        { h1, h2, head, chest, hip } = foe.j,
        scene = now === 'scene';
      offer += ((now === 'offer' ? 1 : 0) - offer) * 0.08;
      object.visible = scene || offer > 0.01;
      for (const o of [
        tweezers.object,
        needle,
        knife,
        bowl,
        clock,
        saw,
        patch,
        ...pulls.map((q) => q.g),
        ...fists,
      ])
        o.visible = false;
      if (!scene) {
        // while they are on offer, they hang open over the loser, and click
        grips.slice(0, 2).forEach((g, i) => {
          const q = i ? 1 : -1;
          g.object.position.set(v.x + q * 92 + Math.sin(t * 0.04 + i) * 10, 372 + TOP * (1 - offer), -40);
          g.object.rotation.set(0, 0, -q * 0.22 + Math.sin(t * 0.05 + i) * 0.04);
          g.grip(Math.max(0, Math.sin(t * 0.09 + i * 2)) ** 8 * 0.9);
        });
        return;
      }
      // the wrist that is on the left goes to the left clamp
      const wrists = [h1, h2].sort((a, b) => a.x - b.x).map((p) => ({ x: p.x, y: -p.y })),
        parts = halves(foe, Math.min(n, P.drop), dir).sort((a, b) => a.x - b.x),
        come = smooth((n - P.hit - 4) / (P.grab - P.hit - 8)),
        shut = smooth((n - P.grab + 4) / 5) * (1 - smooth((n - P.drop) / 5)),
        off = Math.max(0, n - P.drop - 8) / 30;
      [near, far].forEach((g, i) => {
        const q = i ? 1 : -1,
          to = n > P.kill ? { x: parts[i].x + q * 18, y: parts[i].y + 30 } : wrists[i],
          // it takes a while to work out that there are two of them now
          from = g.object.position,
          k = n > P.kill && n < P.kill + 40 ? 0.18 : 1,
          y = to.y - 8 + TOP * (1 - come) + TOP * off * off;
        from.set(from.x + (to.x - from.x) * k, from.y + (y - from.y) * k, (n > P.kill ? 10 : -12) as number);
        const tilt = -q * (0.5 + 0.03 * Math.sin(t * 0.3 + i));
        g.object.rotation.set(0, 0, tilt);
        g.grip(shut * 0.95);
        // whose hands these are
        fists[i ? 0 : 1].visible = true;
        fists[i ? 0 : 1].position
          .set(q * -30, 330, 4)
          .applyAxisAngle(v3(0, 0, 1), tilt)
          .add(from);
      });

      if (n > P.up && n < P.cut + 14) {
        // from the far side, into the neck
        const inn = smooth((n - P.up - 6) / (P.jab - P.up - 10)),
          stab = smooth((n - P.jab + 4) / 4),
          out = smooth((n - P.empty - 3) / 12),
          a = dir * 1.95,
          gap = 330 * (1 - inn) + 74 * (1 - stab) + 800 * out * out - 24;
        needle.visible = true;
        needle.rotation.set(0.12, 0, -a + Math.PI * 0 + (dir > 0 ? 0.55 : -0.55));
        const way = v3(0, 1, 0).applyEuler(needle.rotation);
        needle.position
          .set(chest.x + (head.x - chest.x) * 0.35, -(chest.y + (head.y - chest.y) * 0.35), 14)
          .addScaledVector(way, gap);
        fill(1 - smooth((n - P.jab - 4) / (P.empty - P.jab - 4)));
      }
      if (n > P.empty && n < P.hooks + 6) {
        const inn = smooth((n - P.empty) / (P.cut - P.empty - 2)),
          k = smooth((n - P.cut) / (P.cutTo - P.cut)),
          out = smooth((n - P.cutTo - 2) / 14);
        knife.visible = true;
        knife.position.set(
          chest.x + (hip.x - chest.x) * (k * 1.25 - 0.15) + 260 * (1 - inn) + 300 * out,
          -(chest.y + (hip.y - chest.y) * (k * 1.25 - 0.15)) + 420 * (1 - inn) + 500 * out,
          30 + 40 * (1 - inn),
        );
        knife.rotation.set(0.5, 0, -0.42 + Math.sin(t * 1.4) * 0.03);
      }
      if (n > P.cutTo && n < P.kill + 30) {
        const inn = smooth((n - P.cutTo - 2) / (P.hooks - P.cutTo - 3)),
          pull = smooth((n - P.crack + 4) / 5) * 0.5 + smooth((n - P.open + 4) / 5) * 0.5,
          out = smooth((n - P.saw + 16) / 14);
        for (const { g, q } of pulls) {
          g.visible = out < 1;
          g.position.set(
            chest.x + (hip.x - chest.x) * 0.35 + q * (6 + pull * 33 + 700 * (1 - inn) + 700 * out),
            -(chest.y + (hip.y - chest.y) * 0.35),
            16,
          );
          g.rotation.set(0, 0, Math.sin(t * 1.9 + q) * 0.03 * (n > P.hooks ? 1 : 0));
        }
      }
      const to = dishAt(own, dir);
      if (n > P.open - 6) {
        const inn = smooth((n - P.open + 6) / 12);
        bowl.visible = true;
        bowl.position.set(to.x, to.y + 1 + (1 - inn) * 500, 48);
      }
      const third = taken(own, foe, n, 2, dir);
      if (third) {
        clock.visible = true;
        clock.position.set(third.x, -third.y, third.z);
        clock.rotation.set(0, 0.3, third.rot);
        clock.scale.setScalar(0.95);
      }
      // what fetches them
      const i = P.take.findIndex((a) => n < a + P.carry + 4);
      if (n > P.open + 2 && n < P.take[2] + P.carry + 24) {
        const j = i < 0 ? 2 : i,
          got = taken(own, foe, n, j, dir),
          gx = chest.x + (hip.x - chest.x) * 0.4,
          gy = -(chest.y + (hip.y - chest.y) * 0.4),
          before = smooth((n - (P.take[j] - 10)) / 9),
          last = smooth((n - P.take[2] - P.carry - 2) / 18);
        tweezers.object.visible = true;
        if (got?.held) tweezers.object.position.set(got.x, -got.y + 8, got.z + 4);
        else if (got) tweezers.object.position.set(got.x, 186 + last * 800, got.z + 4);
        else tweezers.object.position.set(gx, gy + 150 * (1 - before), 40);
        tweezers.object.rotation.set(0.1, 0, -dir * 0.2);
        tweezers.grip(got?.held ? 0.7 : got ? 0.1 : 0.15);
      }
      if (n > P.saw - 30 && n < P.kill + 40) {
        const inn = smooth((n - P.saw + 30) / 26),
          k = smooth((n - P.saw) / (P.kill - P.saw)),
          out = smooth((n - P.kill - 8) / 26),
          top = -head.y + 34,
          low = -hip.y - 20;
        spin += 0.7;
        saw.visible = true;
        disc.rotation.z = -spin;
        saw.position.set(
          (head.x + hip.x) / 2 + Math.sin(t * 2.7) * (n > P.saw ? 1.8 : 0.3),
          top + SAW * 0.8 + (low - top) * k + 620 * (1 - inn) + 1000 * out,
          6,
        );
      }
      if (n > P.plaster - 14) {
        const k = smooth((n - P.plaster + 12) / 12);
        patch.visible = true;
        patch.position.set(hip.x, 34 + (1 - k) * 640, 74);
        patch.rotation.set(0.34, 0.14, 0.05);
        patch.scale.setScalar(1.15);
      }
    },
  };
}

const SKY = `
float tile(vec2 p){ vec2 f=abs(fract(p)-.5); return smoothstep(.5,.455,max(f.x,f.y)); }
vec3 sky(vec2 q){
  float t=time*.05, y=q.y+.26;
  // tiles, all the way round and up, which won't keep still
  vec2 w=q-vec2(0.,.06); float d=length(w), wob=fbm(w*2.2+t)*.5;
  vec2 g=w/(.55+.45*d)+vec2(sin(w.y*5.+time*.3),cos(w.x*4.-time*.24))*(.012+.05*trip+.02*shock); g*=rot(.12*sin(time*.11)*(1.+2.*trip)+d*trip*.7);
  vec2 cell=floor(g*15.); float k=h(cell), gr=tile(g*15.);
  vec3 c=mix(vec3(.035,.13,.125),vec3(.085,.235,.215),k*.7+.3*fbm(g*9.)); c*=.32+.68*gr; c+=vec3(.5,.8,.7)*.1*smoothstep(.3,.5,fract(g.y*15.))*smoothstep(.6,.5,fract(g.y*15.))*step(.7,k);
  c=mix(c,vec3(.02,.09,.1),smoothstep(.12,.8,d)*.9);
  c=mix(c,pal(d*1.4-t*2.+k*.25)*vec3(.55,.9,.8)*gr,trip*.3);
  c=mix(c,vec3(.33,.015,.03)*(.5+gr),gore*.75*smoothstep(.52,.72,fbm(vec2(g.x*5.,g.y*1.2+2.))+.2*gore));
  // someone leans in
  vec2 m=q-vec2(0.,.03); m*=rot(.05*sin(time*.31)+.03*sin(time*21.)*shock); m/=1.+.035*sin(time*.23)+.09*shock; vec2 a=vec2(abs(m.x),m.y);
  float S=.225; vec2 u=m/S, v=vec2(abs(u.x),u.y);
  // shoulders
  float sh=smoothstep(.02,-.02,u.y+1.05+.42*(v.x-.35)*(v.x-.35)-.1*smoothstep(.2,.7,v.x)+.02*fbm(u*6.)); vec3 gown=mix(vec3(.05,.2,.18),vec3(.12,.36,.32),fbm(vec2(u.x*5.+u.y*2.,u.y*1.5)))*(.45+.6*smoothstep(-2.,-.9,u.y)); c=mix(c,gown,sh*step(v.x,2.4));
  float H=length(vec2(u.x*1.12,u.y*(u.y>0.?.95:.86)-.02)), head=smoothstep(1.01,.985,H);
  c*=1.-.45*smoothstep(1.5,.95,H)*(1.-head);
  if(H<1.03){
    vec3 N=vec3(u.x*1.12,u.y*.92,sqrt(max(0.,1.-min(1.,H*H))));
    // brow, bridge of the nose, and bags that a week of nights has made
    vec2 e=vec2(v.x-.4,u.y-.1); float sock=length(e/vec2(.36,.27)); N.xy-=e*vec2(sign(u.x),1.)*1.1*smoothstep(1.15,.55,sock); N.x-=sign(u.x)*.6*smoothstep(.2,.02,v.x)*smoothstep(.02,.1,v.x)*smoothstep(-.3,.1,u.y); N.y+=.7*smoothstep(.07,.0,abs(u.y-.42+.1*v.x))*smoothstep(.8,.6,v.x);
    N=normalize(N); float key=max(0.,dot(N,normalize(vec3(.15,.85,.5)))), low=max(0.,dot(N,normalize(vec3(0.,-.8,.55)))), rim=pow(1.-N.z,3.);
    float pore=fbm(u*17.);
    vec3 s=mix(vec3(.62,.44,.37),vec3(.5,.29,.27),smoothstep(1.2,.75,sock))*(.75+.5*pore);
    // veins, up to the edge of the mask
    float vein=smoothstep(.035,.0,abs(fbm(u*4.+3.)-.5))*smoothstep(.3,1.,H); s=mix(s,vec3(.32,.3,.42),vein*.55);
    s*=vec3(.95,1.,.95)*key*.62+vec3(1.,.2,.14)*low*(.55+.5*gore)+vec3(.05,.1,.1);
    // brows
    float br=smoothstep(.06,.02,abs(u.y-.44-.09*shock+.42*(v.x-.36)*(v.x-.36)*2.+.05*(.5-v.x)-.012*sin(v.x*46.)))*smoothstep(.1,.2,v.x)*smoothstep(.76,.62,v.x); s=mix(s,vec3(.07,.05,.045),br*.9);
    // eyes, a little too far open
    float open=max(.05,(1.-blink)*(.2+.07*shock+.05*glare)); vec2 ee=e/vec2(.29,open); float ball=length(vec2(ee.x,ee.y*(1.+.22*ee.x*ee.x)));
    vec3 white=mix(vec3(.93,.9,.82),vec3(.8,.12,.1),smoothstep(.45,1.05,ball)*.6+smoothstep(.6,.72,fbm(e*32.))*.5); white*=.45+.65*smoothstep(1.1,.1,ball);
    vec2 pu=vec2(u.x-sign(u.x)*.4,u.y-.1)-look*vec2(.13,.09); float ir=length(pu)/.135; float ang=n(vec2(pu.x,pu.y)/max(length(pu),.001)*7.);
    white=mix(white,mix(vec3(.32,.95,.8),vec3(.04,.3,.3),ir)*(.55+.7*ang),smoothstep(1.05,.95,ir)); white=mix(white,vec3(.12,.75,.6)*0.,smoothstep(.06,.0,abs(ir-1.)*.6)*.6);
    float pin=.5-.26*glare-.2*shock+.12*sin(time*.7); white=mix(white,vec3(.005,.01,.01),smoothstep(pin+.06,pin-.04,ir)); white+=vec3(1.)*smoothstep(.034,.018,length(pu-vec2(-.045,.05)));
    white+=vec3(1.4,.12,.05)*glare*smoothstep(.95,.3,ir)*.6;
    s*=1.-.6*smoothstep(1.35,1.,ball); s=mix(s,white,smoothstep(1.02,.95,ball));
    // the cap, and the mask with what got on it
    float cap=smoothstep(.555,.575,u.y+.05*v.x*v.x), fold=fbm(vec2(u.x*9.+sin(u.y*9.),u.y*3.)); vec3 cl=mix(vec3(.08,.27,.25),vec3(.18,.46,.42),fold)*(key*.8+.12); s=mix(s,cl*(.7+.3*smoothstep(.0,.08,u.y+.05*v.x*v.x-.57)),cap);
    float my=u.y+.17-.17*exp(-v.x*v.x*16.)+.1*v.x, mask=smoothstep(.015,-.015,my), breath=.5+.5*sin(time*(1.1+shock*4.));
    float pl=fract((u.y+.2*v.x*v.x)*7.); vec3 mk=mix(vec3(.46,.66,.6),vec3(.72,.88,.81),smoothstep(.0,.3,pl)*smoothstep(1.,.7,pl)*.6+.4*fbm(u*8.))*(key*.4+low*vec3(.75,.55,.5)*.42+.1+.07*breath*smoothstep(.5,.1,length(u-vec2(0.,-.5))));
    float spl=fbm(u*5.+7.)+.35*fbm(u*15.); mk=mix(mk,vec3(.36,.01,.02),smoothstep(.93-.42*gore,.98-.42*gore,spl)*.9);
    // a grin that shows through it
    float gx=u.x*8.5, gy=u.y+.58-.34*u.x*u.x; float grin=smoothstep(.12,.07,abs(gy))*smoothstep(.56,.48,v.x); mk*=1.-(.2+.3*gore+.3*glare)*grin*(.4+.6*smoothstep(.12,.0,abs(fract(gx)-.5)-.38)+.5*smoothstep(.03,.0,abs(gy)));
    s=mix(s,mk,mask); s*=1.-.35*smoothstep(.05,.0,abs(my))*(1.-mask);
    s+=vec3(.45,.9,.8)*rim*.28*smoothstep(-.6,.6,u.y);
    c=mix(c,s,head);
  }
  // the lamp on their forehead
  vec2 l=u-vec2(0.,.76); float R=length(l); c=mix(c,vec3(.33,.4,.4)*(.6+.8*smoothstep(-.3,.3,l.y)),smoothstep(.27,.255,R)); c=mix(c,vec3(.95,1.,.94),smoothstep(.215,.2,R)); c-=vec3(.25,.12,.14)*smoothstep(.03,.0,abs(fract(R*16.)-.5)*.2)*smoothstep(.2,.19,R)*.5;
  c+=vec3(.75,1.,.9)*(.02+.04*shock+.12*glare)/(.1+R*R*1.6);
  // and it follows whatever moves
  vec2 bd=normalize(vec2(look.x*.8,-1.)); float al=dot(l,bd), ac=length(l-bd*al); c+=vec3(.6,.95,.85)*smoothstep(.12+al*.34,.0,ac)*step(0.,al)*(.07+.16*glare)*exp(-al*.35);
  // gas
  float sm=fbm(vec2(q.x*2.+t*2.,q.y*4.)+fbm(q*2.6-t)*1.3); c=mix(c,vec3(.1,.25,.23),smoothstep(.5,.85,sm)*smoothstep(.36,.0,y)*.5);
  return c;
}
`;

export const theatre: Backdrop = {
  sky: SKY,
  skyHeight: 0.235,
  fog: { color: FOG, density: 0.00016 },
  damp: 0.35,
  light: {
    key: ['#fff6ea', 1.85],
    back: ['#b8fff0', 3.6],
    ambient: ['#86b8b4', '#2a3a3a', 0.62],
    around: {
      below: [0.05, 0.08, 0.08],
      above: [0.34, 0.5, 0.48],
      back: [1.5, 2.1, 1.95],
      front: [1.75, 1.8, 1.65],
    },
    drawn: { shade: [0.3, 0.42, 0.42], bounce: [0.5, 0.72, 0.68], rim: [0.75, 1, 0.95] },
  },
  build,
  objects: { tank: gas, jar: pickle },
  hazards: { paddles, syringe: jab },
  wall,
  finisher,
};
