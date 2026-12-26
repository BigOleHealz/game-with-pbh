import assert from 'node:assert/strict';
import { test } from 'node:test';
import { compile, LAYERS, loud, pitch, tension, TRACKS, type TrackId } from '../src/music.ts';
import { STAGES } from '../src/stages.ts';

const calm = { phase: 'fight' as const, clock: 3600, sudden: false, f: [{ hp: 100, wins: 0 }, { hp: 100, wins: 0 }] };
const hurt = (hp: number, wins = 0) => ({ ...calm, f: [{ hp: 100, wins }, { hp, wins }] });

test('every arena has a track of its own, and none of them is the menu one', () => {
  const ids = Object.values(STAGES).map((s) => s.music as TrackId);
  assert.equal(new Set(ids).size, ids.length);
  assert.ok(!ids.includes('menu'));
  const tunes = Object.values(TRACKS).map((t) => JSON.stringify(compile(t).map((s) => s.map((h) => ('on' in h && h.on !== 'choir' ? h.pitches : 0)))));
  assert.equal(new Set(tunes).size, tunes.length);
});

test('tracks fill their loop: every beat has something on it, whatever the layer', () => {
  for (const [id, t] of Object.entries(TRACKS)) {
    const steps = compile(t);
    assert.equal(steps.length, t.bar * t.bars);
    // held notes carry over the steps between them
    let until = 0;
    steps.forEach((hits, i) => {
      for (const h of hits) if (h.layer === 'base') until = Math.max(until, i + ('len' in h ? h.len : 1));
      assert.ok(until > i, `${id} falls silent at step ${i}`);
    });
    for (const h of steps.flat()) if ('on' in h) assert.ok(h.pitches.every((f) => f > 30 && f < 2100), id);
  }
  for (const id of ['lake', 'abattoir', 'carnival', 'theatre'] as const)
    for (const l of LAYERS) assert.ok(compile(TRACKS[id]).flat().some((h) => h.layer === l), `${id} ${l}`);
});

test('a wrong note or a line of the wrong length is an error', () => {
  const track = (notes: string) => ({ bpm: 120, bar: 4, bars: 2, parts: [{ layer: 'base' as const, vol: 1, on: 'bass' as const, notes }] });
  assert.equal(pitch('A4'), 440);
  assert.throws(() => compile(track('H4 - - -')), /no such note/);
  assert.throws(() => compile(track('A4 - - - -')), /don't fit/);
  assert.equal(compile(track('A4 - - .')).flat().length, 2);
});

test('the music gets tenser with lower health, blood, the last seconds and the final round, and peaks at the finish', () => {
  const t = [100, 75, 50, 25].map((hp) => tension(hurt(hp)));
  t.slice(1).forEach((x, i) => assert.ok(x > t[i]));
  assert.ok(tension(calm, 1) > tension(calm));
  assert.ok(tension({ ...calm, clock: 500 }) > tension(calm));
  assert.ok(tension(hurt(100, 1)) > tension(calm));
  assert.ok(tension({ ...calm, sudden: true }) > tension(calm));
  for (const phase of ['dizzy', 'finisher'] as const) assert.equal(tension({ ...calm, phase }), 1);
  assert.equal(tension(calm, 0, true), 1);
  for (const phase of ['intro', 'ko', 'end'] as const) assert.ok(tension({ ...calm, phase }) < tension(calm));
});

test('layers join one by one, and you can hear the difference between a calm fight, a final round and a finish', () => {
  const on = (x: number) => LAYERS.filter((l) => loud(l, x) > 0.5);
  assert.deepEqual(on(tension({ ...calm, phase: 'intro' })), ['base']);
  assert.deepEqual(on(tension(calm)), ['base', 'beat']);
  assert.deepEqual(on(tension(hurt(100, 1))), ['base', 'beat', 'lead']);
  assert.deepEqual(on(tension(hurt(20, 1))), LAYERS);
  assert.deepEqual(on(1), LAYERS);
});
