import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CHARS, BOSS, ROSTER, type CharId } from '../src/moves.ts';
import { noInput, Sim, type Ev, type Input } from '../src/sim.ts';
import { STAGES, type StageDef } from '../src/stages.ts';
import { FEASTS, VOICES } from '../src/voices.ts';

/** The boss of the ladder has to work like everyone else. */
const ALL = [...ROSTER, BOSS];

const ENCORES = ['second', 'secret'] as const;
const INPUTS = { first: { press: 'hp' }, second: { press: 'lk' }, secret: { press: 'lk', d: true } } as const;
type Which = keyof typeof INPUTS;

/** `me` has won the match, and stands next to a dizzy opponent, who is at x. */
function won(id: CharId, me: 0 | 1, x: number, stage: StageDef = STAGES.lake) {
  const s = new Sim(id, id, 1, stage),
    w = s.f[me], v = s.f[me ? 0 : 1];
  const step = (i: Partial<Input> = {}) => {
    const all = [noInput(), noInput()] as [Input, Input];
    Object.assign(all[me], i);
    s.step(all);
  };
  while (s.phase === 'intro') step();
  w.wins = 1;
  v.hp = 1;
  w.x = me ? 100 : -100;
  v.x = 0;
  step({ press: 'lp' });
  for (let i = 0; i < 300 && s.phase !== 'dizzy'; i++) step();
  assert.equal(s.phase, 'dizzy');
  while (w.st !== 'idle') step();
  v.x = x;
  w.x = x + (me ? 150 : -150);
  if (Math.abs(w.x) > stage.half - 60) w.x = 2 * x - w.x;
  step();
  s.ev.length = 0;
  return { s, w, v, step };
}

test('three buttons start three different finishers', () => {
  for (const id of ALL) {
    const { finisher, endings } = CHARS[id],
      names = { first: finisher.name, second: endings.second.name, secret: endings.secret.name };
    for (const which of Object.keys(INPUTS) as Which[]) {
      const { s, step } = won(id, 0, 0);
      step(INPUTS[which]);
      // a kick waits a moment for the light that would make it the arena's
      for (let i = 0; i < 6 && s.phase === 'dizzy'; i++) step();
      assert.deepEqual([s.phase, s.finale.name], ['finisher', names[which]], `${id} ${which}`);
    }
  }
});

test('nobody turns round to look at a puppeteer behind them', () => {
  for (const me of [0, 1] as const) {
    const { s, w, v, step } = won('folly', me, 0),
      looked = v.face;
    step(INPUTS.second);
    for (let i = 0; i < 6 && s.phase === 'dizzy'; i++) step();
    let behind = 0;
    while (s.phase === 'finisher') {
      step();
      assert.equal(v.face, looked);
      if (Math.sign(w.x - v.x) !== looked) behind++;
    }
    assert.ok(behind > 200);
  }
});

test('the new finishers play to their end, for every winner, from either side and against either wall', () => {
  for (const id of ALL)
    for (const which of ENCORES)
      for (const stage of Object.values(STAGES))
        for (const me of [0, 1] as const)
          for (const x of [70 - stage.half, 0, stage.half - 70]) {
            const { s, w, v, step } = won(id, me, x, stage),
              { kill, stay } = CHARS[id].endings[which],
              seen: Ev[] = [];
            step(INPUTS[which]);
            // where light + kick means something, a kick waits a moment for the light
            for (let i = 0; i < 6 && s.phase === 'dizzy'; i++) step();
            for (let i = 0; i < 1200 && s.phase === 'finisher'; i++) {
              step();
              seen.push(...s.ev.splice(0));
              for (const f of [w, v]) assert.ok(Number.isFinite(f.y) && Math.abs(f.x) <= stage.half, `${id} ${which} stays inside`);
            }
            assert.deepEqual([s.phase, s.winner, s.ending], ['end', me, which]);
            assert.equal(seen.filter((e) => e.e === 'dice' || e.e === 'crush').length, 1, 'they die once');
            assert.equal(v.flat, kill.style === 'flat');
            assert.equal(v.hidden, !['flat', 'stays'].includes(kill.style));
            assert.equal(w.st, stay ? 'finish' : 'win');
            s.startRound();
            assert.equal(s.ending, null);
          }
});

test('no two finishers kill the same way', () => {
  const styles = ROSTER.map((id) => CHARS[id].finisher.kill.style),
    fed = (Object.values(STAGES) as StageDef[]).flatMap(({ finisher }) => finisher?.kill.style ?? []);
  // there are more of them than ways to come apart, so an arena may do it like one fighter, but not like another arena
  for (const list of [styles, fed]) assert.equal(new Set(list).size, list.length, list.join());
  const names = ROSTER.flatMap((id) => [CHARS[id].finisher.name, ...ENCORES.map((k) => CHARS[id].endings[k].name)]);
  assert.equal(new Set(names).size, names.length);
  // nor the same way as the fighter's own ultimate
  for (const id of ROSTER) assert.notEqual(CHARS[id].finisher.kill.style, CHARS[id].ultra.fatal.kill.style, id);
});

test('their data comes in order', () => {
  for (const id of ALL)
    for (const which of ENCORES) {
      const { own, foe, hits, kill, end } = CHARS[id].endings[which];
      for (const path of [own, foe])
        path.forEach((p, i) => assert.ok(i ? p.at > path[i - 1].at : p.at === 0, `${id} ${which}: ${p.at}`));
      for (const h of hits) assert.ok(h.at <= kill.at, `${id} ${which}: nobody hits what is already dead`);
      assert.ok(end > kill.at && end >= 240 && end <= 420, `${id} ${which} lasts ${end}`);
    }
});

test('the announcer knows every new finisher, and every arena’s', () => {
  for (const { backdrop, finisher } of Object.values(STAGES) as StageDef[])
    assert.equal(FEASTS[backdrop].text.replace('!', '').toUpperCase(), finisher?.name);
  for (const id of ALL)
    for (const which of ENCORES)
      assert.equal(VOICES[id].endings[which].text.replace(/[!.]/g, '').toUpperCase(), CHARS[id].endings[which].name);
});

test('a missed input is still a knockout, and too far away does nothing', () => {
  const near = won('vesna', 0, 0);
  near.step({ press: 'lp' });
  for (let i = 0; i < 60 && near.s.phase === 'dizzy'; i++) near.step();
  assert.equal(near.s.phase, 'ko');
  for (let i = 0; i < 600 && near.s.phase === 'ko'; i++) near.step();
  assert.deepEqual([near.s.phase as string, near.s.winner, near.s.ending], ['end', 0, null]);
  const late = won('gozan', 0, 0);
  for (let i = 0; i < 600 && late.s.phase === 'dizzy'; i++) late.step();
  assert.equal(late.s.phase, 'ko');
  const far = won('vesna', 0, 300);
  far.w.x = -400;
  far.step({ press: 'lk' });
  assert.equal(far.s.phase, 'dizzy');
});
