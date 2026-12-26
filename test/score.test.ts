import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Layer } from '../src/audio.ts';
import type { StuffId } from '../src/blow.ts';
import { FEASTS } from '../src/cinema.ts';
import { CUTS } from '../src/finishers/index.ts';
import type { Attacks } from '../src/finishers/kit.ts';
import { MODELS } from '../src/looks/models.ts';
import { BOSS, CHARS, ROSTER, type Beat } from '../src/moves.ts';
import { STAGES } from '../src/stages.ts';
import type { Act, Cue, Show } from '../src/ultimates/show.ts';

interface Heard { at: number; blow?: { stuff: StuffId; force: number; layers: Layer[] }; cry?: ['own' | 'foe', string | null]; dread?: boolean; bones?: number }
/** Something that can be called, read and written however deep, and does nothing. */
const dummy: any = new Proxy(() => {}, {
  get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : k === Symbol.iterator ? [][Symbol.iterator].bind([]) : dummy),
  set: () => true,
  apply: () => dummy,
});
/** Play a scene's cues, and write down what they do. */
function listen({ cues }: Act) {
  const out: Heard[] = [];
  for (const [at, go] of [...cues].sort((a, b) => a[0] - b[0]))
    go({
      fx: dummy, own: dummy, foe: dummy, gut: { x: 0, y: -200 }, dir: 1,
      snd: new Proxy({}, { get: (_, k) => () => void (['build', 'hush', 'drop'].includes(String(k)) && out.push({ at, dread: true })) }),
      blow: (stuff: StuffId, force: number, layers: Layer[]) => void out.push({ at, blow: { stuff, force, layers } }),
      cry: (who: 'own' | 'foe', c: string | null) => void out.push({ at, cry: [who, c] }),
      inside: (_: string, { breaks = 7 } = {}) => void out.push({ at, bones: at + breaks }),
      shake() {}, wave() {}, impact() {}, flash() {}, hang() {}, wound() {}, slow() {}, stare() {},
    } as unknown as Cue);
  return out;
}
const on = (beats: Beat[]) =>
  beats.flatMap((b) => {
    if (b.do === 'hit') return [b.at];
    if (b.do !== 'strain' && b.do !== 'cut') return [];
    return Array.from({ length: Math.floor((b.to - b.from) / b.every) + 1 }, (_, i) => b.from + i * b.every);
  });

/** Someone's poses. */
const MOVES = { attacks: MODELS.vesna.attacks as Attacks, poses: MODELS.vesna.poses! };

interface Scene { name: string; act: Act; hits: number[]; kill: number; style?: string }
const scenes: Scene[] = [];
for (const ch of [...ROSTER, BOSS]) {
  const { finisher, endings, ultra } = CHARS[ch],
    // any fighter's poses will do: only the sounds matter here
    { attacks, poses } = MOVES,
    cuts = CUTS[ch](attacks, poses),
    { show }: { show: (a: typeof attacks, p: typeof poses) => Show } = await import(`../src/ultimates/${ch.toLowerCase()}.ts`),
    { scene, fatal } = show(attacks, poses);
  scenes.push(
    { name: finisher.name, act: cuts.first.act, hits: on(finisher.beats), kill: finisher.kill.at, style: finisher.kill.style },
    ...(['second', 'secret'] as const).map((w) => ({
      name: endings[w].name, act: cuts[w].act, hits: [], kill: endings[w].kill.at, style: endings[w].kill.style,
    })),
    { name: ultra.name, act: scene, hits: ultra.hits.map((h) => h.at), kill: ultra.end.at },
    { name: `${ultra.name}, fatal`, act: fatal, hits: ultra.fatal.hits.map((h) => h.at), kill: ultra.fatal.kill.at, style: ultra.fatal.kill.style },
  );
}
for (const { backdrop, finisher: f } of Object.values(STAGES) as { backdrop: keyof typeof FEASTS; finisher?: typeof STAGES.abattoir.finisher }[])
  if (f && FEASTS[backdrop]) scenes.push({ name: f.name, act: FEASTS[backdrop].act, hits: on(f.beats), kill: f.kill.at, style: f.kill.style });

test('every blow in every finisher and ultimate has its own sound, on its own frame', () => {
  assert.ok(scenes.length > ROSTER.length * 5);
  for (const { name, act, hits, kill } of scenes) {
    const heard = listen(act);
    for (const at of [...hits, kill]) assert.ok(heard.some((h) => h.at === at && h.blow), `${name}: nothing on frame ${at}`);
    // never the same mix twice running
    const mixes = heard.flatMap(({ blow }) => (blow ? [JSON.stringify(blow.layers)] : []));
    mixes.forEach((m, i) => assert.notEqual(m, mixes[i + 1], name));
  }
});

test('the killing blow is the biggest, no two are alike, and dread builds up to each', () => {
  const kills = new Map<string, string>();
  for (const { name, act, kill } of scenes) {
    const heard = listen(act),
      { force, layers } = heard.find((h) => h.at === kill && h.blow)!.blow!,
      key = layers.map(([s]) => s).sort().join();
    assert.ok(force >= 0.9, `${name}: ${force}`);
    assert.ok(heard.every((h) => h.at === kill || !h.blow || h.blow.force <= force), name);
    assert.equal(kills.get(key), undefined, `${name} sounds like ${kills.get(key)}`);
    kills.set(key, name);
    const from = heard.filter((h) => h.dread && h.at < kill).at(-1);
    assert.ok(from && kill - from.at < 90, `${name} has no build-up`);
  }
});

test('the dead are quiet', () => {
  for (const { name, act, kill, style } of scenes) {
    // these leave a head that can still make a noise for a while, or somebody still in one piece
    if (!style || ['stays', 'gone', 'waist', 'cubes'].includes(style)) continue;
    for (const { at, cry } of listen(act)) assert.ok(at < kill || cry?.[0] !== 'foe' || !cry[1], `${name}, frame ${at}`);
  }
  // and nobody is left screaming
  for (const { name, act } of scenes.filter((s) => s.style)) {
    const last = listen(act).filter((h) => h.cry?.[0] === 'foe').at(-1);
    assert.ok(last, `${name}: not a sound out of them`);
  }
});

test('a cry gets time to be heard before the next one cuts it off', () => {
  for (const { name, act } of scenes)
    for (const who of ['own', 'foe']) {
      const all = listen(act).filter((h) => h.cry?.[0] === who);
      all.forEach(({ at, cry }, i) => {
        const next = all[i + 1];
        // a blow may silence anyone at any time, but nobody starts a new noise in the middle of a syllable
        // grunts are short
        if (cry![1] && next?.cry![1]) assert.ok(next.at - at >= (['effort', 'grunt'].includes(cry![1]!) ? 9 : 12), `${name}, ${who}, frames ${at} and ${next.at}`);
      });
    }
});

test('bones only break under a blow, with time to see it before the next look or the kill', () => {
  let looks = 0;
  for (const { name, act, kill, style } of scenes) {
    const heard = listen(act),
      frames = heard.flatMap((h) => (h.bones === undefined ? [] : [h.bones]));
    looks += frames.length;
    for (const at of frames) assert.ok(heard.some((h) => h.at === at && h.blow), `${name}: nothing hits them on frame ${at}`);
    [...frames, ...(style ? [kill] : [])].forEach((at, i, all) => i && assert.ok(at - all[i - 1] >= 14, `${name}, frame ${at}`));
  }
  assert.ok(looks > 12, `only ${looks}`);
});

/** The fighters whose scenes were made for their 3D models. */
const FILMED = ['dusty', 'ace', 'stache', 'snooze', 'nibbles', 'folly', 'vesna', 'swine'] as const;
test('a finisher made for 3D fighters is filmed from at least four places, and close enough to see a face', async () => {
  for (const ch of FILMED) {
    const { attacks, poses } = MOVES,
      cuts = CUTS[ch](attacks, poses);
    for (const [which, { act }] of Object.entries(cuts)) {
      const cut = act.shots.filter((s, i) => !i || s.cut),
        name = `${ch} ${which}`;
      assert.ok(cut.length >= 4, `${name} has ${cut.length} shots`);
      assert.ok(cut.some((s) => s.look === 'head'), `${name} never shows a face`);
      assert.ok(cut.some((s) => s.to), `${name} never moves the camera`);
      assert.deepEqual(act.shots.map((s) => s.at), act.shots.map((s) => s.at).sort((a, b) => a - b), `${name} shots are in order`);
    }
  }
});
test('whoever is about to die in a 3D scene sees it coming', async () => {
  for (const ch of FILMED) {
    const { attacks, poses } = MOVES,
      cuts = CUTS[ch](attacks, poses),
      { finisher, endings, ultra } = CHARS[ch],
      { show }: { show: (a: typeof attacks, p: typeof poses) => Show } = await import(`../src/ultimates/${ch}.ts`);
    for (const [act, kill] of [
      [cuts.first.act, finisher.kill.at],
      [cuts.second.act, endings.second.kill.at],
      [cuts.secret.act, endings.secret.kill.at],
      [show(attacks, poses).fatal, ultra.fatal.kill.at],
    ] as const) {
      let from = 0;
      const scared = (act.foeFaces ?? []).some(([until, face]) => {
        const seen = face === 'terror' && from < kill;
        from = until;
        return seen;
      });
      assert.ok(scared, `${ch}, kill at ${kill}`);
    }
  }
});

test('whoever wins has a face for every beat of a finisher, instead of one long shout', () => {
  for (const ch of ROSTER)
    for (const [which, { act }] of Object.entries(CUTS[ch](MOVES.attacks, MOVES.poses)))
      assert.ok(new Set(act.faces?.map(([, face]) => face)).size > 1, `${ch} ${which}`);
});
