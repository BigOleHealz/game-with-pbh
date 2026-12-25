import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Bone, Float32BufferAttribute, IcosahedronGeometry, Skeleton, Uint16BufferAttribute, Vector3 } from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { Crust, type Slab } from '../src/world/crust.ts';

/** A ball for a body, all of it on one bone. */
function ball() {
  const g = new IcosahedronGeometry(0.3, 40);
  g.deleteAttribute('uv');
  const skin = mergeVertices(g),
    n = skin.attributes.position.count;
  skin.setAttribute('skinIndex', new Uint16BufferAttribute(new Uint16Array(n * 4), 4));
  skin.setAttribute('skinWeight', new Float32BufferAttribute(Array.from({ length: n }, () => [1, 0, 0, 0]).flat(), 4));
  skin.setAttribute('_part', new Float32BufferAttribute(new Float32Array(n * 3), 3));
  return skin;
}
const SLABS: Slab[] = [
  { at: [0, 0], way: [0, 0, 1], r: 0.1 },
  { at: [0.2, 0.1], way: [1, 0, 0.3], r: 0.1 },
  { at: [-0.2, 0], way: [-1, 0, 0.3], r: 0.1 },
];

test('slabs grow out of the skin, each in its own place', () => {
  const crust = new Crust(ball(), new Skeleton([new Bone()]), SLABS, { value: null }),
    { position, normal, kind, skinWeight } = crust.object.geometry.attributes,
    middle = SLABS.map(() => new Vector3()),
    count = [0, 0, 0],
    p = new Vector3();
  assert.equal(position.count % 3, 0);
  for (let i = 0; i < position.count; i++) {
    p.fromBufferAttribute(position, i);
    assert.ok(Math.abs(p.length() - 0.3) < 0.01 && normal.getX(i) * p.x >= -1e-6, 'on the skin, facing out');
    assert.equal(skinWeight.getX(i), 1);
    middle[kind.getX(i)].add(p);
    count[kind.getX(i)]++;
  }
  SLABS.forEach(({ way }, i) => {
    assert.ok(count[i] > 300, `slab ${i} is there`);
    assert.ok(middle[i].normalize().dot(new Vector3(...way).normalize()) > 0.7, `slab ${i} faces its way`);
  });
});

test('a slab breaks at once and grows back slowly', () => {
  const crust = new Crust(ball(), new Skeleton([new Bone()]), SLABS, { value: null }),
    there = () => crust.there.value.toArray().map((v) => +v.toFixed(2));
  crust.set(3);
  assert.deepEqual(there(), [1, 1, 1]);
  crust.set(2);
  assert.deepEqual(there(), [1, 1, 0]);
  crust.set(3);
  assert.deepEqual(there(), [1, 1, 0.03]);
  for (let i = 0; i < 40; i++) crust.set(3);
  assert.deepEqual(there(), [1, 1, 1]);
  crust.set(0);
  assert.equal(crust.object.visible, false);
});
