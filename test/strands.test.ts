// Single hairs of the 3D fighters (src/world/strands.ts), on a body in pieces.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BufferAttribute, BufferGeometry } from 'three';
import { parted } from '../src/world/strands.ts';

test('every hair goes with the piece it grows on', () => {
  const hairs = new BufferGeometry(),
    // two strands of five vertices, both held by bones 3 and 7
    bones = new Uint8Array(Array.from({ length: 10 }, () => [3, 7, 0, 0]).flat());
  hairs.setAttribute('position', new BufferAttribute(new Float32Array(30), 3));
  hairs.setAttribute('skinIndex', new BufferAttribute(bones, 4));
  hairs.setIndex([0, 1, 2, 5, 6, 7]);
  // they grow on vertex 0 and vertex 2 of the body, which are on piece 1 and piece 4
  hairs.userData.roots = [0, 2];
  const cut = parted(hairs, [1, 0, 4], 70),
    first = (v: number) => [cut.attributes.skinIndex.getX(v), cut.attributes.skinIndex.getY(v)];
  assert.deepEqual(first(4), [73, 77]);
  assert.deepEqual(first(5), [283, 287]);
  assert.equal(cut.attributes.position, hairs.attributes.position, 'the rest is shared');
  assert.equal(hairs.attributes.skinIndex.getX(5), 3, 'and the whole head stays as it was');
});
