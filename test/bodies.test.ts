import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Vector3 } from 'three';
import { Limp, type Bulk } from '../src/limp.ts';
import { backOf, bonesOf, type Rest } from '../src/world/anatomy.ts';
import { carve, type Carved, type Flesh } from '../src/world/cutting.ts';
import { net } from '../src/world/nets.ts';
import { HOW, planId, planOf, type PlanId } from '../src/world/plans.ts';
import { splinters } from '../src/world/skeleton.ts';
import type { DiceStyle } from '../src/moves.ts';

// The 3D fighters aren't in git, so this is a mannequin with their joints.
const REST: Rest = {};
const joint = (n: string, x: number, y: number, z = 0) => (REST[n] = new Vector3(x, y, z));
joint('pelvis', 0, 0);
joint('spine', 0, 0.14);
joint('chest', 0, 0.34);
joint('neck', 0, 0.6);
joint('head', 0, 0.69);
joint('jaw', 0, 0.69, 0.02);
for (const [n, s] of [
  ['L', 1],
  ['R', -1],
] as const) {
  joint('uarm' + n, s * 0.185, 0.53);
  joint('farm' + n, s * 0.33, 0.27);
  joint('hand' + n, s * 0.44, 0.045);
  joint('thigh' + n, s * 0.1, -0.04);
  joint('shin' + n, s * 0.143, -0.45);
  joint('foot' + n, s * 0.17, -0.86);
  ['thumb', 'index', 'middle', 'ring', 'little'].forEach((f, i) => {
    for (const k of [1, 2, 3]) joint(f + k + n, s * (0.46 + k * 0.012), 0.02 - k * 0.022, 0.04 - i * 0.02);
  });
}
const JOINTS = Object.keys(REST),
  at = (n: string) => JOINTS.indexOf(n),
  /** Which joint each part of the mannequin hangs from, where it goes, and how thick it is. */
  LIMBS: [on: string, to: string | Vector3, r: number][] = [
    ['pelvis', 'spine', 0.15],
    ['spine', 'chest', 0.14],
    ['chest', new Vector3(0, 0.46, 0), 0.16],
    ['neck', 'head', 0.055],
    ['head', new Vector3(0, 0.83, 0.03), 0.09],
    ...(['L', 'R'] as const).flatMap((n): [string, string | Vector3, number][] => [
      ['uarm' + n, 'farm' + n, 0.05],
      ['farm' + n, 'hand' + n, 0.04],
      ['hand' + n, 'middle3' + n, 0.03],
      ['thigh' + n, 'shin' + n, 0.075],
      ['shin' + n, 'foot' + n, 0.055],
      ['foot' + n, REST['foot' + n].clone().add(new Vector3(0, -0.04, 0.12)), 0.04],
    ]),
  ];

const mannequin = ((): Flesh => {
  const cell = 0.02,
    low: [number, number, number] = [-0.62, -1, -0.24],
    n: [number, number, number] = [63, 100, 26],
    grid = new Float32Array(n[0] * n[1] * n[2]),
    p = new Vector3(),
    far = (i: number) => {
      const [on, to, r] = LIMBS[i],
        a = REST[on],
        b = typeof to === 'string' ? REST[to] : to,
        u = b.clone().sub(a),
        t = Math.max(0, Math.min(1, p.clone().sub(a).dot(u) / u.lengthSq()));
      return p.distanceTo(a.clone().addScaledVector(u, t)) - r;
    },
    nearest = () => {
      let best = 0,
        d = 9;
      for (let i = 0; i < LIMBS.length; i++) {
        const e = far(i);
        if (e < d) [best, d] = [i, e];
      }
      return [best, d];
    };
  for (let i = 0; i < grid.length; i++) {
    p.set(i % n[0], Math.floor(i / n[0]) % n[1], Math.floor(i / (n[0] * n[1])))
      .multiplyScalar(cell)
      .add(new Vector3(...low));
    // off the grid's own places, so that nothing is exactly on the surface
    grid[i] = nearest()[1] + 0.00013;
  }
  const { position, index } = net(grid, n, low, cell),
    N = position.length / 3,
    skinIndex = new Uint16Array(N * 4),
    skinWeight = new Float32Array(N * 4),
    normal = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) {
    p.fromArray(position, i * 3);
    skinIndex[i * 4] = at(LIMBS[nearest()[0]][0]);
    skinWeight[i * 4] = 1;
    normal[i * 3 + 2] = 1;
  }
  return {
    position: Float32Array.from(position),
    normal,
    uv: new Float32Array(N * 2),
    skinIndex,
    skinWeight,
    part: new Float32Array(N * 3),
    shade: new Float32Array(N),
    near: Uint32Array.from(index),
    far: Uint32Array.from(index),
    rig: JOINTS.length,
    limbs: new Uint8Array(JOINTS.length),
  };
})();
const bones = bonesOf(REST, backOf(mannequin.position)),
  cut = (id: PlanId) => carve(mannequin, planOf(id, REST, JOINTS, at), { bones, joint: at });

/** Edges that only one triangle has, in a list of triangles. Corners in the same place are the same corner. */
function openEdges(
  all: [position: ArrayLike<number>, index: ArrayLike<number>, piece: (v: number) => number][],
) {
  const edges = new Map<string, number>();
  let sides = 0;
  for (const [pos, index, piece] of all)
    for (let i = 0; i < index.length; i += 3) {
      const c = [0, 1, 2].map((j) => {
        const v = index[i + j];
        return [0, 1, 2].map((k) => Math.round(pos[v * 3 + k] * 2e4)).join() + '#' + piece(v);
      });
      if (new Set(c).size < 3) continue;
      for (let j = 0; j < 3; j++) {
        const [a, b] = [c[j], c[(j + 1) % 3]],
          e = a < b ? `${a}|${b}` : `${b}|${a}`;
        edges.set(e, (edges.get(e) ?? 0) + 1);
        sides++;
      }
    }
  return [...edges.values()].filter((n) => n === 1).length / sides;
}
const pieces = (c: Carved): Parameters<typeof openEdges>[0] => {
  const of = (list: ArrayLike<number>) => (v: number) => Math.floor(list[v * 4] / JOINTS.length);
  return [
    [mannequin.position, c.near, (v) => c.label[v]],
    [c.edge.position, c.edge.near, of(c.edge.skinIndex)],
    [c.raw.position, c.raw.index, of(c.raw.skinIndex)],
  ];
};

test('the mannequin itself is closed', () => {
  assert.equal(openEdges([[mannequin.position, mannequin.near, () => 0]]), 0);
});

const STYLES = Object.keys(HOW) as DiceStyle[];
for (const style of STYLES)
  test(`${style}: every piece is closed, with flesh and bone where it was cut`, () => {
    const c = cut(planId(style)),
      open = openEdges(pieces(c));
    assert.ok(c.parts.length > 1, 'it is still in one piece');
    // where three cuts meet, a hair of a gap is let through
    assert.ok(open < 0.005, `${(open * 100).toFixed(2)}% of the edges are open`);
    const what = new Set(Array.from(c.raw.tissue).filter((_, i) => i % 3 === 1));
    assert.ok(what.has(0), 'there is no flesh');
    // a blade leaves bone flush with the flesh, where the material paints it. Anything else leaves ends sticking out
    assert.equal(what.has(1), HOW[style] !== 'clean');
    // every piece has a cut face and can fall
    c.parts.forEach((name, i) => {
      // some cuts miss
      if (!Array.from(c.label).includes(i)) return;
      assert.ok(
        c.mouths.some((m) => m.part === i),
        `${name} has no cut face`,
      );
      assert.ok(
        c.chunks.some((k) => k.part === i),
        `${name} has no limb`,
      );
    });
    for (const list of [c.edge.position, c.raw.position, c.raw.normal])
      assert.ok(list.every(Number.isFinite));
    for (const { skinWeight } of [c.edge, c.raw])
      for (let v = 0; v < skinWeight.length; v += 4)
        assert.ok(
          Math.abs(skinWeight[v] + skinWeight[v + 1] + skinWeight[v + 2] + skinWeight[v + 3] - 1) < 1e-4,
        );
  });

/** The mannequin with tubes of cloth on, open below, that swing more the lower they go. */
const ROWS = 12,
  ROUND = 24,
  dress = (tubes: { x: number; top: number; long: number; r: number }[]): Flesh => {
    const N = mannequin.position.length / 3,
      at0: number[] = [],
      tris: number[] = [];
    for (const { x, top, long, r } of tubes) {
      const from = N + at0.length / 3;
      for (let row = 0; row <= ROWS; row++)
        for (let i = 0; i < ROUND; i++) {
          const a = (i / ROUND) * Math.PI * 2;
          at0.push(x + Math.sin(a) * r, top - (row / ROWS) * long, Math.cos(a) * r);
          if (row === ROWS) continue;
          const [p, q] = [from + row * ROUND + i, from + row * ROUND + ((i + 1) % ROUND)];
          tris.push(p, p + ROUND, q, q, p + ROUND, q + ROUND);
        }
    }
    const n = at0.length / 3,
      longer = (list: Float32Array, size: number, of = (_: number) => 0) =>
        Float32Array.from([...list, ...Array.from({ length: n * size }, (_, i) => of(i))]),
      looseBy = new Float32Array((N + n) * 4);
    for (let i = 0; i < n; i++) looseBy[(N + i) * 4] = (Math.floor(i / ROUND) % (ROWS + 1)) / ROWS;
    return {
      ...mannequin,
      position: longer(mannequin.position, 3, (i) => at0[i]),
      normal: longer(mannequin.normal, 3),
      uv: longer(mannequin.uv, 2),
      part: longer(mannequin.part, 3, (i) => (i % 3 ? 0 : 8)),
      shade: longer(mannequin.shade, 1),
      skinIndex: Uint16Array.from([...Array.from(mannequin.skinIndex), ...Array(n * 4).fill(0)]),
      skinWeight: longer(mannequin.skinWeight, 4, (i) => (i % 4 ? 0 : 1)),
      near: Uint32Array.from([...Array.from(mannequin.near), ...tris]),
      far: Uint32Array.from([...Array.from(mannequin.far), ...tris]),
      solid: [mannequin.near.length, mannequin.far.length],
      looseAt: new Uint8Array((N + n) * 4).fill(3),
      looseBy,
    };
  };

test('clothes that hang loose are cut too, but are not flesh, and go on hanging from the same place', () => {
  const skirt = dress([{ x: 0, top: 0.3, long: 0.36, r: 0.24 }]),
    plan = planOf(planId('waist'), REST, JOINTS, at),
    bare = cut(planId('waist')),
    c = carve(skirt, plan, { bones, joint: at });
  assert.equal(c.raw.index.length, bare.raw.index.length, 'the skirt grew flesh');
  assert.deepEqual(c.parts, bare.parts);
  const { part, position, looseAt, looseBy: by } = c.edge;
  let some = 0;
  for (let v = 0; v < part.length / 3; v++) {
    if (part[v * 3] !== 8) continue;
    some++;
    assert.equal(looseAt[v * 4], 3);
    // the same slope as the skirt itself
    const sum = by[v * 4] + by[v * 4 + 1] + by[v * 4 + 2] + by[v * 4 + 3];
    assert.ok(Math.abs(sum - (0.3 - position[v * 3 + 1]) / 0.36) < 1e-3);
  }
  assert.ok(some > ROUND, 'the skirt was not cut');
});

test('no triangle has corners on two pieces, which would stretch it when they come apart', () => {
  // a cut through both legs leaves two pieces, and the cloth has to go with the right one
  const trousers = dress([-0.15, 0.15].map((x) => ({ x, top: -0.1, long: 0.7, r: 0.1 })));
  for (const style of STYLES) {
    const c = carve(trousers, planOf(planId(style), REST, JOINTS, at), { bones, joint: at }),
      own = (v: number) => c.label[v],
      made = (v: number) => Math.floor(c.edge.skinIndex[v * 4] / JOINTS.length);
    for (const [name, list, on] of [
      ['near', c.near, own],
      ['near, cut', c.edge.near, made],
      ['far', c.far, own],
      ['far, cut', c.edge.far, made],
    ] as const) {
      let torn = 0;
      for (let i = 0; i < list.length; i += 3)
        if (on(list[i]) !== on(list[i + 1]) || on(list[i]) !== on(list[i + 2])) torn++;
      assert.equal(torn, 0, `${style}, ${name}: ${torn} of ${list.length / 3}`);
    }
  }
});

test('clean cuts, tears and crushing leave different faces', () => {
  /** How far a face strays from flat. */
  const rough = (id: PlanId) => {
    const c = cut(id),
      [p] = planOf(id, REST, JOINTS, at),
      n = new Vector3(...p.n).normalize(),
      o = new Vector3(...p.at),
      v = new Vector3(),
      { position, tissue } = c.raw;
    let sum = 0,
      count = 0;
    for (let i = 0; i < position.length; i += 3) {
      if (tissue[i + 1]) continue;
      sum += Math.abs(v.fromArray(position, i).sub(o).dot(n));
      count++;
    }
    return sum / count;
  };
  const [clean, torn, crushed] = (['clean', 'torn', 'crushed'] as const).map((how) =>
    rough(planId('head', how)),
  );
  assert.ok(clean * 2 < torn, `clean ${clean}, torn ${torn}`);
  assert.ok(clean * 2 < crushed, `clean ${clean}, crushed ${crushed}`);
  assert.ok(Math.abs(torn - crushed) > torn * 0.1, `torn ${torn}, crushed ${crushed}`);
});

test('a severed part falls, lies on the floor and comes to rest', () => {
  const bulk = (limb: string, x: number, y: number, long: number, weight: number): Bulk => ({
      limb,
      weight,
      mid: new Vector3(x, y, 0),
      tips: [-1, 1].flatMap((i) =>
        [-1, 1].flatMap((j) => [-1, 1].map((k) => new Vector3(x + i * 8, y + j * long, k * 8))),
      ),
    }),
    limp = new Limp(
      [bulk('thigh', 0, 150, 36, 6), bulk('shin', 0, 70, 36, 4)],
      [
        {
          a: 'thigh',
          b: 'shin',
          at: new Vector3(0, 110, 0),
          way: new Vector3(0, -1, 0),
          now: new Vector3(0, -1, 0),
          most: 2.2,
          hinge: { axis: new Vector3(1, 0, 0), from: 0, to: 2.4 },
        },
      ],
    ),
    room = { half: 300, back: -100, front: 100 };
  limp.fling(new Vector3(9, 8, 0), new Vector3(0.05, 0, -0.2));
  let ticks = 0;
  while (!limp.rest && ticks < 900) {
    limp.step(room);
    ticks++;
  }
  assert.ok(limp.rest, 'it never comes to rest');
  const p = new Vector3();
  let low = 99;
  for (const s of limp.solids)
    for (const o of s.out) {
      p.copy(o).applyQuaternion(s.turn).add(s.at);
      low = Math.min(low, p.y);
      assert.ok(p.y > -3, `${s.limb} is ${-p.y} under the floor`);
      assert.ok(Math.abs(p.x) < room.half + 4 && p.z > room.back - 4 && p.z < room.front + 4);
    }
  assert.ok(low < 3, 'it floats');
  // still in one piece
  const [a, b] = limp.solids,
    end = (s: typeof a) => new Vector3(0, 110, 0).sub(s.mid).applyQuaternion(s.turn).add(s.at);
  assert.ok(end(a).distanceTo(end(b)) < 2, 'the knee came apart');
});

test('shoes that stand a little deep in the floor do not launch what is above them', () => {
  const tips = [-12, 12].flatMap((x) =>
      [-12, 12].flatMap((z) => [-10, 170].map((y) => new Vector3(x, y, z))),
    ),
    limp = new Limp([{ limb: 'body', weight: 20, mid: new Vector3(0, 80, 0), tips }], []);
  let high = 0;
  for (let i = 0; i < 60; i++) {
    limp.step({ half: 300, back: -100, front: 100 });
    high = Math.max(high, limp.solids[0].at.y);
  }
  assert.ok(high < 95, `it jumped to ${high}`);
});

test('the skeleton fits inside the body and is made of closed splinters', () => {
  const s = splinters({ rest: REST, joints: JOINTS, position: mannequin.position, brow: 0.81, chin: 0.665 }),
    N = s.on.length;
  assert.equal(s.position.length, N * 3);
  assert.equal(s.hub.length, N * 4);
  for (const list of [s.position, s.normal, s.hub]) assert.ok(list.every(Number.isFinite));
  assert.ok(s.on.every((j) => j < JOINTS.length));
  assert.ok(s.index.every((i) => i < N));
  // each splinter is one piece with a middle of its own, and closed
  const hub = (v: number) => s.hub[v * 4] * 31 + s.hub[v * 4 + 1] * 177 + s.hub[v * 4 + 2] * 1013;
  assert.ok(new Set(Array.from({ length: N }, (_, v) => hub(v))).size > 150);
  assert.ok(openEdges([[s.position, s.index, hub]]) < 0.002);
  // broken from the start, in the skull, the ribs, the hips and the limbs
  const broken = new Set<string>();
  for (let v = 0; v < N; v++) if (s.hub[v * 4 + 3] > 0.5) broken.add(JOINTS[s.on[v]]);
  for (const j of ['head', 'jaw', 'chest', 'pelvis', 'thighL', 'shinR', 'farmL', 'uarmR'])
    assert.ok(broken.has(j), `nothing breaks at the ${j}`);
  const p = new Vector3(),
    low = new Vector3(9, 9, 9),
    high = low.clone().negate();
  for (let v = 0; v < N; v++) {
    p.fromArray(s.position, v * 3);
    low.min(p);
    high.max(p);
  }
  assert.ok(low.y > -0.98 && high.y < 0.96, `it goes from ${low.y} to ${high.y}`);
});
