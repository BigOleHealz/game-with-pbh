import type { Mode, PadId, Seats } from './seats.ts';
import type { Btn, Input } from './sim.ts';

export const held = new Set<string>();
export const pressed: string[] = [];
interface Map_ {
  l: string[];
  r: string[];
  u: string[];
  d: string[];
  b: Record<Btn, string[]>;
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
    (['lp', 'hp', 'lk', 'sp', 'su'] as Btn[]).map((k) => [k, [...LEFT.b[k], ...RIGHT.b[k]]]),
  ) as Record<Btn, string[]>,
};
const NONE: Map_ = { l: [], r: [], u: [], d: [], b: { lp: [], hp: [], lk: [], sp: [], su: [] } };
const padPrev = new Map<number, boolean[]>();
const queue: [Btn | null, Btn | null] = [null, null];

let onPad = () => {};
export interface Pad extends PadId {
  l: boolean;
  r: boolean;
  u: boolean;
  d: boolean;
  /** Buttons that went down since the last read. DIR.l to DIR.d are stick or d-pad directions. */
  hits: number[];
}
export const DIR = { l: 17, r: 18, u: 19, d: 20 };
export const PAD = { a: 0, b: 1, view: 8, menu: 9 };
/** Xbox layout: X light, Y heavy, A kick, B special, RB/RT ultra. */
const PAD_BTN: Record<number, Btn> = { 0: 'lk', 1: 'sp', 2: 'lp', 3: 'hp', 5: 'su', 7: 'su' };
// when several go down at once the last one counts: ultra, light, heavy, kick, special. Menu comes after all.
const ORDER = [4, 6, 8, 10, 11, 12, 13, 14, 15, 16, 1, 0, 3, 2, 7, 5, PAD.menu, 17, 18, 19, 20];

/** Every connected controller, with what was just pressed on it. */
export function readPads(): Pad[] {
  const pads = [...(navigator.getGamepads?.() ?? [])].filter((p): p is Gamepad => !!p && p.connected);
  for (const i of padPrev.keys()) if (!pads.some((p) => p.index === i)) padPrev.delete(i);
  return pads.map((p) => {
    const b = p.buttons.map((x) => x.pressed || x.value > 0.4),
      [ax = 0, ay = 0] = p.axes,
      was = padPrev.get(p.index) ?? [];
    const l = b[14] || ax < -0.4,
      r = b[15] || ax > 0.4,
      u = b[12] || ay < -0.55,
      d = b[13] || ay > 0.5;
    const now = [...Array.from({ length: 17 }, (_, n) => !!b[n]), l, r, u, d];
    padPrev.set(p.index, now);
    const hits = ORDER.filter((n) => now[n] && !was[n]);
    if (hits.length) onPad();
    return { index: p.index, id: p.id, l, r, u, d, hits };
  });
}
/** Shake one controller, by slot. -1 is nobody. */
export function rumble(pad: number, strong: number, ms: number) {
  if (pad < 0) return;
  const p = navigator.getGamepads?.()[pad];
  void p?.vibrationActuator
    ?.playEffect('dual-rumble', {
      duration: ms,
      strongMagnitude: Math.min(1, strong),
      weakMagnitude: Math.min(1, strong * 0.7),
    })
    .catch(() => {});
}

/** The keys player i fights with. */
function keysFor(seats: Seats, mode: Mode, i: 0 | 1): Map_ {
  if (mode !== '2p') return i ? NONE : SOLO;
  const left = seats.keySeat(0) === i,
    right = seats.keySeat(1) === i;
  return left && right ? SOLO : left ? LEFT : right ? RIGHT : NONE;
}
/** What player i is doing this tick, on keyboard or controller. Takes their queued press. */
export function readPlayer(seats: Seats, mode: Mode, i: 0 | 1, pads: Pad[]): Input {
  const m = keysFor(seats, mode, i),
    p = pads.find((q) => q.index === seats.padOf(mode, i)),
    any = (k: string[]) => k.some((x) => held.has(x));
  const o = {
    l: any(m.l) || !!p?.l,
    r: any(m.r) || !!p?.r,
    u: any(m.u) || !!p?.u,
    d: any(m.d) || !!p?.d,
    press: queue[i],
  };
  queue[i] = null;
  return o;
}
export function clearQueue() {
  queue[0] = queue[1] = null;
}
/** Queue the attack that key k means for each player, if any. The queue keeps presses from being
 *  lost when the screen refreshes faster than the 60Hz game tick. */
export function queueKey(k: string, seats: Seats, mode: Mode) {
  for (const i of [0, 1] as const) {
    const m = keysFor(seats, mode, i);
    for (const b of Object.keys(m.b) as Btn[]) if (m.b[b].includes(k)) queue[i] = b;
  }
}
export function queuePad(n: number, i: 0 | 1) {
  if (PAD_BTN[n]) queue[i] = PAD_BTN[n];
}
/** Start listening. onUse runs on every click, key or controller press, so sound can start.
 *  onDrop gets the slot of a controller that disconnects. */
export function listen(onUse: () => void, onDrop: (pad: number) => void) {
  onPad = onUse; // so controller-only players get sound
  addEventListener('gamepaddisconnected', (e) => {
    padPrev.delete(e.gamepad.index);
    onDrop(e.gamepad.index);
  });
  addEventListener('pointerdown', onUse);
  addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey) return;
    if (/^(Arrow|Space|Enter)/.test(e.code)) e.preventDefault();
    onUse();
    if (!e.repeat) {
      held.add(e.code);
      pressed.push(e.code);
    }
  });
  addEventListener('keyup', (e) => held.delete(e.code));
  addEventListener('blur', () => held.clear());
}
