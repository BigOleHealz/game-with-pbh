import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PLACES } from '../src/air.ts';
import { blockLayers, blowLayers, hitLayers, swingOf, type Layer } from '../src/audio.ts';
import { FOLEY, RATE, render, takesOf, type Foley } from '../src/foley.ts';
import { BULKS, HEARD } from '../src/heard.ts';
import { POWERS } from '../src/impact.ts';
import { BOSS, CHARS, ROSTER, type MoveId } from '../src/moves.ts';
import { STAGES } from '../src/stages.ts';
import { THINGS } from '../src/things.ts';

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
  for (const [s, v, after = 0, rate = 1] of layers) {
    const d = all.get(s)![0], from = Math.round(after * RATE);
    for (let i = 0; i * rate < d.length; i++) out[i + from] += d[Math.floor(i * rate)] * v;
  }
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
  const now: Foley[] = ['smack', 'thud', 'crack', 'slice', 'cleave', 'clink', 'clang', 'knock', 'shatter', 'fall',
    'snap', 'pop', 'skull', 'stab', 'click', 'wood', 'lash'];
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

test('bone, flesh, blade, blunt and cloth can’t be taken for each other', () => {
  const kinds: Record<string, Foley[]> = {
    bone: ['snap', 'crack', 'skull', 'teeth'], flesh: ['squish', 'slurp', 'stretch', 'gulp'],
    blade: ['slice', 'slide', 'click'], blunt: ['thud', 'sub', 'fall'], cloth: ['cloth', 'zip', 'shred'],
  };
  // how much of each sits low, high, and in its first 60 ms
  const print = (s: Foley) => {
    const d = all.get(s)![0], n = RATE * 0.06;
    return [bright(d, 300), bright(d, 2500), d.slice(0, n).reduce((a, x) => a + x * x, 0) / d.reduce((a, x) => a + x * x, 0)];
  };
  const mean = (ps: number[][]) => ps[0].map((_, i) => ps.reduce((a, p) => a + p[i], 0) / ps.length);
  const of = Object.entries(kinds).map(([k, ss]) => [k, mean(ss.map(print))] as const);
  of.forEach(([a, p], i) => of.slice(i + 1).forEach(([b, q]) => {
    const far = Math.hypot(...p.map((x, j) => x - q[j]));
    assert.ok(far > 0.15, `${a} and ${b}: ${far}`);
  }));
});

test('a swing is at its loudest as the blow lands', () => {
  for (const heavy of [false, true]) {
    const { layer: [s], lead } = swingOf(heavy);
    for (const d of all.get(s)!) {
      const at = (t: number) => rms(d.slice(Math.max(0, (t - 1.5) / 60 * RATE), (t + 1.5) / 60 * RATE));
      const top = Array.from({ length: Math.floor(d.length / RATE * 60) }, (_, t) => at(t)).reduce((b, v, t, a) => (v > a[b] ? t : b), 0);
      assert.ok(Math.abs(top - lead) <= 3, `${s} peaks at ${top}, not ${lead}`);
    }
  }
});

test('the harder the block, the louder the guard rings', () => {
  const [light, heavy, special] = (['light', 'heavy', 'special'] as const).map((p) => energy(blockLayers(p)));
  assert.ok(heavy > light * 1.2 && special > heavy * 1.2, `${light} ${heavy} ${special}`);
});

/** What is plainly stone. */
const ROCK = ['boulder', 'gate'];
const FIGHTERS = [...ROSTER, BOSS], MOVES: MoveId[] = ['lp', 'hp', 'lk', 'cl', 'chp', 'clk', 'alp', 'alk', 'ahp', 'sp', 'fsp', 'dsp', 'bsp'];

test('no two fighters walk, punch or kick with the same sound', () => {
  for (const part of ['step', 'hand', 'foot'] as const) {
    const each = FIGHTERS.filter((ch) => HEARD[ch][part] || part !== 'hand').map((ch) => JSON.stringify(HEARD[ch][part]));
    assert.equal(new Set(each).size, each.length, part);
  }
});

test('everything that is thrown leaves the hand with a sound of its own', () => {
  const heard = new Map<string, string>();
  for (const ch of FIGHTERS)
    for (const mv of MOVES) {
      const out = HEARD[ch].thrown?.[mv]?.out;
      assert.equal(!!out, !!CHARS[ch].moves[mv]?.proj, `${ch} ${mv}`);
      if (!out) continue;
      const same = heard.get(JSON.stringify(out));
      assert.ok(!same, `${ch} ${mv} is ${same}`);
      heard.set(JSON.stringify(out), `${ch} ${mv}`);
    }
});

test('whoever hits, heavy blows are louder than light ones', () => {
  for (const ch of FIGHTERS)
    for (const slash of [false, true]) {
      const [light, heavy, special] = ([['lp', 'light'], ['hp', 'heavy'], ['fsp', 'special']] as const).map(([mv, p]) => energy(blowLayers(slash, p, { ch, mv })));
      assert.ok(heavy > light * 1.5 && special > heavy, `${ch} ${light} ${heavy} ${special}`);
    }
});

test('steps are far quieter than blows', () => {
  for (const ch of FIGHTERS) assert.ok(energy(HEARD[ch].step.map(([s, v]) => [s, v * 0.18])) < energy(blowLayers(false, 'light', { ch, mv: 'lp' })) / 3, ch);
});

test('every ultimate is announced in its own way', () => {
  const each = FIGHTERS.map((ch) => JSON.stringify(HEARD[ch].omen));
  assert.equal(new Set(each).size, each.length);
  // and is over before the scene starts
  for (const ch of FIGHTERS) for (const [s, , after = 0] of HEARD[ch].omen) assert.ok(after < 0.5, `${ch} ${s}`);
});

test('what an arena does by itself is never as loud as a step', () => {
  const quietest = Math.min(...FIGHTERS.map((ch) => energy(HEARD[ch].step.map(([s, v]) => [s, v * 0.3]))));
  for (const [id, { far, beds }] of Object.entries(PLACES)) {
    assert.ok(far.length > 3 && beds.length > 1, id);
    for (const l of far) assert.ok(energy(l) < quietest * 1.5, `${id} ${l[0][0]} ${energy(l)} ${quietest}`);
  }
});

test('everything in an arena that breaks slowly is heard for what it is', () => {
  for (const { objects } of Object.values(STAGES))
    for (const { kind, hp } of objects as { kind: string; hp?: number }[]) if (hp) assert.ok(BULKS[kind] || ROCK.includes(kind) || kind in THINGS, kind);
});
