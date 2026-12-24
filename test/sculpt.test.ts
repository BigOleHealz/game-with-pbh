import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Vector3, type BufferGeometry } from 'three';
import { entrails, hog, offal, severed } from '../src/world/butchery.ts';
import { bigFace, gutDog, HEADS, horse, jackHead, popcorn, regular, talon, winch } from '../src/world/fairground.ts';
import { front, hewn, skull } from '../src/world/relics.ts';
import { ball, sculpt } from '../src/world/sculpt.ts';
import { STUFF } from '../src/world/stuff.ts';

const triangles = (g: BufferGeometry) => g.index!.count / 3;
const look = { color: '#ffffff', kind: 'bone' } as const;
const egg = (cut = false) =>
  sculpt({
    lumps: [ball([0, 0, 0], 20, look), ...(cut ? [ball([0, 0, 20], 9, { ...look, cut })] : [])],
    from: [-22, -22, -22],
    to: [22, 22, 22],
    cell: 2,
    melt: 3,
  });

test('a sculpted ball is round, closed and faces outwards', () => {
  const g = egg(),
    { position: p, normal: n } = g.attributes,
    edges = new Map<string, number>(),
    ix = g.index!;
  for (let i = 0; i < p.count; i++) {
    const at = new Vector3().fromBufferAttribute(p, i);
    assert.ok(Math.abs(at.length() - 20) < 0.5);
    assert.ok(at.normalize().dot(new Vector3().fromBufferAttribute(n, i)) > 0.95);
  }
  for (let i = 0; i < ix.count; i += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => new Vector3().fromBufferAttribute(p, ix.getX(i + k)));
    assert.ok(b.clone().sub(a).cross(c.clone().sub(a)).dot(a) >= 0, 'seen from outside');
    for (const [q, w] of [
      [0, 1],
      [1, 2],
      [2, 0],
    ])
      edges.set(`${ix.getX(i + q)} ${ix.getX(i + w)}`, 1);
  }
  for (const e of edges.keys()) assert.ok(edges.has(e.split(' ').reverse().join(' ')), 'no holes');
});

test('carving takes something away and leaves a darker hollow', () => {
  const g = egg(true),
    { position: p, mat } = g.attributes;
  let deepest = 20,
    shut = 1;
  for (let i = 0; i < p.count; i++)
    if (Math.hypot(p.getX(i), p.getY(i)) < 3 && p.getZ(i) > 0) {
      deepest = Math.min(deepest, p.getZ(i));
      shut = Math.min(shut, mat.getY(i));
    }
  assert.ok(Math.abs(deepest - 11) < 1.5);
  assert.ok(shut < 0.9);
});

test('triangles that nobody sees are left out', () => {
  const g = egg(),
    q = front(g, (at) => at.z > 0);
  assert.ok(triangles(q) < triangles(g) * 0.6 && triangles(q) > triangles(g) * 0.4);
  assert.ok(q.attributes.position.count < g.attributes.position.count * 0.65);
});

test('props are made of something, and stay light enough to draw many of', () => {
  const all: [string, BufferGeometry, number][] = [
    ['hog', hog(6), 7000],
    ['entrails', entrails(4.4), 2500],
    ['head', severed(3.9), 6000],
    ['offal', offal(), 11000],
    ['skull', skull(6), 1500],
    ['stone', hewn(1, '#777777', 20), 600],
    ['horse', horse(5), 6000],
    ['someone in the crowd', regular(8), 1500],
    ...HEADS.map((h, i): [string, BufferGeometry, number] => [`head ${i}`, h(6), 2500]),
    ['balloon dog', gutDog(4), 3500],
    ['popcorn', popcorn(), 16000],
    ['clown', jackHead(4), 13000],
    ['face on the wall', bigFace(9), 32000],
    ['claw', talon(), 1500],
    ['winch', winch(), 3000],
  ];
  for (const [name, g, most] of all) {
    const { position, mat, color } = g.attributes;
    assert.ok(triangles(g) < most, `${name} has ${triangles(g)} triangles`);
    for (let i = 0; i < position.count; i++) {
      assert.ok(STUFF[mat.getX(i)], name);
      assert.ok(
        [position.getX(i), position.getY(i), position.getZ(i), color.getX(i)].every(Number.isFinite),
        name,
      );
    }
  }
});
