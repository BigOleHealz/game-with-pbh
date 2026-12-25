// The arcade ladder: who stands on each rung, and how hard they fight. No drawing here, and nothing about any
// one fighter, so it works for any roster.
import { CPU, type Level } from './ai.ts';
import { BOSS, type CharId } from './moves.ts';
import { DIFFICULTIES, type Difficulty } from './settings.ts';
import type { StageId } from './stages.ts';

/** Fights before the boss. */
export const RUNGS = 3;

/** A climb under way. */
export interface Run {
  you: CharId;
  /** From the bottom up, with the boss last. */
  foes: CharId[];
  level: Difficulty;
  /** Which of `foes` is next, or being fought. */
  at: number;
  /** Fights lost on this rung, and in all. */
  falls: number;
  deaths: number;
  /** Ticks spent fighting. */
  ticks: number;
}

/** How hard each rung is, from 0 (easy) to 3 (nightmare). Anything in between is a mix of the two next to it,
 *  and -1 is somebody who can hardly stand. */
export const GRADES: Record<Difficulty, number[]> = {
  easy: [-0.5, -0.1, 0.3, 0.5],
  normal: [0.2, 0.6, 1, 1.2],
  hard: [1, 1.5, 2, 2.1],
  nightmare: [2, 2.3, 2.7, 3],
};
/** Each loss to the same fighter makes them this much easier, down to a limit. It keeps a run short. */
const MERCY = 0.4,
  MOST = 2;
/** What comes before easy. */
const FEEBLE: Level = {
  skill: 0.04,
  see: 40,
  wait: [36, 30],
  idle: 0.5,
  guard: 0,
  punish: 0,
  amp: 0,
  trick: 0,
};

/** Everyone else in a random order. A small roster fills up with your own double, and then starts over. */
export function climb(
  you: CharId,
  roster: readonly CharId[],
  level: Difficulty,
  rnd: () => number = Math.random,
): Run {
  const others = roster.filter((c) => c !== you);
  for (let i = others.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [others[i], others[j]] = [others[j], others[i]];
  }
  const pool = others.length < RUNGS ? [...others, you] : others,
    foes = Array.from({ length: RUNGS }, (_, i) => pool[i % pool.length]);
  return { you, foes: [...foes, BOSS], level, at: 0, falls: 0, deaths: 0, ticks: 0 };
}

export const foe = (r: Run) => r.foes[r.at];
export const atTop = (r: Run) => r.at === r.foes.length - 1;
const WAY: StageId[] = ['lake', 'abattoir', 'carnival'];
/** Hog Heaven belongs to the boss. The way there passes through everywhere. */
export const arenaOf = (r: Run): StageId => (atTop(r) ? 'abattoir' : WAY[r.at % WAY.length]);

/** A CPU part of the way between two difficulties. */
export function between(grade: number): Level {
  const g = Math.min(DIFFICULTIES.length - 1, Math.max(-1, grade)),
    at = (n: number) => (n < 0 ? FEEBLE : CPU[DIFFICULTIES[n]]),
    a = at(Math.floor(g)),
    b = at(Math.ceil(g)),
    k = g - Math.floor(g),
    mix = (x: number, y: number) => x + (y - x) * k,
    whole = (x: number, y: number) => Math.round(mix(x, y));
  return {
    skill: mix(a.skill, b.skill),
    see: whole(a.see, b.see),
    wait: [whole(a.wait[0], b.wait[0]), whole(a.wait[1], b.wait[1])],
    idle: mix(a.idle, b.idle),
    guard: mix(a.guard, b.guard),
    punish: mix(a.punish, b.punish),
    amp: mix(a.amp, b.amp),
    trick: mix(a.trick, b.trick),
    // countering is all or nothing, so only a whole nightmare does it
    ...(a.counter && { counter: true }),
  };
}
export function grade(r: Run) {
  return GRADES[r.level][r.at] - Math.min(MOST, r.falls * MERCY);
}
/** How the opponent on this rung plays. */
export const levelOf = (r: Run) => between(grade(r));

export function won(r: Run) {
  r.at++;
  r.falls = 0;
}
export function lost(r: Run) {
  r.falls++;
  r.deaths++;
}
/** Minutes and seconds. */
export function clock(ticks: number) {
  const s = Math.floor(ticks / 60);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
