// Fighters on show outside a fight: where they stand on a menu, what they do there, and where the camera is.
import type { Aim } from './camera.ts';
import type { Game } from './main.ts';
import { P_COL } from './hud.ts';
import { foe } from './ladder.ts';
import { frame } from './cinema.ts';
import { ENTRANCES } from './entrances.ts';
import { BOSS, CHARS, ROSTER, type CharId } from './moves.ts';
import { placed, type Turn } from './onstage.ts';
import type { StageId } from './stages.ts';

/** What someone on show does: wait, fidget once and then wait, or gloat for as long as they are up. */
export interface Show {
  act: 'wait' | 'taunt' | 'gloat' | 'turn';
  t: number;
  /** Their entrance, or what they do with a victory. See onstage.ts. */
  turn?: Turn;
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
  /** With this, they come on, and are `t` ticks into it. */
  on?: { turn: Turn; t: number };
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

/** How far from the middle a fight starts. */
export const HOME = 210;
/** Before the first round each fighter comes on, and then there are both, from where the fight starts, for this long. */
const BOTH = 56;
/** Who is introduced. */
export interface Bill {
  /** Ticks since it began. */
  n: number;
  cast: [CharId, CharId];
  stage: StageId;
  /** Player 1 needs no introduction. */
  late: boolean;
}
/** Whose entrance is on, or 2 for both of them, and how many ticks it has been. */
export function shotOf({ n, cast, late }: Bill): { shot: 0 | 1 | 2; t: number } {
  const first = late ? 0 : ENTRANCES[cast[0]].ends,
    second = first + ENTRANCES[cast[1]].ends;
  return n < first ? { shot: 0, t: n } : n < second ? { shot: 1, t: n - first } : { shot: 2, t: n - second };
}
/** Whether it is all over. */
export const met = (bill: Bill) => {
  const { shot, t } = shotOf(bill);
  return shot === 2 && t >= BOTH;
};
function meeting(game: Game, i: 0 | 1): Spot | null {
  const { cast } = game.bill!,
    { shot, t } = shotOf(game.bill!);
  if (shot < 2 && shot !== i) return null;
  return {
    ch: cast[i],
    alt: i === 1 && cast[0] === cast[1],
    x: i ? HOME : -HOME,
    face: i ? -1 : 1,
    turn: 0,
    act: shot < 2 ? 'turn' : 'wait',
    ...(shot < 2 && { on: { turn: ENTRANCES[cast[i]], t } }),
  };
}

/** Ticks for which each fighter is on the title screen, one after another. */
const STAR = 330;
const star = (game: Game) => ROSTER[Math.floor(game.t / STAR) % ROSTER.length];
/** Whoever is on the title stands to the right of the menu, looking at it. */
function starring(game: Game, i: 0 | 1): Spot | null {
  return i ? { ch: star(game), alt: false, x: 210, face: -1, turn: 0, act: 'taunt' } : null;
}

/** Whoever is on the next rung, waiting beside the ladder. */
function next(game: Game, i: 0 | 1): Spot | null {
  const run = game.run!,
    ch = foe(run);
  return i ? { ch, alt: ch === run.you, x: 210, face: -1, turn: 0, act: 'taunt' } : null;
}

/** Who stands on side i of the screen that is up. */
const SPOTS: Partial<Record<Game['screen'], (game: Game, i: 0 | 1) => Spot | null>> = {
  title: starring,
  select: chosen,
  versus: meeting,
  ladder: next,
};
/** Whether the screen that is up shows fighters off, instead of a fight. */
export const posing = (game: Game) => game.screen in SPOTS;

/** One tick of standing there. The rules of the fight don't move. */
export function pose(game: Game) {
  for (const i of [0, 1] as const) {
    const s = SPOTS[game.screen]!(game, i),
      f = game.sim.f[i];
    f.hidden = !s;
    if (!s) continue;
    if (f.ch !== s.ch || game.views[i].alt !== s.alt) game.swap(i, s.ch, s.alt);
    const v = game.views[i];
    f.t++;
    if (s.on) placed(f, s.on.turn, s.on.t, s.x, s.face, 'idle');
    else Object.assign(f, { x: s.x, y: 0, vx: 0, vy: 0, face: s.face, st: 'idle' });
    v.warp.turn = s.turn;
    // the colour of the player, once there is one
    v.rim = game.screen === 'title' ? undefined : P_COL[i];
    const next = game.screen === 'title' && game.t % STAR === 0;
    if (next) game.p.melt = 1;
    if (s.on) v.show = { act: 'turn', ...s.on };
    else if (v.show?.act !== s.act || next) v.show = { act: s.act, t: 0 };
    else v.show.t++;
    // there from the first tick on, and not on the way there
    if (game.screen === 'versus' && shotOf(game.bill!).t === 0) game.settle(i);
  }
}

/** Where the camera is while they do. */
export function stands(game: Game): Aim {
  if (game.screen === 'versus') return meets(game);
  if (game.screen === 'title') return stars(game);
  if (game.screen === 'ladder') return looms(game);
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
/** All of whoever is next, seen from down where you are. */
function looms(game: Game): Aim {
  const t = game.views[1].show?.t ?? 0,
    k = 1 - Math.exp(-t / 60),
    ch = foe(game.run!),
    // the boss fills more of the picture than anyone else could
    tall = CHARS[ch].height * (ch === BOSS ? 0.86 : 1);
  return {
    x: 210 - tall * 0.62 + Math.sin(t * 0.006) * 8,
    zoom: (300 / tall) * (1.62 + 0.16 * k),
    h: tall * 0.52,
    orbit: -0.42 + 0.14 * k + Math.sin(t * 0.005) * 0.05,
    rise: -105,
    roll: 0,
    cut: t <= 1,
    ease: 1,
  };
}
/** Low, close and slowly around them, a little differently each time. */
function stars(game: Game): Aim {
  const t = game.t % STAR,
    k = t / STAR,
    way = Math.floor(game.t / STAR) % 2 ? 1 : -1,
    tall = CHARS[star(game)].height;
  return {
    x: 210 - tall * 0.4,
    zoom: (300 / tall) * (2.45 + 0.35 * k),
    h: tall * (0.68 + 0.03 * k),
    orbit: -0.38 + way * (0.16 - 0.32 * k),
    rise: -80,
    roll: 0,
    cut: t <= 1,
    ease: 1,
  };
}
function meets(game: Game): Aim {
  const { cast } = game.bill!,
    { shot, t } = shotOf(game.bill!),
    k = 1 - (1 - Math.min(1, t / 80)) ** 3;
  if (shot !== 2) {
    const v = game.views[shot],
      x = shot ? HOME : -HOME;
    return frame(ENTRANCES[cast[shot]].shots, t, v, v, [x, x], shot ? -1 : 1);
  }
  // the last one ends where the camera of the fight takes over
  return {
    cut: t <= 1,
    ease: 1,
    roll: 0,
    x: 0,
    zoom: 1.42 - 0.41 * k,
    h: 150 + 80 * k,
    orbit: 0.34 * (1 - k),
    rise: -70 * (1 - k),
  };
}

/** All of an arena, with whoever is fighting there kept above its name. */
export function overlook(game: Game): Aim {
  const [a, b] = game.sim.f;
  return {
    x: (a.x + b.x) / 2,
    zoom: 0.86,
    h: 132,
    orbit: Math.sin(game.t * 0.006) * 0.26,
    rise: 0,
    roll: 0,
    cut: false,
    ease: 0.12,
  };
}
