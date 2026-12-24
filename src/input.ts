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
const padPrev: boolean[][] = [[], []];
const queue: [Btn | null, Btn | null] = [null, null];

let onPad = () => {};
export interface Pad {
  l: boolean;
  r: boolean;
  u: boolean;
  d: boolean;
}
/** Xbox layout: X light, Y heavy, A kick, B special, RB/RT ultra. Presses go into a queue, so none
 *  are lost when the screen refreshes faster than the 60Hz game tick. Menus reuse the keyboard paths. */
export function readPads(menu: 'title' | 'select' | 'end' | 'paused' | null): Pad[] {
  const pads = [...(navigator.getGamepads?.() ?? [])].filter((p): p is Gamepad => !!p && p.connected);
  return pads.slice(0, 2).map((p, i) => {
    const b = p.buttons.map((x) => x.pressed || x.value > 0.4),
      [ax = 0, ay = 0] = p.axes,
      was = padPrev[i];
    const l = b[14] || ax < -0.4,
      r = b[15] || ax > 0.4,
      u = b[12] || ay < -0.55,
      d = b[13] || ay > 0.5;
    const now = (padPrev[i] = [...Array.from({ length: 17 }, (_, n) => !!b[n]), l, r, u, d]),
      hit = (n: number) => now[n] && !was[n];
    if (now.some((v, n) => v && !was[n])) onPad();
    if (menu) {
      const K = i
        ? ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'KeyJ']
        : ['KeyA', 'KeyD', 'KeyW', 'KeyS', 'KeyF'];
      [17, 18, 19, 20].forEach((n, k) => {
        if (hit(n)) pressed.push(K[k]);
      });
      if (hit(0)) pressed.push(menu === 'select' ? K[4] : menu === 'paused' ? 'KeyP' : 'Enter');
      if (hit(1)) pressed.push('Escape');
      if (hit(9)) pressed.push(menu === 'paused' ? 'KeyP' : menu === 'select' ? K[4] : 'Enter');
    } else {
      const press: Btn | null =
        hit(5) || hit(7) ? 'su' : hit(2) ? 'lp' : hit(3) ? 'hp' : hit(0) ? 'lk' : hit(1) ? 'sp' : null;
      if (press) queue[i] = press;
      if (hit(9)) pressed.push('KeyP');
    }
    return { l, r, u, d };
  });
}
export function rumble(i: number, strong: number, ms: number) {
  const p = [...(navigator.getGamepads?.() ?? [])].filter((q) => q?.connected)[i];
  void p?.vibrationActuator
    ?.playEffect('dual-rumble', {
      duration: ms,
      strongMagnitude: Math.min(1, strong),
      weakMagnitude: Math.min(1, strong * 0.7),
    })
    .catch(() => {});
}

/** What player i is doing this tick: the keys in map m, plus their controller. Takes their queued press. */
export function readPlayer(m: Map_, i: 0 | 1, pads: Pad[]): Input {
  const any = (k: string[]) => k.some((x) => held.has(x));
  const o = { l: any(m.l), r: any(m.r), u: any(m.u), d: any(m.d), press: queue[i] };
  queue[i] = null;
  const p = pads[i];
  if (p) {
    o.l ||= p.l;
    o.r ||= p.r;
    o.u ||= p.u;
    o.d ||= p.d;
  }
  return o;
}
export function clearQueue() {
  queue[0] = queue[1] = null;
}
/** Queue the attack that key k means for each player, if any. */
export function queueKey(k: string, twoPlayers: boolean) {
  const m: [Map_, Map_] = twoPlayers ? [LEFT, RIGHT] : [SOLO, SOLO];
  for (const i of [0, 1] as const)
    for (const b of Object.keys(m[i].b) as Btn[]) if (m[i].b[b].includes(k)) queue[i] = b;
}
/** Start listening. onUse runs on every click, key or controller press, so sound can start. */
export function listen(onUse: () => void) {
  onPad = onUse; // so controller-only players get sound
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
