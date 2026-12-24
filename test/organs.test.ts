import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Vector3 } from 'three';
import { KINDS } from '../src/gore.ts';
import { shown } from '../src/shown.ts';
import { organs } from '../src/world/organs.ts';

const all = organs(),
  rough = organs(true),
  /** Those for up close and those for further away. */
  both = [...Object.entries(all), ...Object.entries(rough).map(([k, g]) => [`rough ${k}`, g] as const)];

test('every kind of loose piece has a shape', () => {
  for (const k of Object.keys(KINDS)) assert.equal(k in all, k !== 'body', k);
});

test('what a scene holds up stays where the scene drew it', () => {
  // a canvas that only keeps track of where things go
  class M {
    a = 1;
    b = 0;
    c = 0;
    d = 1;
    e = 0;
    f = 0;
    static of(...v: number[]) {
      const m = new M();
      [m.a, m.b, m.c, m.d, m.e, m.f] = v;
      return m;
    }
    multiply(o: M) {
      return M.of(
        this.a * o.a + this.c * o.b,
        this.b * o.a + this.d * o.b,
        this.a * o.c + this.c * o.d,
        this.b * o.c + this.d * o.d,
        this.a * o.e + this.c * o.f + this.e,
        this.b * o.e + this.d * o.f + this.f,
      );
    }
    translate(x: number, y: number) {
      return this.multiply(M.of(1, 0, 0, 1, x, y));
    }
    scale(s: number) {
      return this.multiply(M.of(s, 0, 0, s, 0, 0));
    }
    rotate(deg: number) {
      const r = (deg * Math.PI) / 180;
      return this.multiply(M.of(Math.cos(r), Math.sin(r), -Math.sin(r), Math.cos(r), 0, 0));
    }
    inverse() {
      const k = this.a * this.d - this.b * this.c;
      return M.of(
        this.d / k,
        -this.b / k,
        -this.c / k,
        this.a / k,
        (this.c * this.f - this.d * this.e) / k,
        (this.b * this.e - this.a * this.f) / k,
      );
    }
  }
  let now = M.of(2, 0, 0, 2, 640, 500); // the camera
  const c = { getTransform: () => now } as unknown as CanvasRenderingContext2D;
  shown.begin(c);
  now = now.translate(100, -200).rotate(90);
  shown.organ(c, 'heart', { x: 10, y: 0 }, 1.5);
  shown.cord(
    c,
    [
      { x: 0, y: 0 },
      { x: 20, y: 0, z: 5 },
    ],
    8,
  );
  const at = new Vector3().applyMatrix4(shown.organs[0].at),
    top = new Vector3(0, 1, 0).applyMatrix4(shown.organs[0].at).sub(at);
  // 10 to the right on paper that is turned a quarter clockwise is 10 down
  assert.ok(Math.hypot(at.x - 100, at.y - 190) < 1e-6 && at.z > 0);
  assert.ok(Math.abs(top.x - 1.5) < 1e-6 && Math.abs(top.y) < 1e-6);
  const { p, r } = shown.cords[0];
  assert.ok(Math.hypot(p[1].x - 100, p[1].y + 180) < 1e-6 && p[1].z === 5 && Math.abs(r - 8) < 1e-6);
  shown.begin(c);
  assert.equal(shown.organs.length + shown.cords.length, 0);
});

test('organs are closed, so that they are solid from every side', () => {
  for (const [name, g] of both) {
    const p = g.attributes.position,
      ix = g.index!.array,
      // corners at the same place are the same corner
      key = (i: number) => [p.getX(i), p.getY(i), p.getZ(i)].map((v) => Math.round(v * 500)).join();
    const open = new Map<string, number>();
    for (let i = 0; i < ix.length; i += 3) {
      const t = [0, 1, 2].map((k) => key(ix[i + k]));
      if (new Set(t).size < 3) continue; // no wider than a line
      for (let k = 0; k < 3; k++) {
        const e = `${t[k]}|${t[(k + 1) % 3]}`,
          back = `${t[(k + 1) % 3]}|${t[k]}`;
        if (open.get(back)) open.set(back, open.get(back)! - 1);
        else open.set(e, (open.get(e) ?? 0) + 1);
      }
    }
    const left = [...open.values()].reduce((a, b) => a + b, 0);
    assert.equal(left, 0, `${name} has ${left} loose edges`);
  }
});

test('the outside of an organ is its outside', () => {
  const [a, b, c] = [new Vector3(), new Vector3(), new Vector3()];
  for (const [name, g] of both) {
    const p = g.attributes.position,
      n = g.attributes.normal,
      ix = g.index!.array;
    let volume = 0,
      wrong = 0;
    for (let i = 0; i < ix.length; i += 3) {
      a.fromBufferAttribute(p, ix[i]);
      b.fromBufferAttribute(p, ix[i + 1]);
      c.fromBufferAttribute(p, ix[i + 2]);
      volume += a.dot(b.clone().cross(c)) / 6;
      const face = b.sub(a).cross(c.sub(a));
      if (face.dot(new Vector3().fromBufferAttribute(n, ix[i])) < 0) wrong += face.length();
    }
    assert.ok(volume > 0, `${name} is inside out`);
    const area = wrong / 2;
    assert.ok(
      area < (name.startsWith('rough') ? 0.03 : 0.02) * volume ** (2 / 3) * 6,
      `${name}: ${area.toFixed(1)} of its surface is lit from the wrong side`,
    );
  }
});

test('the full number of organs is cheap enough to draw', () => {
  const each = Object.values(all).map((g) => g.index!.count / 3);
  assert.ok(Math.max(...each) < 4500, `${Math.max(...each)} triangles in the largest`);
});

test('rough organs are much cheaper, and as large as the others', () => {
  const sum = (o: typeof all) => Object.values(o).reduce((n, g) => n + g.index!.count / 3, 0);
  assert.ok(sum(rough) < 0.5 * sum(all), `${sum(rough)} triangles against ${sum(all)}`);
  for (const [k, g] of Object.entries(rough)) {
    const [a, b] = [g, all[k as keyof typeof all]].map((q) => {
      q.computeBoundingSphere();
      return q.boundingSphere!.radius;
    });
    assert.ok(Math.abs(a / b - 1) < 0.1, `${k} changes size from ${b.toFixed(1)} to ${a.toFixed(1)}`);
  }
});
