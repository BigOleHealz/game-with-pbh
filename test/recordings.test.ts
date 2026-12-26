import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { BOSS, ROSTER } from '../src/moves.ts';
import { CRY_RECORDINGS, RECORDINGS, shareOf } from '../src/recordings.ts';
import { gape, SLICE } from '../src/voice.ts';
import { PAIN, VOICES } from '../src/voices.ts';

const folder = fileURLToPath(new URL('../src/recorded/', import.meta.url));
const sets = { foley: RECORDINGS, ...CRY_RECORDINGS };
const each = Object.entries(sets).flatMap(([of, sounds]) =>
  Object.entries(sounds).map(([s, files]) => ({ name: `${of} ${s}`, files: files!.map((f) => fileURLToPath(f)) })));
/** Seconds and channels, from the first block of a FLAC file. */
function flac(f: string) {
  const b = readFileSync(f);
  assert.equal(b.toString('latin1', 0, 4), 'fLaC', f);
  const rate = b.readUIntBE(18, 3) >> 4, channels = ((b[20] >> 1) & 7) + 1;
  return { seconds: ((b[21] & 15) * 2 ** 32 + b.readUInt32BE(22)) / rate, channels, size: b.length };
}

test('every recording is there, in more than one take, and none lies around unused', () => {
  for (const { name, files } of each) assert.ok(files.length > 1, name);
  const used = each.flatMap((e) => e.files).sort(), there = readdirSync(folder).filter((f) => f.endsWith('.flac'));
  assert.deepEqual(used, there.map((f) => folder + f).sort());
});

test('recordings stay under 12 MB, and none goes on for too long', () => {
  let size = 0;
  for (const { name, files } of each)
    for (const f of files) {
      const d = flac(f);
      size += d.size;
      assert.equal(d.channels, 1, f);
      assert.ok(d.seconds > 0.15 && d.seconds < 2.05, `${f}: ${d.seconds}`);
      if (/ (effort|grunt)$/.test(name)) assert.ok(d.seconds < 0.45, `${f}: ${d.seconds}`);
    }
  assert.ok(size < 12e6, `${size}`);
});

test('every clip that went into them is listed with its source, and is in the public domain', () => {
  const rows = readFileSync(folder + 'SOURCES.md', 'utf8').split('\n').filter((l) => l.startsWith('| ['));
  assert.ok(rows.length > 50);
  for (const r of rows) assert.match(r, /^\| \[.+\]\(https:\/\/freesound\.org\/s\/\d+\/\) +\| .+ \| CC0 1\.0 +\|$/);
  // the list is written by the script that makes the cuts, so every clip in there is on it
  const cuts = readFileSync(new URL('../scripts/cut-recordings.mjs', import.meta.url), 'utf8');
  for (const [, id] of cuts.matchAll(/\[(\d{5,6}), /g)) assert.ok(rows.some((r) => r.includes(`/s/${id}/`)), id);
});

test('a fighter who is hit always has a recorded cry, and opens their mouth for it', () => {
  for (const c of PAIN) assert.ok(CRY_RECORDINGS.man[c], c);
  const rate = 48000, d = new Float32Array(rate).map((_, i) => (i < rate / 2 ? Math.sin(i / 20) : 0)), m = gape(d, rate);
  assert.ok(Math.abs(m.length * SLICE - 1) < 0.02);
  assert.ok(m[Math.floor(m.length / 4)][0] > 0.9 && m.at(-1)![0] < 0.01);
});

test('no two fighters scream, yell, shriek or die with the same recordings', () => {
  for (const c of ['yell', 'scream', 'shriek', 'death'] as const) {
    const whose = new Map<string, string>();
    for (const ch of [...ROSTER, BOSS]) {
      const { cast = 'man', share = 0 } = VOICES[ch], all = CRY_RECORDINGS[cast][c]!, takes = cast === 'man' ? shareOf(all, share) : all;
      assert.ok(takes.length > 1, `${ch} ${c}`);
      for (const t of takes) {
        assert.equal(whose.get(t), undefined, `${ch} and ${whose.get(t)} share a ${c}`);
        whose.set(t, ch);
      }
    }
  }
});
