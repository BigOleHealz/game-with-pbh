/**
 * Balance check: plays every pairing on every stage many times, CPU against CPU, and reports who wins.
 *
 *   npm run balance                      (4000 matches a pairing)
 *   npm run balance -- --matches 500     quicker, noisier
 *   npm run balance -- --seed 7 --skill 0.42
 *   npm run balance -- --stage lake      only that arena
 *   npm run balance -- --fighter nova    only the pairings with that fighter, after changing nobody else
 *
 * Exits with code 1 if a pairing is outside the limits below. The same seed gives the same result.
 */
import { availableParallelism } from 'node:os';
import { parseArgs } from 'node:util';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import { AI } from '../src/ai.ts';
import { CHARS, ROSTER, type CharId } from '../src/moves.ts';
import { Sim } from '../src/sim.ts';
import { STAGES, type StageId } from '../src/stages.ts';

/** A mirror match measures the two sides: player 1 should win this share of them. */
const MIRROR_LIMITS = [47, 53];
/** Between different fighters, neither should win less than this share. */
const WORST_MATCHUP = 45;
/** A match that runs this long (20 minutes of play) is counted as stuck. */
const MAX_FRAMES = 20 * 60 * 60;

interface Job {
  a: CharId;
  b: CharId;
  seeds: number[];
  skill: number;
  stage: StageId;
}
interface Tally {
  matches: number;
  wins: [number, number];
  stuck: number;
  rounds: number;
  frames: number;
  timeouts: number;
  ults: number;
  /** Moves started, for player 1 and player 2. */
  moves: [Record<string, number>, Record<string, number>];
}

const empty = (): Tally => ({
  matches: 0,
  wins: [0, 0],
  stuck: 0,
  rounds: 0,
  frames: 0,
  timeouts: 0,
  ults: 0,
  moves: [{}, {}],
});

function play({ a, b, seeds, skill, stage }: Job): Tally {
  const out = empty();
  for (const seed of seeds) {
    const s = new Sim(a, b, seed, STAGES[stage]);
    const ais = [new AI(0, skill), new AI(1, skill)];
    let fought = 0;
    let n = 0;
    out.matches++;
    // the match is decided at the second round win, so the finisher is skipped
    while (s.f[0].wins < 2 && s.f[1].wins < 2 && n++ < MAX_FRAMES) {
      const frozen = s.hitstop > 0 || s.freeze > 0;
      const before = s.phase,
        lastTick = s.clock <= 1;
      s.step([ais[0].think(s), ais[1].think(s)]);
      if (before === 'fight') {
        fought++;
        // a round ends on a knockout, on time, or as a draw that restarts it
        if (s.phase !== 'fight') {
          out.rounds++;
          out.frames += fought;
          if (lastTick) out.timeouts++;
          fought = 0;
        }
      }
      for (const e of s.ev) if (e.e === 'superStart') out.ults++;
      s.ev.length = 0;
      if (!frozen)
        for (const f of s.f)
          if (f.st === 'attack' && f.t === 0 && f.mv)
            out.moves[f.id][f.mv] = (out.moves[f.id][f.mv] ?? 0) + 1;
    }
    if (s.f[0].wins >= 2) out.wins[0]++;
    else if (s.f[1].wins >= 2) out.wins[1]++;
    else out.stuck++;
  }
  return out;
}

function add(into: Tally, t: Tally) {
  for (const k of ['matches', 'stuck', 'rounds', 'frames', 'timeouts', 'ults'] as const) into[k] += t[k];
  for (const i of [0, 1] as const) {
    into.wins[i] += t.wins[i];
    for (const [m, c] of Object.entries(t.moves[i])) into.moves[i][m] = (into.moves[i][m] ?? 0) + c;
  }
}

/** Splits the seeds across the workers. Addition does not care which one finishes first. */
async function run(job: Job, threads: number): Promise<Tally> {
  const parts = Array.from({ length: Math.min(threads, job.seeds.length) }, (_, w) => ({
    ...job,
    seeds: job.seeds.filter((_, i) => i % threads === w),
  }));
  const total = empty();
  await Promise.all(
    parts.map(
      (part) =>
        new Promise<void>((done, fail) => {
          const w = new Worker(new URL(import.meta.url), { workerData: part });
          w.once('message', (t: Tally) => {
            add(total, t);
            done();
          });
          w.once('error', fail);
          w.once('exit', (code) => code && fail(new Error(`worker stopped with code ${code}`)));
        }),
    ),
  );
  return total;
}

const pct = (n: number, of: number) => (of ? (100 * n) / of : 0);
const topMoves = (moves: Record<string, number>) => {
  const all = Object.values(moves).reduce((x, y) => x + y, 0);
  return Object.entries(moves)
    .sort((x, y) => y[1] - x[1])
    .slice(0, 5)
    .map(([m, c]) => `${m} ${pct(c, all).toFixed(0)}%`)
    .join(', ');
};

async function main() {
  const { values } = parseArgs({
    options: {
      matches: { type: 'string', default: '4000' },
      seed: { type: 'string', default: '1' },
      skill: { type: 'string', default: '0.55' },
      stage: { type: 'string' },
      fighter: { type: 'string' },
    },
  });
  const matches = Number(values.matches),
    first = Number(values.seed),
    skill = Number(values.skill);
  if (!(Number.isInteger(matches) && matches > 1 && Number.isInteger(first) && skill >= 0 && skill <= 1))
    throw new Error('--matches wants a whole number over 1, --seed a whole number, --skill 0 to 1');
  const threads = availableParallelism();
  const ids = ROSTER;
  const started = performance.now();
  const failures: string[] = [];
  console.log(`${matches} matches a pairing, CPU skill ${skill}, seed ${first}`);
  console.log(`Win rates are good to about ±${(98 / Math.sqrt(matches)).toFixed(1)} points.`);

  // every stage counts: a hazard can favor one side or one fighter
  const stages = (Object.keys(STAGES) as StageId[]).filter((s) => !values.stage || s === values.stage);
  if (!stages.length) throw new Error(`--stage wants one of ${Object.keys(STAGES).join(', ')}`);
  const pairs = ids
    .flatMap((a, i) => ids.slice(i).map((b) => [a, b] as const))
    .filter((p) => !values.fighter || p.some((id) => id === values.fighter));
  if (!pairs.length) throw new Error(`--fighter wants one of ${ids.join(', ')}`);
  for (const stage of stages)
    for (const [a, b] of pairs) {
      const mirror = a === b;
      const seeds = Array.from({ length: matches }, (_, k) => first + k);
      // different fighters swap sides halfway, so a side advantage does not pass for a fighter one
      const half = mirror ? matches : Math.ceil(matches / 2);
      const straight = await run({ a, b, seeds: seeds.slice(0, half), skill, stage }, threads);
      const swapped = mirror
        ? empty()
        : await run({ a: b, b: a, seeds: seeds.slice(half), skill, stage }, threads);

      const all = empty();
      add(all, straight);
      add(all, swapped);
      const decided = all.matches - all.stuck;
      const aWins = straight.wins[0] + swapped.wins[1];
      const rate = pct(aWins, decided);
      const where = stages.length > 1 ? ` on ${STAGES[stage].name}` : '';
      const name = `${CHARS[a].name} vs ${CHARS[b].name}${where}`;

      let verdict: string;
      if (mirror) {
        const ok = rate >= MIRROR_LIMITS[0] && rate <= MIRROR_LIMITS[1];
        verdict = `player 1 wins ${rate.toFixed(1)}% (allowed ${MIRROR_LIMITS.join(' to ')}%)`;
        if (!ok) failures.push(`${name}: ${verdict}`);
      } else {
        const ok = Math.min(rate, 100 - rate) >= WORST_MATCHUP;
        const p1 = pct(straight.wins[0] + swapped.wins[0], decided);
        verdict =
          `${rate.toFixed(1)} / ${(100 - rate).toFixed(1)} (worst allowed ${WORST_MATCHUP}/${100 - WORST_MATCHUP}), ` +
          `player 1 side wins ${p1.toFixed(1)}%`;
        if (!ok) failures.push(`${name}: ${verdict}`);
      }
      if (all.stuck) failures.push(`${name}: ${all.stuck} matches never finished`);

      console.log(`\n${name}`);
      console.log(`  wins            ${verdict}`);
      console.log(
        `  round length    ${(all.frames / all.rounds / 60).toFixed(1)} s average, ` +
          `${pct(all.timeouts, all.rounds).toFixed(1)}% run out of time`,
      );
      console.log(`  ultimates       ${(all.ults / all.rounds).toFixed(2)} a round`);
      // the swapped half has fighter A as player 2
      const used = (w: 0 | 1) => {
        const sum: Record<string, number> = {};
        for (const part of [straight.moves[w], swapped.moves[w ? 0 : 1]])
          for (const [m, c] of Object.entries(part)) sum[m] = (sum[m] ?? 0) + c;
        return sum;
      };
      if (mirror) console.log(`  most used       ${topMoves(sum2(all.moves))}`);
      else {
        console.log(`  most used       ${CHARS[a].name}: ${topMoves(used(0))}`);
        console.log(`                  ${CHARS[b].name}: ${topMoves(used(1))}`);
      }
    }

  console.log(`\nTook ${((performance.now() - started) / 1000).toFixed(1)} s on ${threads} threads.`);
  if (failures.length) {
    console.log(`\nOUT OF BALANCE\n${failures.map((f) => `  ${f}`).join('\n')}`);
    process.exitCode = 1;
  } else console.log('Every pairing is within the limits.');
}

/** Both players' move counts together, for mirror matches. */
function sum2([x, y]: Tally['moves']) {
  const sum = { ...x };
  for (const [m, c] of Object.entries(y)) sum[m] = (sum[m] ?? 0) + c;
  return sum;
}

if (isMainThread) await main();
else parentPort!.postMessage(play(workerData as Job));
