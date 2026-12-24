import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CHARS, type CharId } from '../src/moves.ts';
import { Deck } from '../src/speaker.ts';
import { lips, SLICE, speak, VOICE_RATE, type Line, type Throat } from '../src/voice.ts';
import { ANNOUNCER, CALLS, CRIES, FEASTS, PAIN, THROES, VOICES, wins } from '../src/voices.ts';

const IDS = Object.keys(VOICES) as CharId[];
const secs = (d: Float32Array) => d.length / VOICE_RATE;
const rms = (d: Float32Array) => Math.sqrt(d.reduce((a, x) => a + x * x, 0) / d.length);
const all: [string, Throat, Line][] = [
  ...Object.entries(CALLS).flatMap(([k, ls]) => ls.map((l): [string, Throat, Line] => [`${k}: ${l.text}`, ANNOUNCER, l])),
  ...Object.values(FEASTS).map((l): [string, Throat, Line] => [l.text, ANNOUNCER, l]),
  ...IDS.flatMap((id) => {
    const { throat, finisher, endings, lines } = VOICES[id];
    return [
      ...[wins(id), finisher, ...Object.values(endings)].map((l): [string, Throat, Line] => [l.text, ANNOUNCER, l]),
      ...lines.map((l): [string, Throat, Line] => [`${id}: ${l.text}`, throat, l]),
      ...PAIN.flatMap((c) => CRIES[c].map((l, i): [string, Throat, Line] => [`${id} ${c} ${i}`, throat, l])),
      ...Object.entries(THROES).flatMap(([c, ls]) => ls.map((l, i): [string, Throat, Line] => [`${id} ${c} ${i}`, throat, l])),
    ];
  }),
];

test('everything anyone says is clean: no gaps, no clipping, no clicks, and not too quiet', () => {
  for (const [name, who, l] of all) {
    const d = speak(who, l);
    let top = 0;
    for (const x of d) {
      assert.ok(Number.isFinite(x), name);
      top = Math.max(top, Math.abs(x));
    }
    assert.ok(top > 0.8 && top <= 0.901, `${name} peaks at ${top}`);
    assert.ok(Math.abs(d[0]) < 0.01 && Math.abs(d.at(-1)!) < 0.001, name);
    assert.ok(rms(d) > 0.08, `${name} is only ${rms(d)}`);
    assert.ok(secs(d) > 0.2 && secs(d) < 2.6, `${name} lasts ${secs(d)}`);
  }
});

test('a round is announced before the call to fight cuts in, 95 ticks later', () => {
  for (const k of ['round1', 'round2', 'final', 'sudden'] as const)
    for (const l of CALLS[k]) assert.ok(secs(speak(ANNOUNCER, l)) < 95 / 60 + 0.03, l.text);
});

test('every call has a second version, and every fighter has a line, every kind of cry and their finisher called', () => {
  for (const [k, ls] of Object.entries(CALLS)) assert.ok(new Set(ls.map((l) => l.say)).size > 1, k);
  for (const c of PAIN) assert.ok(CRIES[c].length > 2, c);
  for (const id of IDS) {
    assert.ok(VOICES[id].lines.length > 0, id);
    assert.equal(VOICES[id].finisher.text.replace('!', '').toUpperCase(), CHARS[id].finisher.name);
  }
  const said = IDS.flatMap((id) => VOICES[id].lines.map((l) => l.text));
  assert.equal(new Set(said).size, said.length);
});

test('worse pain is a longer cry', () => {
  for (const id of IDS) {
    const len = PAIN.slice(1).map((c) => Math.min(...CRIES[c].map((l) => secs(speak(VOICES[id].throat, l)))));
    len.slice(1).forEach((x, i) => assert.ok(x > len[i], `${id} ${PAIN[i + 2]}`));
  }
});

test('lines rotate: all of them come up before any returns, and never the same one twice in a row', () => {
  for (const size of [2, 3, 4]) {
    const deck = new Deck(size);
    let last = -1;
    for (let round = 0; round < 200; round++) {
      const got = Array.from({ length: size }, () => deck.next());
      assert.equal(new Set(got).size, size);
      assert.notEqual(got[0], last);
      last = got.at(-1)!;
    }
  }
  const one = new Deck(1);
  assert.deepEqual([one.next(), one.next()], [0, 0]);
});

test('a misspelled line is an error, not a silence', () => {
  assert.throws(() => speak(ANNOUNCER, { text: '', say: 'b l xx d' }), /no such sound: xx/);
});

test('a mouth moves for as long as the sound lasts, and opens unless it is a hum', () => {
  for (const [name, who, l] of all) {
    const m = lips(who, l);
    assert.ok(Math.abs(m.length * SLICE - secs(speak(who, l))) < 0.15, `${name}: ${m.length * SLICE}`);
    // a hum comes through the nose
    const hum = l.say.split(' ').every((p) => /^(m|n|ng)\d?$/.test(p)),
      most = Math.max(...m.map(([open]) => open));
    assert.ok(hum ? most < 0.1 : most > 0.1, `${name} opens by ${most}`);
    for (const [open, wide] of m) assert.ok(open >= 0 && open <= 1.1 && Math.abs(wide) <= 1, name);
  }
});
