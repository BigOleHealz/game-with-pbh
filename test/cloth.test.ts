// Hair and clothes that swing (src/cloth.ts), without a model or a picture.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Matrix4, Vector3 } from 'three';
import { Cloth, fromTheBody, type Hanging, LINKS } from '../src/cloth.ts';

const hem: Hanging = {
  part: 'hem',
  at: [
    [0, 0.4, 0.1],
    [0, 0.25, 0.1],
    [0, 0.1, 0.1],
  ],
  out: [0, 0, 1],
  bones: [[0, 1]],
  stiff: 0.12,
  drag: 0.1,
  limit: 24,
};
const string: Hanging = { ...hem, part: 'string', stiff: 0.02, limit: 50, at: [...hem.at, [0, -0.1, 0.1]] };
/** A body of 370 units a metre, as the game has it, with its middle somewhere and leaning forward. */
const body = (x = 0, y = 190, lean = 0) => {
  const m = new Matrix4().makeRotationX(lean).scale(new Vector3(370, 370, 370));
  return [m.setPosition(x, y, 0)];
};
/** Where a point of the model at rest ends up, by the matrix that the graphics card gets for a link. */
const moved = (c: Cloth, link: number, [x, y, z]: readonly number[]) => {
  const r = c.rows.subarray(link * 12, link * 12 + 12);
  return new Vector3(...[0, 4, 8].map((k) => r[k] * x + r[k + 1] * y + r[k + 2] * z + r[k + 3]));
};
const swing = (c: Cloth) => moved(c, 1, hem.at[2]).distanceTo(new Vector3(...hem.at[2]));

test('a body that stands still leaves the model exactly as it was made', () => {
  const c = new Cloth([hem, string]);
  for (let i = 0; i < 200; i++) c.update(body(), i);
  for (let link = 0; link < c.links; link++)
    for (const p of hem.at) assert.ok(moved(c, link, p).distanceTo(new Vector3(...p)) < 1e-4);
});

test('it trails behind a dash, then settles', () => {
  const c = new Cloth([hem]);
  let x = 0;
  c.update(body(), 0);
  for (let i = 1; i < 12; i++) c.update(body((x += 14)), i);
  assert.ok(moved(c, 1, hem.at[2]).x < -0.02, 'it is behind');
  for (let i = 12; i < 200; i++) c.update(body(x), i);
  assert.ok(swing(c) < 1e-3, `still ${swing(c)} away`);
});

test('it keeps its length and stays out of the body, however it is thrown about', () => {
  const c = new Cloth([hem, string]);
  let link = 0;
  for (let i = 0; i < 400; i++) {
    c.update(body(Math.sin(i / 3) * 120, 260 + Math.cos(i / 5) * 90, Math.sin(i / 7) * 1.5), i);
    link = 0;
    for (const h of [hem, string])
      for (let k = 1; k < h.at.length; k++, link++) {
        const a = moved(c, link, h.at[k - 1]),
          b = moved(c, link, h.at[k]);
        assert.ok(
          Math.abs(a.distanceTo(b) - (h.at[k - 1][1] - h.at[k][1])) < 1e-4,
          'a link is as long as it was',
        );
        assert.ok([...c.rows].every(Number.isFinite));
        // the limit on its turn comes after, and can take back a little
        assert.ok(b.z > 0.1 - 0.02, `${h.part} is ${0.1 - b.z} inside the body at step ${i}`);
      }
  }
});

test('hair that hangs from an upright head stays behind a back that leans under it', () => {
  const lean = (behind?: number) => {
    const c = new Cloth([{ ...string, behind }]),
      [head] = body(),
      [chest] = body(0, 190, -0.7);
    for (let i = 0; i < 200; i++) c.update([head, chest], i);
    const at = moved(c, 2, string.at[3]).applyMatrix4(head).applyMatrix4(chest.clone().invert());
    return at.z - 0.1;
  };
  assert.ok(lean() < -0.05, 'it goes through without the rule');
  assert.ok(lean(1) > -0.02, `${lean(1)} into the back`);
});

test('no time passing means no movement, and a skipped picture is caught up on', () => {
  const run = (every: number) => {
    const c = new Cloth([hem]);
    c.update(body(), 0);
    c.update(body(20), 1);
    for (let i = 1 + every; i <= 1 + every * 4; i += every) c.update(body(20), i);
    return c;
  };
  const c = run(1),
    was = [...c.rows];
  c.update(body(20), 5);
  c.update(body(20), 5);
  c.rows.forEach((v, i) => assert.ok(Math.abs(v - was[i]) < 1e-5));
  const slow = new Cloth([hem]);
  slow.update(body(), 0);
  slow.update(body(20), 1);
  slow.update(body(20), 5);
  slow.rows.forEach((v, i) => assert.ok(Math.abs(v - was[i]) < 1e-5));
});

test('being put somewhere else, or a new round, does not whip it', () => {
  const c = new Cloth([hem]);
  c.update(body(), 0);
  c.update(body(600), 1);
  assert.ok(swing(c) < 1e-5);
  c.update(body(620), 2);
  c.update(body(620), NaN);
  assert.ok(swing(c) < 1e-5);
});

test('a string hangs straight down when the body leans, and never past that', () => {
  const c = new Cloth([string]);
  // leaning back, so that it falls away from the chest
  for (let i = 0; i < 600; i++) c.update(body(0, 190, 0.5), i);
  const m = body(0, 190, 0.5)[0],
    top = new Vector3(...string.at[0]).applyMatrix4(m),
    end = moved(c, 2, string.at[3]).applyMatrix4(m);
  const off = Math.atan2(Math.hypot(end.x - top.x, end.z - top.z), top.y - end.y);
  assert.ok(off < 0.5, `${off} from straight down`);
});

test('cloth lies on the floor, not in it', () => {
  const c = new Cloth([string]);
  for (let i = 0; i < 100; i++) c.update(body(0, 190 - i * 2), i);
  const m = body(0, -8)[0];
  assert.ok(moved(c, 0, string.at[1]).applyMatrix4(m).y > 0);
});

test('more links than the shaders have room for are refused', () => {
  assert.throws(() => new Cloth(Array.from({ length: LINKS }, () => hem)), /room for/);
});

test('the clothes of someone in pieces come to rest on them', () => {
  const c = new Cloth([hem, string]);
  for (let i = 0; i < 20; i++) c.update(body(i * 24), i);
  const was = swing(c);
  assert.ok(was > 0.01);
  for (let i = 0; i < 60; i++) c.settle();
  assert.ok(swing(c) < was * 0.01, `${was} to ${swing(c)}`);
});

test('a hem under an arm hangs from the body, and a sleeve from the arm', () => {
  const bones = ['spine', 'chest', 'uarmL', 'farmL'],
    held = (...b: Hanging['bones']) => fromTheBody([{ ...hem, bones: b }], bones)[0].bones;
  assert.deepEqual(held([2, 0.6], [1, 0.3], [0, 0.1]), [
    [1, 0.3 / 0.4],
    [0, 0.1 / 0.4],
  ]);
  assert.deepEqual(held([2, 0.9], [1, 0.1]), [
    [2, 0.9],
    [1, 0.1],
  ]);
  assert.deepEqual(held([3, 0.7], [2, 0.3]), [
    [3, 0.7],
    [2, 0.3],
  ]);
});

test('a hem that goes round the body never stands far out from it', () => {
  const c = new Cloth([
    { ...hem, beside: 1 },
    { ...hem, beside: 0 },
  ]);
  for (let i = 0; i < 90; i++) c.update(body(0, 190, 1.5), i);
  const out = moved(c, 1, hem.at[2]).z - hem.at[2][2];
  assert.ok(out > 0.005 && out < 0.03, `it stands out ${out}`);
});
