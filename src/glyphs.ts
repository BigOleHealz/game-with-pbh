// Lines of menu text with controller buttons and keyboard keys drawn in them.
import { H, W } from './camera.ts';
import { text } from './hud.ts';
import { keysFor, type Attack } from './input.ts';
import type { Game } from './main.ts';
import { settings } from './settings.ts';

type C2 = CanvasRenderingContext2D;
const FACE: Record<string, string> = { a: '#3fae2a', b: '#e0322b', x: '#1f77e0', y: '#f0b400' };
const FONT = 'Impact,"Haettenschweiler","Arial Narrow Bold","Anton",sans-serif';

/** One piece of a line: `{a}` is a controller button, `[F]` a key, anything else is plain text. */
const SPLIT = /(\{[a-z]+\}|\[[^\]]+\])/;

function width(c: C2, s: string, size: number) {
  if (/^\{/.test(s)) return size * (/^\{(lb|lt|rb|rt|ls|rs)\}$/.test(s) ? 1.7 : 1.25);
  c.font = `400 ${size * (s[0] === '[' ? 0.78 : 1)}px ${FONT}`;
  return s[0] === '['
    ? Math.max(size * 1.2, c.measureText(s.slice(1, -1)).width + size * 0.55)
    : c.measureText(s).width;
}

/** Draw a line with icons in it. It shrinks to fit `max`. */
export function line(
  c: C2,
  s: string,
  x: number,
  y: number,
  size: number,
  col = '#fff',
  o: { al?: 'left' | 'center' | 'right'; max?: number } = {},
) {
  const bits = s.split(SPLIT).filter(Boolean);
  c.save();
  let w = bits.reduce((n, b) => n + width(c, b, size), 0);
  if (w > (o.max ?? W - 40)) {
    size *= (o.max ?? W - 40) / w;
    w = bits.reduce((n, b) => n + width(c, b, size), 0);
  }
  let at = x - (o.al === 'left' ? 0 : o.al === 'right' ? w : w / 2);
  for (const b of bits) {
    const n = width(c, b, size);
    if (b[0] === '{') button(c, b.slice(1, -1), at + n / 2, y, size);
    else if (b[0] === '[') keycap(c, b.slice(1, -1), at + n / 2, y, n - size * 0.14, size);
    else text(c, b, at, y, size, col, { skew: 0 });
    at += n;
  }
  c.restore();
}

function keycap(c: C2, s: string, x: number, y: number, w: number, size: number) {
  const h = size * 1.12;
  for (const [dy, fill] of [
    [size * 0.1, '#8b7f9c'],
    [-size * 0.04, '#fff'],
  ] as const) {
    c.fillStyle = fill;
    c.strokeStyle = '#0a0014';
    c.lineWidth = size * 0.1;
    c.beginPath();
    c.roundRect(x - w / 2, y - h / 2 + dy, w, h, size * 0.2);
    c.stroke();
    c.fill();
  }
  text(c, s, x, y - size * 0.02, size * 0.78, '#14001f', {
    al: 'center',
    skew: 0,
    ink: '#14001f',
    w: size * 0.05,
  });
}

function button(c: C2, s: string, x: number, y: number, size: number) {
  const r = size * 0.56;
  c.strokeStyle = '#0a0014';
  c.lineWidth = size * 0.12;
  c.beginPath();
  if (['lb', 'lt', 'rb', 'rt', 'ls', 'rs'].includes(s)) {
    c.roundRect(x - size * 0.75, y - r * 0.85, size * 1.5, r * 1.7, [
      size * 0.2,
      size * 0.5,
      size * 0.2,
      size * 0.2,
    ]);
    c.fillStyle = '#e8e2f0';
  } else if (['up', 'down', 'left', 'right', 'dpad'].includes(s)) {
    const k = r * 0.36;
    c.roundRect(x - k, y - r, k * 2, r * 2, k * 0.4);
    c.roundRect(x - r, y - k, r * 2, k * 2, k * 0.4);
    c.stroke();
    c.fillStyle = '#e8e2f0';
    c.fill();
    if (s === 'dpad') return;
    c.fillStyle = '#e0002d';
    c.beginPath();
    const [dx, dy] = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[s] as [number, number];
    c.arc(x + dx * r * 0.62, y + dy * r * 0.62, k * 0.95, 0, 7);
    c.fill();
    return;
  } else {
    c.arc(x, y, r, 0, 7);
    c.fillStyle = FACE[s] ?? '#e8e2f0';
  }
  c.stroke();
  c.fill();
  if (s === 'menu') {
    c.fillStyle = '#14001f';
    for (const i of [-1, 0, 1]) c.fillRect(x - r * 0.5, y + i * r * 0.36 - r * 0.08, r, r * 0.16);
  } else if (s === 'view') {
    c.strokeStyle = '#14001f';
    c.lineWidth = r * 0.15;
    c.strokeRect(x - r * 0.5, y - r * 0.45, r * 0.65, r * 0.55);
    c.strokeRect(x - r * 0.15, y - r * 0.1, r * 0.65, r * 0.55);
  } else {
    const pale = s in FACE;
    text(c, s.toUpperCase(), x, y + size * 0.03, size * (pale ? 0.8 : 0.66), pale ? '#fff' : '#14001f', {
      al: 'center',
      skew: 0,
      ink: pale ? '#0a0014' : '#e8e2f0',
      w: pale ? size * 0.12 : 0.01,
    });
  }
}

/** Buttons for menus, on whatever was used last. */
export function menuKeys(game: Game) {
  return game.device === 'pad'
    ? { ok: '{a}', back: '{b}', go: '{menu}', move: '{dpad}', side: '{dpad}' }
    : { ok: '[ENTER]', back: '[ESC]', go: '[SPACE]', move: '[↑] [↓]', side: '[←] [→]' };
}

/** What each controller button is drawn as, by its number. */
const PAD_GLYPH: Record<number, string> = {
  0: '{a}',
  1: '{b}',
  2: '{x}',
  3: '{y}',
  4: '{lb}',
  5: '{rb}',
  6: '{lt}',
  7: '{rt}',
  10: '{ls}',
  11: '{rs}',
};
export const padCap = (player: 0 | 1, a: Attack) => PAD_GLYPH[settings.pads[player][a][0]];

const NAMES: Record<string, string> = {
  ArrowUp: '↑',
  ArrowDown: '↓',
  ArrowLeft: '←',
  ArrowRight: '→',
  Semicolon: ';',
  Quote: "'",
  Comma: ',',
  Period: '.',
  Slash: '/',
  Backslash: '\\',
  Minus: '-',
  Equal: '=',
  BracketLeft: 'L BRACKET',
  BracketRight: 'R BRACKET',
  ShiftLeft: 'L SHIFT',
  ShiftRight: 'R SHIFT',
  Backspace: 'BKSP',
};
/** A key as it is drawn in a line of text. */
export const keyCap = (code: string) =>
  `[${
    NAMES[code] ??
    code
      .replace(/^(Key|Digit)/, '')
      .replace('Numpad', 'NUM ')
      .toUpperCase()
  }]`;

export type FightKeys = Record<Attack | 'u' | 'd', string>;
/** Buttons player i fights with. Someone with the whole keyboard can use either half, so they get two sets. */
export function fightKeys(game: Game, i: 0 | 1): FightKeys[] {
  // the CPU holds nothing, so show it with player 1's buttons
  if (game.mode !== '2p') i = 0;
  if (game.seats.padOf(game.mode, i) >= 0) {
    const b = (a: Attack) => padCap(i, a);
    return [{ lp: b('lp'), hp: b('hp'), lk: b('lk'), sp: b('sp'), su: b('su'), u: '{up}', d: '{down}' }];
  }
  const m = keysFor(game.seats, game.mode, i),
    cap = (codes: string[], n: number) => keyCap(codes[n]);
  return m.d.map((_, n) => ({
    lp: cap(m.b.lp, n),
    hp: cap(m.b.hp, n),
    lk: cap(m.b.lk, n),
    sp: cap(m.b.sp, n),
    su: cap(m.b.su, n),
    u: cap(m.u, n),
    d: cap(m.d, n),
  }));
}

/** The bar of button hints along the bottom of a menu. */
export function hints(c: C2, list: [string, string][], y = H - 34) {
  line(c, list.map(([b, s]) => `${b}  ${s}`).join('        '), W / 2, y, 30);
}
