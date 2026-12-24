import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { test } from 'node:test';
import { AI } from '../src/ai.ts';
import type { CharId } from '../src/moves.ts';
import { Sim } from '../src/sim.ts';

// Whole CPU fights, recorded frame by frame. If one of these changes, a fighter in it plays differently.
// When that is on purpose (new balance numbers, a new rule), run `npm run test:record` and commit the file.
const FILE = new URL('./replays.json', import.meta.url);
const PAIRS: [CharId, CharId][] = [
  ['vesna', 'gozan'], ['gozan', 'vesna'], ['vesna', 'vesna'], ['gozan', 'gozan'],
  ['dusty', 'ace'], ['ace', 'stache'], ['stache', 'snooze'], ['snooze', 'dusty']];
const SEEDS = 5;

function replay(a: CharId, b: CharId, seed: number) {
  const s = new Sim(a, b, seed), ais = [new AI(0), new AI(1)] as const, hash = createHash('sha256');
  const seen: Record<string, number> = {};
  let frames = 0;
  while (!(s.phase === 'end' && s.pt > 30) && frames++ < 90000) {
    s.step([ais[0].think(s), ais[1].think(s)]);
    for (const f of s.f) hash.update(`${f.x} ${f.y} ${f.vx} ${f.vy} ${f.hp} ${f.meter} ${f.st} ${f.t} ${f.mv} ${f.stun} ${f.combo} ${f.lift} ${f.rot}\n`);
    for (const p of s.proj) hash.update(`${p.owner} ${p.x} ${p.y} ${p.vx}\n`);
    for (const e of s.ev.splice(0)) {
      const k = e.e === 'dice' ? `dice ${e.style}` : e.e;
      seen[k] = (seen[k] ?? 0) + 1;
    }
  }
  return { frames, winner: s.f[s.winner].ch, hp: s.f.map((f) => +f.hp.toFixed(2)), seen, hash: hash.digest('hex').slice(0, 16) };
}

const now = Object.fromEntries(PAIRS.flatMap(([a, b]) => Array.from({ length: SEEDS }, (_, i) => [`${a} v ${b} #${i + 1}`, replay(a, b, i + 1)])));
if (process.env.RECORD) writeFileSync(FILE, `{\n${Object.entries(now).map(([k, v]) => `  ${JSON.stringify(k)}: ${JSON.stringify(v)}`).join(',\n')}\n}\n`);
const recorded = JSON.parse(readFileSync(FILE, 'utf8')) as typeof now;

for (const [a, b] of PAIRS)
  test(`${a} v ${b} plays out exactly as recorded`, () => {
    for (const k of Object.keys(now).filter((n) => n.startsWith(`${a} v ${b} #`))) assert.deepEqual(now[k], recorded[k], k);
  });

test('the recorded fights include every ultimate, projectile and finisher', () => {
  const all = Object.values(recorded);
  for (const e of ['shoot', 'superEnd', 'blink', 'cut', 'strain', 'dice petals', 'dice tear', 'dice cubes', 'crush']) assert.ok(all.some((r) => r.seen[e]), e);
});
