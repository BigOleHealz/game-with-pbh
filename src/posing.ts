// Fighters on show outside a fight: where they stand on a menu, what they do there, and where the camera is.
import type { Aim } from './camera.ts';
import type { Game } from './main.ts';
import { P_COL } from './hud.ts';
import { CHARS, ROSTER, type CharId } from './moves.ts';

/** What someone on show does: wait, fidget once and then wait, or gloat for as long as they are up. */
export interface Show {
  act: 'wait' | 'taunt' | 'gloat';
  t: number;
}
interface Spot {
  ch: CharId;
  /** Second colours. */
  alt: boolean;
  x: number;
  face: 1 | -1;
  /** Radians they are turned towards the lens, on top of how they stand in a fight. */
  turn: number;
  act: Show['act'];
}

/** Whether player i has a cursor yet. */
export function active(game: Game, i: 0 | 1) {
  return game.mode === '2p' ? !!game.seats.duo[i] : !i || game.locked[0];
}

/** Ticks for which each fighter shows while nobody knows who it will be. */
const FLICK = 14;
const anyone = (game: Game, i: number) => ROSTER[(Math.floor(game.t / FLICK) + i * 3) % ROSTER.length];

/** Half the distance between the two on fighter select. The list of everyone goes in the middle. */
const APART = 268;
/** Who stands on side i of fighter select, if anyone. */
function chosen(game: Game, i: 0 | 1): Spot | null {
  const p = game.pick[i],
    // on the ladder, it is everyone else
    foes = game.climbing && i === 1;
  if (!foes && !active(game, i)) return null;
  return {
    ch: foes || p === 'random' ? anyone(game, i) : p,
    alt: i === 1 && p !== 'random' && p === game.pick[0],
    x: i ? APART : -APART,
    face: i ? -1 : 1,
    turn: i ? 0.12 : -0.12,
    act: foes || p === 'random' ? 'wait' : game.locked[i] ? 'gloat' : 'taunt',
  };
}

/** Before the first round: a shot of each fighter, and then both, from where the fight starts. */
export const SHOTS = [0, 88, 176],
  MET = 232;
/** Which of those shots is on: a fighter's own, or 2 for both. */
export const shotAt = (n: number) => (n < SHOTS[1] ? 0 : n < SHOTS[2] ? 1 : 2);
function meeting(game: Game, i: 0 | 1): Spot | null {
  const { n, cast } = game.bill!,
    shot = shotAt(n);
  if (shot < 2 && shot !== i) return null;
  return {
    ch: cast[i],
    alt: i === 1 && cast[0] === cast[1],
    x: i ? 210 : -210,
    face: i ? -1 : 1,
    turn: 0,
    act: shot < 2 ? 'taunt' : 'wait',
  };
}

/** Whether the screen that is up shows fighters off, instead of a fight. */
export const posing = (game: Game) => game.screen === 'select' || game.screen === 'versus';

/** One tick of standing there. The rules of the fight don't move. */
export function pose(game: Game) {
  for (const i of [0, 1] as const) {
    const s = game.screen === 'versus' ? meeting(game, i) : chosen(game, i),
      f = game.sim.f[i];
    f.hidden = !s;
    if (!s) continue;
    if (f.ch !== s.ch || game.views[i].alt !== s.alt) game.swap(i, s.ch, s.alt);
    const v = game.views[i];
    Object.assign(f, { x: s.x, y: 0, face: s.face });
    f.t++;
    v.warp.turn = s.turn;
    v.rim = P_COL[i];
    if (v.show?.act !== s.act) v.show = { act: s.act, t: 0 };
    else v.show.t++;
  }
}

/** Where the camera is while they do. */
export function stands(game: Game): Aim {
  if (game.screen === 'versus') return meets(game);
  return {
    x: Math.sin(game.t * 0.007) * 6,
    zoom: 1.54,
    h: 180,
    orbit: 0,
    rise: -30,
    roll: 0,
    cut: false,
    ease: 0.16,
  };
}
function meets(game: Game): Aim {
  const { n, cast } = game.bill!,
    shot = shotAt(n),
    t = n - SHOTS[shot],
    k = 1 - (1 - Math.min(1, t / 80)) ** 3,
    base = { cut: t <= 1, ease: 1, roll: 0 };
  // the last one ends where the camera of the fight takes over
  if (shot === 2)
    return {
      ...base,
      x: 0,
      zoom: 1.42 - 0.41 * k,
      h: 150 + 80 * k,
      orbit: 0.34 * (1 - k),
      rise: -70 * (1 - k),
    };
  const side = shot ? -1 : 1,
    tall = CHARS[cast[shot]].height;
  // in from below, with the name in the half of the picture that they look into
  return {
    ...base,
    x: -210 * side + side * (tall * 0.3 - t * 0.1),
    zoom: (300 / tall) * (2.45 + 0.45 * k + t * 0.0015),
    h: tall * (0.66 + 0.07 * k),
    orbit: side * (0.62 - 0.26 * k - t * 0.0008),
    rise: -95 + 20 * k,
    roll: side * 0.035 * (1 - k),
  };
}
