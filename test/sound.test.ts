import assert from 'node:assert/strict';
import { test } from 'node:test';
import { blockLayers, hitLayers, type Layer } from '../src/audio.ts';
import { FOLEY, RATE, render, takesOf, type Foley } from '../src/foley.ts';
import { POWERS } from '../src/impact.ts';

const all = new Map(FOLEY.map((s) => [s, Array.from({ length: takesOf(s) }, (_, n) => render(s, n))]));
const rms = (d: Float32Array) => Math.sqrt(d.reduce((a, x) => a + x * x, 0) / d.length);
/** How much two takes move together: 1 is the same sound, 0 is unrelated. */
const alike = (a: Float32Array, b: Float32Array) => a.reduce((t, x, i) => t + x * b[i], 0) / a.length / rms(a) / rms(b);
/** Share of the energy above a pitch, by a simple one-pole filter. */
function bright(d: Float32Array, hz = 2000) {
  const k = 1 - Math.exp((-2 * Math.PI * hz) / RATE);
  let low = 0, high = 0;
  for (const x of d) { low += k * (x - low); high += (x - low) ** 2; }
  return high / d.length / rms(d) ** 2;
}
const mix = (layers: Layer[]) => {
  const out = new Float32Array(RATE * 2);
  for (const [s, v, after = 0] of layers) all.get(s)![0].forEach((x, i) => { out[i + Math.round(after * RATE)] += x * v; });
  return out;
};
const energy = (layers: Layer[]) => rms(mix(layers));

test('every sound is clean: no gaps in the maths, no clipping, and no click at the end', () => {
  for (const [s, takes] of all)
    for (const d of takes) {
      assert.ok(d.every(Number.isFinite), s);
      const top = d.reduce((m, x) => Math.max(m, Math.abs(x)), 0);
      assert.ok(top > 0.85 && top <= 0.901, `${s} peaks at ${top}`);
      assert.ok(Math.abs(d.at(-1)!) < 0.001, s);
      assert.ok(rms(d) > 0.02, `${s} is nearly silent`);
    }
});

test('no two takes of a sound are the same', () => {
  // low drops are the same shape on purpose, and only shift in pitch
  for (const [s, takes] of all) {
    assert.ok(takes.length > 1, s);
    takes.forEach((a, i) => takes.slice(i + 1).forEach((b) => assert.ok(alike(a, b) < 0.97, `${s} ${alike(a, b)}`)));
  }
});

test('impacts start at once, so they land on the frame of the hit', () => {
  const now: Foley[] = ['smack', 'thud', 'crack', 'slice', 'cleave', 'clink', 'clang', 'knock', 'shatter', 'fall'];
  for (const s of now)
    for (const d of all.get(s)!) assert.ok(d.findIndex((x) => Math.abs(x) > 0.25) < RATE * 0.012, s);
});

test('harder hits are bigger, blades are brighter than fists, and blocks have nothing wet in them', () => {
  for (const slash of [false, true])
    POWERS.slice(1).forEach((p, i) => assert.ok(energy(hitLayers(slash, p)) > energy(hitLayers(slash, POWERS[i])) * 1.1, p));
  for (const p of POWERS) {
    assert.ok(bright(mix(hitLayers(true, p))) > bright(mix(hitLayers(false, p))), p);
    assert.ok(blockLayers(p).every(([s]) => ['clink', 'clang', 'thud'].includes(s)));
    assert.ok(energy(blockLayers(p)) < energy(hitLayers(false, 'kill')));
  }
});
