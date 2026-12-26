// How the menus look. What their buttons do is in menus.ts.
import { H, W } from './camera.ts';
import { FighterView } from './fighterView.ts';
import { fightKeys, hints, keyCap, line, menuKeys, padCap, type FightKeys } from './glyphs.ts';
import { drip, P_COL, text } from './hud.ts';
import type { Award } from './awards.ts';
import { endingOf, LINES_AT } from './endings.ts';
import { atTop, clock, foe } from './ladder.ts';
import type { Game } from './main.ts';
import { ACTION_NAMES, arenaCells, bindable, grid, items, type Pick } from './menus.ts';
import { CHARS, type CharId } from './moves.ts';
import { active, shotAt, SHOTS } from './posing.ts';
import { settings, type Attack } from './settings.ts';
import { STAGES } from './stages.ts';
import { VOICES } from './voices.ts';

type C2 = CanvasRenderingContext2D;

/** The choices of the current list, from y down. */
function list(game: Game, h: C2, y: number, gap = 56, size = 40, x = 640) {
  items(game).forEach(({ name }, i) => {
    const on = i === game.menu;
    text(h, name, x, y + i * gap, on ? size * 1.3 : size, on ? '#ffec3d' : '#fff', {
      al: 'center',
      ink: on ? '#a8002c' : '#0a0014',
    });
  });
}
function shade(h: C2, a: number) {
  h.fillStyle = `rgba(5,0,14,${a})`;
  h.fillRect(0, 0, W, H);
}

/** Middle of the menu on the title screen and its pages. The rest is for whoever is on show. */
const LEFT = 356;
/** Darkness for that menu. */
function column(h: C2) {
  const g = h.createLinearGradient(0, 0, 860, 0),
    low = h.createLinearGradient(0, 560, 0, H);
  g.addColorStop(0, 'rgba(5,0,14,.86)');
  g.addColorStop(0.6, 'rgba(5,0,14,.6)');
  g.addColorStop(1, 'rgba(5,0,14,0)');
  h.fillStyle = g;
  h.fillRect(0, 0, 860, H);
  low.addColorStop(0, 'rgba(5,0,14,0)');
  low.addColorStop(1, 'rgba(5,0,14,.9)');
  h.fillStyle = low;
  h.fillRect(0, 560, W, H - 560);
}

export function title(game: Game, h: C2) {
  if (game.page) return page(game, h);
  const k = menuKeys(game);
  column(h);
  drip(h, 'HEMOTRIP', LEFT, 190, 150, game.t);
  list(game, h, 348, 50, 34, LEFT);
  text(h, 'EXTREME CARTOON GORE, FLASHING LIGHTS', LEFT, 642, 22, '#e9c9ff', { al: 'center', skew: 0 });
  hints(h, [
    [k.move, 'CHOOSE'],
    ...(game.menu < 2 ? ([[k.side, 'DIFFICULTY']] as [string, string][]) : []),
    [k.ok, 'START'],
  ]);
}

const views = new Map<string, FighterView>();
/** A fighter's head and shoulders, for tiles and panels. `alt` is the second set of colours. */
function portrait(
  game: Game,
  h: C2,
  ch: CharId,
  alt: boolean,
  on: boolean,
  y: number,
  scale: number,
  face: number,
) {
  const id = ch + alt;
  let v = views.get(id);
  if (!v) views.set(id, (v = new FighterView(ch, alt)));
  v.time = game.t;
  v.expr = on ? 'rage' : 'cool';
  v.drawHead(h, 0, y, scale, 0, face);
  return v;
}
/** Backing colours for a portrait. */
function wall(h: C2, col: string, y0: number, y1: number) {
  const g = h.createLinearGradient(0, y0, 0, y1);
  g.addColorStop(0, col);
  g.addColorStop(1, '#12001f');
  h.fillStyle = g;
}
const glow = (ch: CharId, alt: boolean) => (views.get(ch + alt) ?? new FighterView(ch, alt)).pal.glow2;

export function select(game: Game, h: C2) {
  const { cells, rows, cols } = grid(),
    k = menuKeys(game),
    solo = game.mode !== '2p';
  // light behind the list and under the names. Whoever is on show stays clear of it
  const top = h.createLinearGradient(0, 0, 0, 150);
  top.addColorStop(0, 'rgba(5,0,14,.85)');
  top.addColorStop(1, 'rgba(5,0,14,0)');
  h.fillStyle = top;
  h.fillRect(0, 0, W, 150);
  const low = h.createLinearGradient(0, 470, 0, H);
  low.addColorStop(0, 'rgba(5,0,14,0)');
  low.addColorStop(0.45, 'rgba(5,0,14,.82)');
  low.addColorStop(1, 'rgba(5,0,14,.96)');
  h.fillStyle = low;
  h.fillRect(0, 470, W, H - 470);
  for (const i of [0, 1] as const) side(game, h, i);
  drip(
    h,
    game.mode === '1p' && game.locked[0] ? 'CHOOSE YOUR VICTIM' : 'CHOOSE YOUR BUTCHER',
    640,
    52,
    66,
    game.t,
  );
  const cw = Math.min(136, 420 / cols),
    ch = Math.min(136, 420 / rows);
  cells.forEach((p, n) => {
    const row = Math.floor(n / cols),
      inRow = Math.min(cols, cells.length - row * cols),
      x = 640 + ((n % cols) - (inRow - 1) / 2) * cw,
      y = 350 + (row - (rows - 1) / 2) * ch;
    tile(game, h, p, x, y, cw - 12, ch - 12);
  });
  if (solo)
    hints(h, [
      [k.side, 'CHOOSE'],
      [k.ok, game.climbing ? 'START CLIMBING' : 'LOCK IN'],
      ...(game.climbing ? [] : ([[k.go, 'FIGHT NOW']] as [string, string][])),
      [k.back, 'BACK'],
    ]);
  else {
    const pads = game.seats.duo.some((s) => s && s !== 'keys'),
      keys = game.seats.duo.includes('keys') || !pads;
    hints(h, [
      [pads && keys ? '{b} / [ESC]' : pads ? '{b}' : '[ESC]', 'BACK'],
      ...(pads ? [] : ([['{a}', 'JOIN WITH A CONTROLLER']] as [string, string][])),
    ]);
  }
}

function tile(game: Game, h: C2, p: Pick, x: number, y: number, w: number, t: number) {
  const on = ([0, 1] as const).filter((i) => active(game, i) && game.pick[i] === p),
    box = new Path2D();
  box.roundRect(-w / 2, -t / 2, w, t, 8);
  h.save();
  h.translate(x, y);
  h.save();
  h.clip(box);
  if (p === 'random') {
    wall(h, '#5b1fff', -t / 2, t / 2);
    h.fill(box);
    text(h, '?', 0, 4, t * 0.75, '#fff', { al: 'center' });
  } else {
    wall(h, glow(p, false), -t / 2, t / 2);
    h.fill(box);
    portrait(game, h, p, false, on.length > 0, t * 0.12, t / 85, x > 640 ? -1 : 1);
  }
  h.restore();
  h.lineWidth = 3;
  h.strokeStyle = 'rgba(255,255,255,.8)';
  h.stroke(box);
  // two cursors on one tile sit inside each other
  on.forEach((i, n) => {
    const m = on.length > 1 ? 5 - n * 9 : 3;
    h.strokeStyle = P_COL[i];
    h.lineWidth = 8;
    h.beginPath();
    h.roundRect(-w / 2 - m, -t / 2 - m, w + m * 2, t + m * 2, 10);
    h.stroke();
  });
  for (const i of on)
    text(h, who(game, i), i ? w / 2 - 6 : -w / 2 + 6, -t / 2 + 8, game.mode === 'demo' ? 26 : 32, P_COL[i], {
      al: i ? 'right' : 'left',
      skew: 0,
    });
  h.restore();
}
function who(game: Game, i: 0 | 1) {
  if (game.mode === 'demo') return `CPU ${i + 1}`;
  if (i && game.mode === '1p') return game.practicing ? 'DUMMY' : 'CPU';
  return `P${i + 1}`;
}

/** One side of fighter select: who that player has, under the fighter, and what to press. */
function side(game: Game, h: C2, i: 0 | 1) {
  const p = game.pick[i],
    climb = game.climbing && i === 1,
    here = climb || active(game, i),
    x = i ? W - 34 : 34,
    al = i ? 'right' : 'left',
    col = climb ? '#ff5a78' : P_COL[i],
    X = i ? W - 206 : 206;
  if (game.lit[i] > 0) game.lit[i]--;
  const name =
    i && game.mode === '1p' && !game.practicing ? `${settings.cpu.toUpperCase()} CPU` : who(game, i);
  text(h, name, x, 108, 44 + game.lit[i], here ? col : '#8b7f9c', { al });
  if (climb) {
    line(h, 'EVERYBODY ELSE', X, 560, 50, '#fff', { max: 380 });
    line(h, `STARTING ON ${settings.cpu.toUpperCase()}. IT GETS WORSE`, X, 602, 26, '#ffb3d0', { max: 370 });
    return;
  }
  if (here) {
    // a line in the player's colour, which fills up as they lock in
    h.fillStyle = col;
    h.globalAlpha = game.locked[i] ? 1 : 0.55;
    h.fillRect(X - 165, 520, 330, game.locked[i] ? 8 : 4);
    h.globalAlpha = 1;
    line(h, p === 'random' ? 'RANDOM' : CHARS[p].name, X, 560, 58, '#fff', { max: 380 });
    line(h, p === 'random' ? 'LEAVE IT TO FATE' : CHARS[p].title, X, 603, 27, '#ffb3d0', { max: 370 });
    if (game.locked[i])
      text(h, 'READY', X, 492, 60, '#fff', { al: 'center', ink: i ? '#006d7a' : '#c4002a' });
  }
  const s = say(game, i);
  if (s) line(h, s, X, here ? 644 : 380, 28, col, { max: here ? 370 : 300 });
}
/** What player i is holding and can press, or how to join. */
function say(game: Game, i: 0 | 1) {
  if (game.mode !== '2p') return '';
  const s = game.seats.duo[i],
    f = keyCap(settings.keys[i].lp[0]),
    ready = game.locked[i];
  if (!s) return `{a} OR ${f}  JOIN`;
  if (s === 'keys') {
    const both = game.seats.keySeat(i ? 0 : 1) === i;
    return `KEYBOARD    ${ready ? '[ESC]  UNDO' : `${both ? '[ENTER]' : f}  LOCK IN`}`;
  }
  if (s.lost) return 'LOST! PRESS {a} OR [ENTER]';
  return `PAD ${s.pad + 1}    ${ready ? '{b}  UNDO' : '{a}  LOCK IN'}`;
}

/** The arena itself is on screen behind this, with the chosen fighters already at it. */
export function arena(game: Game, h: C2) {
  const k = menuKeys(game),
    g = h.createLinearGradient(0, 0, 0, H),
    cells = arenaCells(game),
    n = cells.indexOf(game.arena);
  g.addColorStop(0, 'rgba(5,0,14,.7)');
  g.addColorStop(0.3, 'rgba(5,0,14,0)');
  g.addColorStop(0.6, 'rgba(5,0,14,0)');
  g.addColorStop(1, 'rgba(5,0,14,.92)');
  h.fillStyle = g;
  h.fillRect(0, 0, W, H);
  if (game.arena === 'random') shade(h, 0.6);
  drip(h, 'CHOOSE THE KILLING FLOOR', 640, 62, 74, game.t);
  if (game.arena === 'random') text(h, '?', 640, 330, 330, '#fff', { al: 'center', ink: '#5b1fff' });
  text(h, game.arena === 'random' ? 'RANDOM' : STAGES[game.arena].name, 640, 560, 86, '#ffec3d', {
    al: 'center',
    ink: '#a8002c',
  });
  if (cells.length > 1)
    cells.forEach((_, i) => {
      h.fillStyle = i === n ? '#ffec3d' : 'rgba(255,255,255,.5)';
      h.beginPath();
      h.arc(640 + (i - (cells.length - 1) / 2) * 34, 492, i === n ? 9 : 6, 0, 7);
      h.fill();
    });
  text(h, `HAZARDS:  ${game.hazards ? 'ON' : 'OFF'}`, 640, 626, 40, game.hazards ? '#ff5a78' : '#b9a9c9', {
    al: 'center',
  });
  hints(h, [
    ...(cells.length > 1 ? ([[k.side, 'CHOOSE']] as [string, string][]) : []),
    [k.move, 'HAZARDS'],
    [k.ok, 'FIGHT'],
    [k.back, 'BACK'],
  ]);
}

/** Before the first round: a name beside each fighter as they come up. The camera does the rest. */
export function versus(game: Game, h: C2) {
  const { n, cast } = game.bill!,
    i = shotAt(n);
  if (i === 2) return;
  const t = n - SHOTS[i],
    C = CHARS[cast[i]],
    side = i ? -1 : 1,
    // it shoots in, and then drifts
    k = Math.min(1, t / 9) ** 0.5,
    x = 640 + side * (300 + (1 - k) * 520 - t * 0.25),
    g = h.createLinearGradient(i ? 760 : 520, 0, i ? 0 : W, 0);
  g.addColorStop(0, 'rgba(5,0,14,0)');
  g.addColorStop(1, 'rgba(5,0,14,.7)');
  h.fillStyle = g;
  h.fillRect(0, 0, W, H);
  h.globalAlpha = k;
  text(h, who(game, i), x, 420, 40, P_COL[i], { al: 'center' });
  drip(h, C.name, x, 494, 108, t * 1.5, undefined, 560);
  line(h, C.title, x, 612, 34, '#ffb3d0', { max: 540 });
  h.globalAlpha = 1;
}

/** Between two fights: how far up you are, and who is next. The two of you are standing there behind this. */
/** A bone from one place to another, with a knuckle at each end. */
function bone(h: C2, x0: number, y0: number, x1: number, y1: number, r: number) {
  const l = Math.hypot(x1 - x0, y1 - y0),
    g = h.createLinearGradient(0, -r * 1.5, 0, r * 1.5);
  for (const [at, col] of [
    [0, '#fff3d6'],
    [0.35, '#d9c39a'],
    [0.75, '#7d5f45'],
    [1, '#2f1a1c'],
  ] as const)
    g.addColorStop(at, col);
  h.save();
  h.translate(x0, y0);
  h.rotate(Math.atan2(y1 - y0, x1 - x0));
  h.beginPath();
  h.moveTo(r, -r * 0.8);
  h.quadraticCurveTo(l / 2, -r * 0.35, l - r, -r * 0.8);
  for (const s of [-1, 1]) h.arc(l - r * 0.4, s * r * 0.8, r, s < 0 ? -2.4 : -0.6, s < 0 ? 0.6 : 2.4);
  h.lineTo(l - r, r * 0.8);
  h.quadraticCurveTo(l / 2, r * 0.35, r, r * 0.8);
  for (const s of [1, -1]) h.arc(r * 0.4, s * r * 0.8, r, s > 0 ? 0.7 : 2.5, s > 0 ? 3.7 : 5.5);
  h.closePath();
  h.shadowColor = 'rgba(0,0,0,.8)';
  h.shadowBlur = 10;
  h.shadowOffsetY = 4;
  h.fillStyle = g;
  h.fill();
  h.restore();
}

export function ladder(game: Game, h: C2) {
  const run = game.run!,
    k = menuKeys(game),
    next = foe(run),
    C = CHARS[next],
    top = run.foes.length - 1,
    X = 130,
    // the words go between the ladder and whoever is waiting
    M = 500,
    y = (i: number) => 572 - i * 148,
    g = h.createLinearGradient(0, 0, W, 0);
  g.addColorStop(0, 'rgba(5,0,14,.92)');
  g.addColorStop(0.4, 'rgba(5,0,14,.55)');
  g.addColorStop(0.62, 'rgba(5,0,14,0)');
  h.fillStyle = g;
  h.fillRect(0, 0, W, H);
  const low = h.createLinearGradient(0, 560, 0, H);
  low.addColorStop(0, 'rgba(5,0,14,0)');
  low.addColorStop(1, 'rgba(5,0,14,.8)');
  h.fillStyle = low;
  h.fillRect(0, 560, W, H - 560);
  // the ladder itself, made out of whoever was lying around
  for (const s of [-1, 1])
    for (let i = 0; i <= top; i++) bone(h, X + s * 84, y(i) + 84, X + s * 84, y(i) - 64, 9);
  for (let i = 0; i <= top; i++) bone(h, X - 92, y(i) + 74, X + 92, y(i) + 74, 7);
  run.foes.forEach((ch, i) => {
    const here = i === run.at,
      hidden = i === top && !here,
      dead = i < run.at,
      s = here ? 1.24 + Math.sin(game.t * 0.09) * 0.02 : 1.08,
      box = new Path2D();
    box.roundRect(-52, -50, 104, 100, 8);
    h.save();
    h.translate(X, y(i));
    h.scale(s, s);
    h.save();
    h.clip(box);
    wall(h, hidden ? '#5b1fff' : dead ? '#4a0016' : glow(ch, ch === run.you), -50, 50);
    h.fill(box);
    if (hidden) text(h, '?', 0, 4, 78, '#fff', { al: 'center' });
    else portrait(game, h, ch, ch === run.you, here, 14, 1.05, -1);
    if (dead) {
      h.fillStyle = 'rgba(40,0,12,.6)';
      h.fill(box);
      h.strokeStyle = '#ff1f3d';
      h.lineWidth = 13;
      h.beginPath();
      h.moveTo(-36, -34);
      h.lineTo(36, 34);
      h.moveTo(36, -34);
      h.lineTo(-36, 34);
      h.stroke();
    }
    h.restore();
    h.lineWidth = here ? 8 : 4;
    h.strokeStyle = here ? '#ffec3d' : 'rgba(255,255,255,.7)';
    h.stroke(box);
    h.restore();
  });
  const boss = atTop(run);
  text(h, boss ? 'FINAL FIGHT' : `FIGHT ${run.at + 1} OF ${top + 1}`, M, 196, 40, '#ffec3d', {
    al: 'center',
  });
  drip(h, C.name, M, 312, 116, game.t, undefined, 470);
  line(h, C.title, M, 432, 34, '#ffb3d0', { max: 520 });
  line(h, `“${VOICES[next].lines[0].text.toUpperCase()}”`, M, 488, 38, '#fff', { max: 520 });
  line(
    h,
    [
      STAGES[game.stageId].name,
      clock(run.ticks),
      ...(run.deaths ? [`YOU DIED ${run.deaths === 1 ? 'ONCE' : `${run.deaths} TIMES`}`] : []),
    ].join('     '),
    M,
    540,
    24,
    '#8ff4ff',
    { max: 520 },
  );
  hints(h, [
    [k.ok, 'FIGHT'],
    [k.back, game.sure ? 'AGAIN TO GIVE UP' : 'GIVE UP'],
  ]);
}

/** What became of them, one line at a time, over the scene itself. */
export function ending(game: Game, h: C2) {
  const { n, lines } = game.tale,
    run = game.run!,
    said = endingOf(run.you).lines,
    k = menuKeys(game),
    g = h.createLinearGradient(0, 0, 0, H),
    // the heading makes way for the story, and is back once there is all of it to see
    after = LINES_AT[2] + 100,
    head = Math.max(0, Math.min(1, n > after - 20 ? (n - after) / 20 : (LINES_AT[1] - 60 - n) / 20));
  g.addColorStop(0, `rgba(5,0,14,${0.75 * head})`);
  g.addColorStop(0.22, 'rgba(5,0,14,0)');
  g.addColorStop(0.66, 'rgba(5,0,14,0)');
  g.addColorStop(0.84, 'rgba(5,0,14,.9)');
  h.fillStyle = g;
  h.fillRect(0, 0, W, H);
  h.globalAlpha = head;
  if (head) drip(h, `${CHARS[run.you].name} WINS EVERYTHING`, 640, 66, 78, n);
  h.globalAlpha = 1;
  if (lines) line(h, said[lines - 1], 640, 598, 42, '#fff', { max: 1180 });
  if (lines === said.length)
    line(
      h,
      `${run.level.toUpperCase()} LADDER     ${clock(run.ticks)}     ${run.deaths ? `DIED ${run.deaths === 1 ? 'ONCE' : `${run.deaths} TIMES`}` : 'NEVER DIED'}`,
      640,
      640,
      26,
      '#ffec3d',
    );
  hints(h, [[k.ok, lines === said.length ? 'THE END' : 'GO ON']]);
}

/** When each prize goes up on the results screen. */
export const PRIZE_AT = [64, 88, 112];
/** The prizes, as tags for a toe: each player's on their own side, and a guest's wherever there is room. */
function prizes(game: Game, h: C2) {
  const { pt } = game.sim;
  game.prizes.forEach((p, i) => {
    const side = i % 2,
      k = Math.min(1, Math.max(0, (pt - PRIZE_AT[i] + 5) / 5));
    if (!k) return;
    h.save();
    h.globalAlpha = k;
    h.translate(SIDE + (side ? 156 : -156), 262 + (i >> 1) * 128);
    // it swings from its nail
    h.rotate(
      (side ? 1 : -1) * 0.035 + Math.sin(pt * 0.05 + i * 2) * 0.012 + 0.2 * Math.exp((PRIZE_AT[i] - pt) / 9),
    );
    h.scale(2 - k, 2 - k);
    tag(game, h, p, i);
    h.restore();
  });
}
function tag(game: Game, h: C2, { who: by, title, why }: Award, i: number) {
  const box = new Path2D('M-150,-46 L-130,-58 L130,-58 L150,-46 L150,58 L-150,58 Z');
  h.shadowColor = 'rgba(0,0,0,.6)';
  h.shadowBlur = 14;
  h.shadowOffsetY = 6;
  h.fillStyle = '#ecdfc0';
  h.fill(box);
  h.shadowColor = 'transparent';
  h.save();
  h.clip(box);
  // somebody handled it with wet hands
  h.fillStyle = 'rgba(150,0,28,.82)';
  const x = i % 2 ? -128 : 126;
  for (const [dx, dy, r] of [
    [0, 46, 25],
    [i % 2 ? 26 : -26, 58, 17],
    [i % 2 ? -14 : 14, 20, 9],
    [i % 2 ? 44 : -44, 50, 5],
  ]) {
    h.beginPath();
    h.arc(x + dx, dy, r, 0, 7);
    h.fill();
  }
  h.restore();
  h.strokeStyle = '#5a3a22';
  h.lineWidth = 3;
  h.stroke(box);
  h.fillStyle = '#8b93a5';
  h.beginPath();
  h.arc(0, -47, 5, 0, 7);
  h.fill();
  h.stroke();
  line(h, by === null ? 'SPECIAL MENTION' : who(game, by), 0, -26, 22, by === null ? '#ffb3d0' : P_COL[by]);
  line(h, title, 0, 4, 30, '#ff2a4d', { max: 276 });
  line(h, why.toUpperCase(), 0, 35, 21, '#fff', { max: 272 });
}

/** The middle of the column of text on the results screen. The rest belongs to the winner. */
const SIDE = 334;
export function results(game: Game, h: C2) {
  const s = game.sim,
    w = s.f[s.winner],
    k = menuKeys(game);
  h.save();
  h.globalAlpha = Math.min(1, s.pt / 20);
  const g = h.createLinearGradient(0, 0, 760, 0);
  g.addColorStop(0, 'rgba(5,0,14,.82)');
  g.addColorStop(0.55, 'rgba(5,0,14,.6)');
  g.addColorStop(1, 'rgba(5,0,14,0)');
  h.fillStyle = g;
  h.fillRect(0, 0, 760, H);
  drip(h, `${CHARS[w.ch].name} FEASTS`, SIDE, 108, 84, s.pt, undefined, 560);
  if (w.hp >= 100) text(h, 'UNTOUCHED', SIDE, 172, 42, '#ffec3d', { al: 'center' });
  prizes(game, h);
  // the choices show up once they work
  h.globalAlpha = Math.max(0, Math.min(1, (s.pt - 40) / 10));
  list(game, h, 646 - items(game).length * 52, 52, 40, SIDE);
  hints(h, [
    [k.move, 'CHOOSE'],
    [k.ok, 'SELECT'],
  ]);
  h.restore();
}

export function pauseMenu(game: Game, h: C2) {
  shade(h, 0.74);
  const gone = game.missing(),
    k = menuKeys(game);
  if (gone.length) {
    const i = gone[0];
    drip(h, 'CONTROLLER LOST', 640, 190, 110, 70);
    line(
      h,
      game.mode === '1p' ? 'RECONNECT YOUR CONTROLLER' : `PLAYER ${i + 1}, RECONNECT YOUR CONTROLLER`,
      640,
      350,
      54,
      P_COL[i],
    );
    line(h, 'THEN PRESS ANY BUTTON ON IT', 640, 420, 38);
    if (gone.length > 1) line(h, 'PLAYER 2 GOES NEXT', 640, 480, 32, P_COL[1]);
    line(h, 'NO CONTROLLER?  [ENTER]  PLAY ON THE KEYBOARD', 640, 560, 32, '#8ff4ff');
    hints(h, [['[ESC] / {view}', 'QUIT TO TITLE']]);
    return;
  }
  if (game.page) return page(game, h);
  drip(h, game.practicing ? 'TRAINING' : 'PAUSED', 640, 130, 120, game.pausedFor / 16);
  // practice has more to choose from
  if (game.practicing) list(game, h, 236, 52, 32);
  else list(game, h, 280, 68);
  hints(h, [
    [k.move, 'CHOOSE'],
    [k.ok, 'SELECT'],
    [game.device === 'pad' ? '{menu}' : '[P]', 'RESUME'],
  ]);
}

/** Settings and the pages under it, or the move list. */
function page(game: Game, h: C2) {
  const k = menuKeys(game);
  if (game.page === 'moves') return moves(game, h);
  const home = game.screen === 'title',
    x = home ? LEFT : 640;
  if (game.page === 'binds') {
    if (home) shade(h, 0.74);
    return binds(game, h);
  }
  if (home) column(h);
  const name = game.page === 'sound' ? 'SOUND' : game.page === 'controls' ? 'CONTROLS' : 'SETTINGS';
  drip(h, name, x, 100, 100, 70);
  if (game.page === 'settings') list(game, h, 215, 58, 36, x);
  else list(game, h, 250, 68, 40, x);
  hints(h, [
    [k.move, 'CHOOSE'],
    ...(game.page === 'controls' ? [] : ([[k.side, 'ADJUST']] as [string, string][])),
    [k.ok, 'SELECT'],
    [k.back, 'BACK'],
  ]);
}

/** One player's keys or buttons. */
function binds(game: Game, h: C2) {
  const { player, pad } = game.binds,
    k = menuKeys(game),
    actions = bindable(game);
  drip(h, `PLAYER ${player + 1} ${pad ? 'CONTROLLER' : 'KEYBOARD'}`, 640, 80, 70, 70);
  items(game).forEach(({ name }, i) => {
    const on = i === game.menu,
      a = actions[i],
      y = 165 + i * 45,
      col = on ? '#ffec3d' : '#fff';
    if (!a) return line(h, on ? `▶  ${name}  ◀` : name, 640, y + 8, on ? 40 : 34, col);
    const now = pad ? padCap(player, a as Attack) : keyCap(settings.keys[player][a][0]);
    line(h, on ? `▶  ${ACTION_NAMES[a]}` : ACTION_NAMES[a], 600, y, on ? 36 : 30, col, { al: 'right' });
    line(h, on && game.binding ? (pad ? 'PRESS A BUTTON' : 'PRESS A KEY') : now, 680, y, 32, col, {
      al: 'left',
    });
  });
  if (game.binding) hints(h, [[pad ? '{menu} / [ESC]' : game.device === 'pad' ? '{b}' : '[ESC]', 'CANCEL']]);
  else {
    if (pad) line(h, 'MOVING IS ALWAYS THE STICK AND D-PAD', 640, 645, 24, '#8ff4ff');
    hints(h, [
      [k.move, 'CHOOSE'],
      [k.ok, 'CHANGE'],
      [k.back, 'BACK'],
    ]);
  }
}

function moves(game: Game, h: C2) {
  const i = game.moveList,
    { ch } = game.sim.f[i],
    C = CHARS[ch],
    sets = fightKeys(game, i),
    k = menuKeys(game),
    /** The same move on each half of the keyboard. */
    on = (f: (m: FightKeys) => string) => sets.map(f).join('  or  '),
    feast = game.sim.arena.def.finisher,
    shared: [string, string][] = [
      [`LIGHT: ${C.moves.lp.name}`, on((m) => m.lp)],
      [`HEAVY: ${C.moves.hp.name}`, on((m) => m.hp)],
      [`KICK: ${C.moves.lk.name}`, on((m) => m.lk)],
      [`LOW LIGHT: ${C.moves.cl.name}`, on((m) => `${m.d} + ${m.lp}`)],
      [`LAUNCHER: ${C.moves.chp.name}`, on((m) => `${m.d} + ${m.hp}`)],
      [`SWEEP: ${C.moves.clk.name}`, on((m) => `${m.d} + ${m.lk}`)],
      ['AIR LIGHT, KICK, HEAVY', on((m) => `${m.u}, THEN ${m.lp}  ${m.lk}  ${m.hp}`)],
      ['THROW, OR ESCAPE ONE', on((m) => `${m.lp} + ${m.lk}`)],
      ['BACK THROW', on((m) => `BACK + ${m.lp} + ${m.lk}`)],
      ['LIFT SOMETHING, THEN SMASH IT', `${on((m) => `${m.lp} + ${m.hp}`)}, THEN ANY ATTACK`],
      ['PULL OUT WHAT IS STUCK IN YOU', on((m) => `${m.lp} + ${m.hp}`)],
      ['BREAK OUT OF A COMBO', `HALF THE METER, ${on((m) => `${m.lp} + ${m.lk}`)}`],
      ['BLOCK', 'HOLD BACK'],
      ['PARRY', 'PRESS BACK JUST BEFORE THE HIT'],
      ['ROLL AS YOU GET UP', 'HOLD FORWARD OR BACK'],
      ['DASH', 'DOUBLE TAP LEFT OR RIGHT'],
    ],
    own: [string, string][] = [
      [C.moves.sp.name!, on((m) => m.sp)],
      [C.moves.fsp.name!, on((m) => `FORWARD + ${m.sp}`)],
      [C.moves.dsp.name!, on((m) => `${m.d} + ${m.sp}`)],
      [C.moves.bsp.name!, on((m) => `BACK + ${m.sp}`)],
      ['POWERED-UP SPECIAL', `A THIRD OF THE METER, ${on((m) => `${m.hp} + ${m.sp}`)}`],
      [`ULTRA: ${C.ultra.name}`, `FULL METER, ${on((m) => m.su)}`],
    ],
    // all of these are for END THEM, up close
    ends: [string, string][] = [
      [C.finisher.name, on((m) => m.hp)],
      [C.endings.second.name, on((m) => m.lk)],
      [settings.found.includes(ch) ? C.endings.secret.name : '? ? ?', on((m) => `${m.d} + ${m.lk}`)],
      ...(feast ? ([[feast.name, on((m) => `${m.lp} + ${m.lk}`)]] as [string, string][]) : []),
    ],
    TOP = 168,
    STEP = 29,
    column = (rows: [string, string][], x: number, y: number, col: string) =>
      rows.forEach(([name, s], n) => {
        line(h, name, x, y + n * STEP, 24, col, { al: 'right', max: 285 });
        line(h, s, x + 18, y + n * STEP, 22, '#fff', { al: 'left', max: 300 });
      });
  drip(h, C.name, 640, 62, 74, 70);
  line(h, `◀   ${who(game, i)}   ▶`, 640, 122, 32, P_COL[i]);
  column(shared, 312, TOP, '#ff7a94');
  column(own, 940, TOP, '#36f0ff');
  line(h, 'FINISHERS: AT END THEM, GET CLOSE AND PRESS', 950, TOP + own.length * STEP + 12, 23, '#ffec3d');
  column(ends, 940, TOP + (own.length + 1) * STEP + 14, '#ffec3d');
  line(h, `${C.trait.name}:  ${C.trait.tip}`, 640, 644, 23, '#36f0ff', { max: 1200 });
  hints(h, [
    [k.side, 'OTHER FIGHTER'],
    [k.back, 'BACK'],
  ]);
}
