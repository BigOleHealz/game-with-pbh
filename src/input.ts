import type { Mode, PadId, Seats } from './seats.ts';
import type { Btn, Input } from './sim.ts';

export const held = new Set<string>();
export const pressed: string[] = [];
/** Everything with a button of its own. 'gr' is light and heavy together, 'th' light and kick. */
export type Attack = Exclude<Btn, 'gr' | 'th'>;
interface Map_ {
  l: string[];
  r: string[];
  u: string[];
  d: string[];
  b: Record<Attack, string[]>;
}
export const LEFT: Map_ = {
  l: ['KeyA'],
  r: ['KeyD'],
  u: ['KeyW'],
  d: ['KeyS'],
  b: { lp: ['KeyF'], hp: ['KeyG'], lk: ['KeyH'], sp: ['KeyR'], su: ['KeyT'] },
};
export const RIGHT: Map_ = {
  l: ['ArrowLeft'],
  r: ['ArrowRight'],
  u: ['ArrowUp'],
  d: ['ArrowDown'],
  b: { lp: ['KeyJ'], hp: ['KeyK'], lk: ['KeyL'], sp: ['KeyI'], su: ['KeyO'] },
};
export const SOLO: Map_ = {
  l: [...LEFT.l, ...RIGHT.l],
  r: [...LEFT.r, ...RIGHT.r],
  u: [...LEFT.u, ...RIGHT.u],
  d: [...LEFT.d, ...RIGHT.d],
  b: Object.fromEntries(
    (['lp', 'hp', 'lk', 'sp', 'su'] as Attack[]).map((k) => [k, [...LEFT.b[k], ...RIGHT.b[k]]]),
  ) as Record<Attack, string[]>,
};
const NONE: Map_ = { l: [], r: [], u: [], d: [], b: { lp: [], hp: [], lk: [], sp: [], su: [] } };
const padPrev = new Map<number, boolean[]>();
const padStick = new Map<number, Dirs>();

export interface Dirs {
  l: boolean;
  r: boolean;
  u: boolean;
  d: boolean;
}
const noDirs = (): Dirs => ({ l: false, r: false, u: false, d: false });
/** Weakest to strongest. Of two attacks pressed on the same frame, the stronger one counts. */
const RANK: Attack[] = ['lp', 'lk', 'hp', 'sp', 'su'];
interface Press {
  b: Btn;
  /** When it was pressed, on the performance.now() clock. */
  at: number;
  frame: number;
}
/** Attacks waiting for a game step, oldest first. A step takes one. */
const queue: [Press[], Press[]] = [[], []];
/** Directions pressed since the last step, so that a tap shorter than a step still counts. */
const taps: [Dirs, Dirs] = [noDirs(), noDirs()];
/** The last attacks each player's fighter received, and how many ms each took to get there. */
export const recent: [{ b: Btn; ms: number }[], { b: Btn; ms: number }[]] = [[], []];
/** Light and heavy, or light and kick, pressed within this many ms of each other count as together. */
const CHORD = 70;
const together = (a: Btn, b: Btn): Btn | null =>
  a === b || (a !== 'lp' && b !== 'lp') ? null : a === 'hp' || b === 'hp' ? 'gr' : 'th';
/** Each player's last light, heavy or kick. */
const lastHit: [Press | null, Press | null] = [null, null];
const keyAt = new Map<string, number>();
let frame = 0;

const DEAD = 0.4;
/** Turn a stick position into directions. The dead zone is round, so a diagonal takes no more push than
 *  a straight. Jumping needs a steeper angle than crouching, so walking doesn't hop. A direction that is
 *  already on lets go a little later than it came on, so a stick resting on the edge doesn't flicker
 *  (two flickers would read as a dash). */
export function stick(x: number, y: number, was: Dirs = noDirs()): Dirs {
  const size = Math.hypot(x, y),
    past = (v: number, slope: number, held: boolean) =>
      size >= (held ? DEAD - 0.1 : DEAD) && v / size > (held ? slope - 0.08 : slope);
  return {
    l: past(-x, 0.38, was.l),
    r: past(x, 0.38, was.r),
    u: past(-y, 0.5, was.u),
    d: past(y, 0.38, was.d),
  };
}

let onPad = () => {};
export interface Pad extends PadId, Dirs {
  /** When the controller last changed, on the performance.now() clock. */
  at: number;
  /** Buttons that went down since the last read. DIR.l to DIR.d are stick or d-pad directions. */
  hits: number[];
}
export const DIR = { l: 17, r: 18, u: 19, d: 20 };
export const PAD = { a: 0, b: 1, view: 8, menu: 9 };
/** Xbox layout: X light, Y heavy, A kick, B special, RB/RT ultra. */
const PAD_BTN: Record<number, Attack> = { 0: 'lk', 1: 'sp', 2: 'lp', 3: 'hp', 5: 'su', 7: 'su' };
// in menus, when several go down at once the last one counts. Menu comes after all the attacks.
const ORDER = [4, 6, 8, 10, 11, 12, 13, 14, 15, 16, 1, 0, 3, 2, 7, 5, PAD.menu, 17, 18, 19, 20];

/** Every connected controller, with what was just pressed on it. Call once per drawn frame. */
export function readPads(): Pad[] {
  frame++;
  const pads = [...(navigator.getGamepads?.() ?? [])].filter((p): p is Gamepad => !!p && p.connected);
  for (const i of padPrev.keys()) if (!pads.some((p) => p.index === i)) forget(i);
  return pads.map((p) => {
    const b = p.buttons.map((x) => x.pressed || x.value > 0.4),
      [ax = 0, ay = 0] = p.axes,
      was = padPrev.get(p.index) ?? [];
    const s = stick(ax, ay, padStick.get(p.index));
    padStick.set(p.index, s);
    const l = b[14] || s.l,
      r = b[15] || s.r,
      u = b[12] || s.u,
      d = b[13] || s.d;
    const now = [...Array.from({ length: 17 }, (_, n) => !!b[n]), l, r, u, d];
    padPrev.set(p.index, now);
    const hits = ORDER.filter((n) => now[n] && !was[n]);
    if (hits.length) onPad();
    return { index: p.index, id: p.id, l, r, u, d, hits, at: p.timestamp || performance.now() };
  });
}
function forget(pad: number) {
  padPrev.delete(pad);
  padStick.delete(pad);
}
/** Whether controllers shake at all. */
export const motors = { on: true };
/** Shake one controller, by slot. -1 is nobody. `strong` is the heavy motor and `weak` the light one, 0 to 1.
 *  Browsers differ in what they offer here, and a controller that can't shake must never stop the game. */
export function rumble(pad: number, strong: number, ms: number, weak = strong * 0.7) {
  if (pad < 0 || !motors.on) return;
  try {
    const motor = navigator.getGamepads?.()[pad]?.vibrationActuator;
    motor
      ?.playEffect?.('dual-rumble', {
        duration: ms,
        strongMagnitude: Math.min(1, strong),
        weakMagnitude: Math.min(1, weak),
      })
      ?.catch(() => {});
  } catch {
    // no rumble here
  }
}

/** The keys player i fights with. */
export function keysFor(seats: Seats, mode: Mode, i: 0 | 1): Map_ {
  if (mode !== '2p') return i ? NONE : SOLO;
  const left = seats.keySeat(0) === i,
    right = seats.keySeat(1) === i;
  return left && right ? SOLO : left ? LEFT : right ? RIGHT : NONE;
}
/** What player i is doing this step, on keyboard or controller. Takes their oldest waiting press. */
export function readPlayer(seats: Seats, mode: Mode, i: 0 | 1, pads: Pad[]): Input {
  const m = keysFor(seats, mode, i),
    p = pads.find((q) => q.index === seats.padOf(mode, i)),
    tap = taps[i],
    any = (k: string[]) => k.some((x) => held.has(x)),
    next = queue[i].shift();
  if (next) {
    recent[i].push({ b: next.b, ms: Math.max(0, performance.now() - next.at) });
    if (recent[i].length > 6) recent[i].shift();
  }
  taps[i] = noDirs();
  return {
    l: any(m.l) || !!p?.l || tap.l,
    r: any(m.r) || !!p?.r || tap.r,
    u: any(m.u) || !!p?.u || tap.u,
    d: any(m.d) || !!p?.d || tap.d,
    press: next?.b ?? null,
  };
}
export function clearQueue() {
  for (const i of [0, 1] as const) {
    queue[i] = [];
    lastHit[i] = null;
    taps[i] = noDirs();
  }
}
/** Hold an attack until the next step. Presses on different frames each get a step, in order, even if
 *  several frames pass between steps (fast screens, slow motion). On the same frame the stronger wins. */
function add(i: 0 | 1, b: Attack, at: number) {
  if (b === 'lp' || b === 'hp' || b === 'lk') {
    const first = lastHit[i];
    lastHit[i] = { b, at, frame };
    const both = first && Math.abs(at - first.at) <= CHORD && together(first.b, b);
    if (both) {
      lastHit[i] = null;
      // on the same frame they are one press; otherwise the first keeps its own step, and sim.ts turns
      // the attack it started into a lift or a throw
      const q = queue[i].at(-1);
      if (q?.frame === frame && q.b === first.b) q.b = both;
      else queue[i].push({ b: both, at, frame });
      return;
    }
  } else lastHit[i] = null;
  const last = queue[i].at(-1);
  if (last?.frame !== frame) queue[i].push({ b, at, frame });
  else if (last.b !== 'gr' && last.b !== 'th' && RANK.indexOf(b) > RANK.indexOf(last.b))
    Object.assign(last, { b, at });
}
/** Pass on key k to each player it belongs to, if any. */
export function queueKey(k: string, seats: Seats, mode: Mode) {
  if (mode === 'demo') return;
  for (const i of [0, 1] as const) {
    const m = keysFor(seats, mode, i);
    for (const b of RANK) if (m.b[b].includes(k)) add(i, b, keyAt.get(k) ?? performance.now());
    for (const d of ['l', 'r', 'u', 'd'] as const) if (m[d].includes(k)) taps[i][d] = true;
  }
}
/** Pass on button or direction n of a controller to player i. */
export function queuePad(n: number, i: 0 | 1, at: number) {
  if (PAD_BTN[n]) add(i, PAD_BTN[n], at);
  for (const d of ['l', 'r', 'u', 'd'] as const) if (n === DIR[d]) taps[i][d] = true;
}
/** Start listening. onUse runs on every click, key or controller press, so sound can start.
 *  onDrop gets the slot of a controller that disconnects. */
export function listen(onUse: () => void, onDrop: (pad: number) => void) {
  onPad = onUse; // so controller-only players get sound
  addEventListener('gamepaddisconnected', (e) => {
    forget(e.gamepad.index);
    onDrop(e.gamepad.index);
  });
  addEventListener('pointerdown', onUse);
  addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey) return;
    if (/^(Arrow|Space|Enter)/.test(e.code)) e.preventDefault();
    onUse();
    if (!e.repeat) {
      held.add(e.code);
      keyAt.set(e.code, e.timeStamp);
      pressed.push(e.code);
    }
  });
  addEventListener('keyup', (e) => held.delete(e.code));
  addEventListener('blur', () => held.clear());
}
