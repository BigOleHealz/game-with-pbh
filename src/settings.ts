// What the player has chosen, saved in the browser. No drawing and no sound here.

export type Attack = 'lp' | 'hp' | 'lk' | 'sp' | 'su';
export type Action = 'l' | 'r' | 'u' | 'd' | Attack;
export const ATTACKS: Attack[] = ['lp', 'hp', 'lk', 'sp', 'su'];
export const ACTIONS: Action[] = ['l', 'r', 'u', 'd', ...ATTACKS];
export const CHANNELS = ['master', 'music', 'effects', 'voices'] as const;
export type Channel = (typeof CHANNELS)[number];
export const LEVELS = ['full', 'reduced', 'off'] as const;
export type Level = (typeof LEVELS)[number];
export const QUALITIES = ['auto', 'high', 'medium', 'low'] as const;
export type Quality = (typeof QUALITIES)[number];
export const DIFFICULTIES = ['easy', 'normal', 'hard', 'nightmare'] as const;
export type Difficulty = (typeof DIFFICULTIES)[number];

/** Keyboard codes for each action. */
export type KeyMap = Record<Action, string[]>;
/** Controller button numbers for each attack. Moving is always the stick and d-pad. */
export type PadMap = Record<Attack, number[]>;

export interface Settings {
  volume: Record<Channel, number>;
  muted: boolean;
  /** Reduced flashing. */
  calm: boolean;
  shake: Level;
  rumble: Level;
  quality: Quality;
  /** How hard the CPU fights a lone player. */
  cpu: Difficulty;
  /** Player 1's half of the keyboard, then player 2's. */
  keys: [KeyMap, KeyMap];
  pads: [PadMap, PadMap];
  /** Fighters whose secret finisher has been seen. Until then the move list doesn't name it. */
  found: string[];
}

/** The loudest a volume can be set. */
export const MAX_VOLUME = 10;
/** Keys the game itself uses, which no action can take. */
export const RESERVED = ['Escape', 'KeyP', 'KeyM', 'Backquote', 'Tab', 'AltLeft', 'AltRight'];
/** Buttons an attack can go on: not Menu, View, the d-pad or the guide button. */
export const BINDABLE = [0, 1, 2, 3, 4, 5, 6, 7, 10, 11];

const keyMap = (codes: string[]) => Object.fromEntries(ACTIONS.map((a, n) => [a, [codes[n]]])) as KeyMap;
/** Xbox layout: X light, Y heavy, A kick, B special, RB/RT ultra. */
const padMap = (): PadMap => ({ lp: [2], hp: [3], lk: [0], sp: [1], su: [5, 7] });

export function defaults(still = false): Settings {
  return {
    volume: { master: 10, music: 10, effects: 10, voices: 10 },
    muted: false,
    calm: still,
    shake: still ? 'reduced' : 'full',
    rumble: 'full',
    quality: 'auto',
    cpu: 'normal',
    keys: [
      keyMap(['KeyA', 'KeyD', 'KeyW', 'KeyS', 'KeyF', 'KeyG', 'KeyH', 'KeyR', 'KeyT']),
      keyMap(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'KeyJ', 'KeyK', 'KeyL', 'KeyI', 'KeyO']),
    ],
    pads: [padMap(), padMap()],
    found: [],
  };
}

/** Rebuild settings from saved text. Anything missing or wrong falls back to the default. */
export function parse(saved: string | null, still = false): Settings {
  const s = defaults(still);
  let got: any;
  try {
    got = JSON.parse(saved ?? 'null');
  } catch {
    return s;
  }
  if (!got || typeof got !== 'object') return s;
  for (const c of CHANNELS) {
    const v = got.volume?.[c];
    if (Number.isInteger(v) && v >= 0 && v <= MAX_VOLUME) s.volume[c] = v;
  }
  for (const k of ['muted', 'calm'] as const) if (typeof got[k] === 'boolean') s[k] = got[k];
  for (const k of ['shake', 'rumble'] as const) if (LEVELS.includes(got[k])) s[k] = got[k];
  if (QUALITIES.includes(got.quality)) s.quality = got.quality;
  if (Array.isArray(got.found)) s.found = got.found.filter((x: unknown) => typeof x === 'string');
  if (DIFFICULTIES.includes(got.cpu)) s.cpu = got.cpu;
  const list = (v: unknown, ok: (x: unknown) => boolean) => Array.isArray(v) && v.length > 0 && v.every(ok);
  for (const i of [0, 1] as const) {
    for (const a of ACTIONS) {
      const v = got.keys?.[i]?.[a];
      if (list(v, (x) => typeof x === 'string' && !RESERVED.includes(x))) s.keys[i][a] = v;
    }
    for (const a of ATTACKS) {
      const v = got.pads?.[i]?.[a];
      if (list(v, (x) => BINDABLE.includes(x as number))) s.pads[i][a] = v;
    }
  }
  return s;
}

/** Give `target` the key or button `code`. Whoever had it gets the old one in exchange. */
function swap<T, A extends string>(maps: Record<A, T[]>[], target: T[], code: T) {
  const old = target.slice();
  for (const m of maps)
    for (const a in m) {
      const list = m[a];
      if (list === target || !list.includes(code)) continue;
      const rest = list.filter((x) => x !== code);
      list.splice(0, list.length, ...(rest.length ? rest : old.filter((x) => x !== code)));
    }
  target.splice(0, target.length, code);
}

const STORE = 'hemotrip.settings';
// Node, private windows and blocked storage all get the defaults, unsaved
const store = () => (typeof window === 'undefined' ? null : window.localStorage);
const still = () =>
  typeof window !== 'undefined' &&
  (new URLSearchParams(location.search).has('calm') ||
    matchMedia('(prefers-reduced-motion: reduce)').matches);

function load(): Settings {
  try {
    return parse(store()?.getItem(STORE) ?? null, still());
  } catch {
    return defaults(still());
  }
}

export const settings = load();

export function save() {
  try {
    store()?.setItem(STORE, JSON.stringify(settings));
  } catch {
    // full or blocked storage: the choice still holds until the page closes
  }
}
/** Back to how the game arrived. */
export function reset() {
  // what has been discovered stays discovered
  Object.assign(settings, { ...defaults(still()), found: settings.found });
  try {
    store()?.removeItem(STORE);
  } catch {}
  if (settings.found.length) save();
}
/** Both halves of the keyboard are checked, since a lone player has the whole of it. */
export function bindKey(player: 0 | 1, action: Action, code: string): boolean {
  if (RESERVED.includes(code)) return false;
  swap(settings.keys, settings.keys[player][action], code);
  save();
  return true;
}
export function bindPad(player: 0 | 1, attack: Attack, button: number): boolean {
  if (!BINDABLE.includes(button)) return false;
  swap([settings.pads[player]], settings.pads[player][attack], button);
  save();
  return true;
}
