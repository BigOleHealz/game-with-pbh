// Fighters on show outside a fight: where they stand on a menu, what they do there, and where the camera is.
import type { Aim } from './camera.ts';
import type { Game } from './main.ts';
import { P_COL } from './hud.ts';
import { ROSTER, type CharId } from './moves.ts';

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
/** Who stands on side i of the screen that is up, if anyone. */
function spot(game: Game, i: 0 | 1): Spot | null {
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

/** Whether the screen that is up shows fighters off, instead of a fight. */
export const posing = (game: Game) => game.screen === 'select';

/** One tick of standing there. The rules of the fight don't move. */
export function pose(game: Game) {
  for (const i of [0, 1] as const) {
    const s = spot(game, i),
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
