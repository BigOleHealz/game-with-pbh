// The camera work of every cutscene: ultimates, finishers, and what an arena does to people. A scene lists its
// shots, and this turns them into where the camera goes on each frame.
import type { Aim } from './camera.ts';
import type { FighterView } from './fighterView.ts';
import { cut as abattoir } from './finishers/abattoir.ts';
import { cut as carnival } from './finishers/carnival.ts';
import { cut as theatre } from './finishers/theatre.ts';
import { CUTS } from './finishers/index.ts';
import { cut as lake } from './finishers/lake.ts';
import { LOOKS } from './looks/index.ts';
import { CHARS, type CharId, type Finisher } from './moves.ts';
import type { Pt } from './rig.ts';
import type { Sim } from './sim.ts';
import type { BackdropId } from './stages.ts';
import type { Act, Angle, Cut } from './ultimates/show.ts';

const smooth = (k: number) => k * k * (3 - 2 * k);

/** What a shot follows on someone, in world units with y down. */
function spot(v: FighterView, look: Angle['look']): Pt {
  const { hip, chest, head, h1 } = v.j;
  if (look === 'head') return head;
  if (look === 'hand') return h1;
  return { x: (hip.x + chest.x) / 2, y: (hip.y + chest.y) / 2 };
}

/** Where the camera should be on frame n of a scene. `dir` is the way the attacker faced as it began. */
export function frame(
  shots: Angle[],
  n: number,
  own: FighterView,
  foe: FighterView,
  at: [number, number],
  dir: number,
): Aim {
  const i = Math.max(0, shots.filter((s) => s.at <= n).length - 1),
    a = shots[i],
    end = shots[i + 1]?.at ?? a.at + 130,
    k = smooth(Math.min(1, Math.max(0, (n - a.at) / (end - a.at)))),
    go = (key: 'zoom' | 'orbit' | 'on' | 'h' | 'rise' | 'roll' | 'ahead', or: number) => {
      const from = a[key] ?? or;
      return from + ((a.to?.[key] ?? from) - from) * k;
    },
    on = go('on', 0.5);
  let x = at[0] + (at[1] - at[0]) * on,
    h = a.h === undefined ? undefined : go('h', 0);
  if (a.look) {
    const p = spot(own, a.look),
      q = spot(foe, a.look);
    x = p.x + (q.x - p.x) * on;
    h = -(p.y + (q.y - p.y) * on) + go('h', 0);
  }
  return {
    x: x + dir * go('ahead', 0),
    zoom: go('zoom', 1),
    h,
    orbit: dir * go('orbit', 0),
    rise: go('rise', 0),
    roll: dir * go('roll', 0),
    cut: !!a.cut && a.at === n,
    ease: a.ease ?? (a.to ? 0.35 : 0.1),
  };
}

/** The winner, from head to toe, while the results are up. `was` is where the scene before this was looking. */
export function victor(s: Sim, v: FighterView, was: number): Aim {
  const { thigh, shin, torso, neck, head } = v.look.dim,
    { x, face } = s.f[s.winner],
    // some have climbed on to what is left
    tall = Math.max(thigh + shin + torso + neck + head * 0.6, head - v.j.head.y);
  return {
    x: x + Math.max(-60, Math.min(60, was - x)),
    zoom: Math.min(2, 470 / tall),
    h: tall * 0.56,
    // round to their face
    orbit: face * (0.5 + Math.sin(s.pt * 0.006) * 0.12),
    rise: -60,
    roll: 0,
    cut: false,
    ease: 0.06,
  };
}

/** Shots for a finisher that has none of its own, from what happens in it: up close for each blow, from
 *  below for a lift, and wide for the kill. */
export function direct({ beats, kill, zoom }: Finisher): Angle[] {
  const shots: Angle[] = [
    { at: 0, zoom: zoom * 1.1, orbit: -0.25, on: 0.5, h: 210, to: { zoom: zoom * 1.3, orbit: 0.1 } },
  ];
  let side = 1;
  for (const b of beats) {
    const at = ('at' in b ? b.at : 'from' in b ? (b.from ?? 0) : 0) - 3,
      last = shots.at(-1)!;
    if (at - last.at < 26 || at > kill.at - 24) continue;
    if (b.do === 'hit' || b.do === 'blink')
      shots.push({
        at,
        zoom: 1.75,
        orbit: 0.42 * side,
        on: 0.75,
        h: 'y' in b ? Math.max(90, -b.y) : 200,
        cut: true,
        to: { zoom: 1.95, orbit: 0.28 * side },
      });
    else if (b.do === 'lift')
      shots.push({
        at,
        zoom: zoom * 1.15,
        orbit: 0.2 * side,
        on: 0.4,
        h: 280,
        rise: -210,
        cut: true,
        to: { orbit: -0.2 * side },
      });
    else if (b.do === 'strain' || b.do === 'cut')
      shots.push({
        at,
        zoom: 1.9,
        orbit: -0.34 * side,
        on: 0.6,
        h: 'y' in b ? -b.y : 190,
        cut: true,
        to: { zoom: 2.2, roll: 0.06 },
      });
    else continue;
    side = -side;
  }
  shots.push({ at: kill.at - 4, zoom, orbit: 0, on: 0.5, h: 230, cut: true, ease: 0.3 });
  shots.push({
    at: kill.at + 76,
    zoom: 1.45,
    orbit: 0.3,
    on: 0.1,
    h: 220,
    rise: -110,
    cut: true,
    to: { orbit: -0.1, zoom: 1.6 },
  });
  return shots;
}

const cuts = new Map<CharId, Record<'first' | 'second' | 'secret', Cut>>();
/** How each of a fighter's finishers looks. */
export function cutsOf(ch: CharId) {
  let c = cuts.get(ch);
  const { staged, attacks, poses } = LOOKS[ch];
  if (!c) cuts.set(ch, (c = CUTS[ch](staged ?? attacks, poses)));
  return c;
}
/** How an arena's finisher looks, if it has more to it than its beats. */
export const FEASTS: Partial<Record<BackdropId, Cut>> = { lake, abattoir, carnival, theatre };
const directed = new Map<Finisher, Cut>();

export interface Reel {
  who: 0 | 1;
  cut: Pick<Cut, 'dye' | 'wash' | 'kal' | 'draw' | 'set' | 'each' | 'world'>;
  act: Act;
  /** Frames since it began. It goes on counting on the results screen, where props can stay. */
  n: number;
  part: 'fatal' | 'finale';
}
/** The killing that is under way, or whose leftovers are still on show. */
export function reel(s: Sim): Reel | null {
  if (s.phase !== 'finisher' && s.phase !== 'end') return null;
  const who = s.winner as 0 | 1,
    { ch } = s.f[who],
    { ultra } = LOOKS[ch],
    kept = s.phase === 'end' && s.spoils && !!ultra.keeps,
    { first } = cutsOf(ch),
    // the loser is in pieces, and that wasn't the arena or an ultimate
    after = s.phase === 'end' && !s.ending && !s.fed && !s.spoils && s.f[who ? 0 : 1].hidden && !!first.keeps;
  if (s.phase === 'end' && !s.ending && !kept && !after) return null;
  if (s.fatal || kept) {
    return {
      who,
      cut: { ...ultra, each: undefined },
      act: ultra.fatal,
      n: kept ? CHARS[ch].ultra.fatal.end + s.pt : s.pt,
      part: 'fatal',
    };
  }
  if (s.ending) {
    const cut = cutsOf(ch)[s.ending];
    return {
      who,
      cut,
      act: cut.act,
      n: s.phase === 'end' ? CHARS[ch].endings[s.ending].end + s.pt : s.pt,
      part: 'finale',
    };
  }
  const own = s.arena.def.finisher;
  let cut: Cut = first;
  if (s.fed && own) {
    cut = FEASTS[s.arena.def.backdrop] ??
      directed.get(own) ?? {
        dye: [1.1, 0.8, 0.8],
        wash: 0.25,
        kal: 0.3,
        act: { poses: [], shots: own.shots ?? direct(own), cues: [] },
      };
    directed.set(own, cut);
  }
  return { who, cut, act: cut.act, n: after ? CHARS[ch].finisher.end + s.pt : s.pt, part: 'finale' };
}
