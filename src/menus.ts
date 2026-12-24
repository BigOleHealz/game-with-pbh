// What each button does on each menu. How the menus look is in screens.ts.
import { clearQueue, DIR, motors, PAD, queueKey, queuePad, rumble, type Pad } from './input.ts';
import type { Game } from './main.ts';
import { ROSTER, type CharId } from './moves.ts';
import type { Mode, PadId } from './seats.ts';
import type { StageId } from './stages.ts';

/** What the cursor can sit on: a fighter, or the dice. */
export type Pick = CharId | 'random';
export type ArenaPick = StageId | 'random';
/** A menu page on top of the title or pause menu. */
export type Page = 'moves' | 'settings' | null;

const any = <T>(list: T[]) => list[Math.floor(Math.random() * list.length)];
/** Anyone but ch, at random. */
export function rival(ch: CharId): CharId {
  return any(ROSTER.filter((c) => c !== ch));
}

interface Item {
  name: string;
  go(pad?: PadId): void;
}
/** The list of choices on screen now, if it is that kind of screen. */
export function items(game: Game): Item[] {
  const home = { name: 'MAIN MENU', go: () => game.home() };
  if (game.page === 'settings')
    return [
      { name: `FLASHING EFFECTS:  ${game.calm ? 'REDUCED' : 'FULL'}`, go: () => (game.calm = !game.calm) },
      { name: `SOUND:  ${game.snd.muted ? 'OFF' : 'ON'}`, go: () => game.snd.toggle() },
      {
        name: `CONTROLLER RUMBLE:  ${motors.on ? 'ON' : 'OFF'}`,
        go: () => (motors.on = !motors.on),
      },
      { name: 'BACK', go: () => open(game, null) },
    ];
  if (game.page === 'moves') return [];
  if (game.screen === 'title')
    return [
      { name: 'FIGHT THE CPU', go: (pad) => choose(game, '1p', pad) },
      { name: 'TWO PLAYERS', go: (pad) => choose(game, '2p', pad) },
      { name: 'WATCH A SLAUGHTER', go: () => choose(game, 'demo') },
      { name: 'SETTINGS', go: () => open(game, 'settings') },
    ];
  if (game.screen !== 'fight') return [];
  if (game.paused)
    return [
      { name: 'RESUME', go: () => pause(game, false) },
      { name: 'MOVE LIST', go: () => open(game, 'moves') },
      { name: 'SETTINGS', go: () => open(game, 'settings') },
      { name: 'RESTART', go: () => game.again() },
      { name: 'QUIT', go: () => game.home() },
    ];
  if (game.sim.phase !== 'end') return [];
  return [
    { name: 'REMATCH', go: () => game.again() },
    { name: 'CHANGE FIGHTERS', go: () => reselect(game) },
    home,
  ];
}

/** Open a page, or go back to the menu under it with the cursor where it was. */
function open(game: Game, page: Page) {
  if (page) {
    game.under = game.menu;
    game.menu = 0;
  } else game.menu = game.under;
  game.page = page;
}
function pause(game: Game, on: boolean) {
  game.paused = on;
  game.page = null;
  game.menu = 0;
  clearQueue();
}
function choose(game: Game, mode: Mode, pad?: PadId) {
  game.mode = mode;
  reselect(game);
  if (mode === '1p') {
    game.seats.takeSolo(pad);
    game.pick[1] = 'random';
  } else if (game.pick[1] === 'random') game.pick[1] = ROSTER[1];
  if (mode === '2p') {
    game.seats.freeKeys();
    if (pad) join(game, pad);
  }
}
function reselect(game: Game) {
  game.locked = [false, false];
  game.screen = 'select';
}
/** Both fighters are chosen: on to the arena. */
function toArena(game: Game) {
  game.screen = 'arena';
  game.preview();
}
function fight(game: Game) {
  const [p, q] = game.pick,
    a = p === 'random' ? any(ROSTER) : p,
    b = q === 'random' ? rival(a) : q;
  game.begin(a, b, game.mode, game.arena === 'random' ? any(game.arenas) : game.arena);
}

/** Fighter select, and the same for any roster: up to four tiles a row, with the dice last. */
export function grid() {
  const cells: Pick[] = [...ROSTER, 'random'],
    rows = Math.ceil(cells.length / 4);
  return { cells, rows, cols: Math.ceil(cells.length / rows) };
}
function move(game: Game, i: 0 | 1, [dx, dy]: [number, number]) {
  const { cells, rows, cols } = grid(),
    n = cells.length,
    at = cells.indexOf(game.pick[i]),
    row = (Math.floor(at / cols) + dy + rows) % rows,
    to = dy ? Math.min(row * cols + (at % cols), n - 1) : (at + dx + n) % n;
  if (game.locked[i] || to === at) return;
  game.pick[i] = cells[to];
  game.snd.ui();
}
/** Which way each key moves the cursor. */
const STEP: Record<string, [number, number] | undefined> = {
  KeyA: [-1, 0],
  KeyD: [1, 0],
  KeyW: [0, -1],
  KeyS: [0, 1],
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};
/** Lock player i in, and move on once both are. */
function lock(game: Game, i: 0 | 1) {
  if (game.locked[i]) return;
  game.locked[i] = true;
  game.snd.ching();
  if (game.locked[0] && game.locked[1]) toArena(game);
}
/** Seat a controller, and shake it so that its owner knows which one it is. */
function join(game: Game, pad: PadId) {
  const i = game.seats.claim(pad);
  if (i < 0) return;
  game.lit[i] = 20;
  game.snd.ui();
  rumble(pad.index, 0.8, 200);
}

const PAD_KEY: Record<number, string> = {
  [DIR.l]: 'ArrowLeft',
  [DIR.r]: 'ArrowRight',
  [DIR.u]: 'ArrowUp',
  [DIR.d]: 'ArrowDown',
  [PAD.a]: 'Enter',
  [PAD.menu]: 'Space',
  [PAD.b]: 'Escape',
};

/** One controller press (button n), on whichever screen is up. */
export function padPress(game: Game, pad: Pad, n: number) {
  const { seats, mode } = game,
    button = n < DIR.l,
    asKey = PAD_KEY[n] ?? '';
  game.device = 'pad';
  if (game.screen === 'title' || (mode !== '2p' && game.screen !== 'fight')) {
    if (asKey) key(game, asKey, pad);
    return;
  }
  if (game.screen === 'select') {
    const i = seats.player('2p', pad.index);
    if (i === -1) {
      if (n === PAD.b) key(game, 'Escape', pad);
      else if (button) join(game, pad);
      return;
    }
    game.lit[i] = 20;
    const step = STEP[asKey];
    if (step) move(game, i, step);
    else if (n === PAD.a || n === PAD.menu) lock(game, i);
    else if (n === PAD.b) {
      if (game.locked[i]) game.locked[i] = false;
      else seats.duo[i] = null;
      game.snd.ui();
    }
    return;
  }
  if (mode !== 'demo' && seats.player(mode, pad.index) < 0) {
    // no seat: it can take a lost one, or player 1's in a solo fight started on the keyboard
    if (!button || game.screen !== 'fight') return;
    const back = game.missing().length > 0;
    if (mode === '2p') {
      if (back) join(game, pad);
      return;
    }
    if (!back && seats.solo !== 'keys') return;
    seats.takeSolo(pad);
    if (back) {
      rumble(pad.index, 0.8, 200);
      return;
    }
  }
  if (game.screen === 'fight' && game.paused) {
    if (game.missing().length) {
      if (n === PAD.view) key(game, 'Escape', pad);
      return;
    }
    // Menu always resumes. Someone mashing A or B as the pause hits must not pick anything.
    if (n === PAD.menu) pause(game, false);
    else if (asKey && game.pausedFor >= 500) key(game, asKey, pad);
  } else if (game.screen === 'arena' || game.sim.phase === 'end') {
    if (asKey) key(game, asKey, pad);
  } else if (n === PAD.menu) key(game, 'KeyP', pad);
  else if (mode !== 'demo') queuePad(n, seats.player(mode, pad.index) as 0 | 1, pad.at);
}

/** One key press, on whichever screen is up. Most controller presses arrive here as keys, with the pad. */
export function key(game: Game, k: string, pad?: PadId) {
  if (!pad) game.device = 'keys';
  if (k === 'KeyM') return game.snd.toggle();
  if (k === 'Backquote') {
    game.showInput = !game.showInput;
    return;
  }
  if (game.screen === 'select') return game.mode === '2p' ? duoKey(game, k) : soloKey(game, k, pad);
  if (game.screen === 'arena') return arenaKey(game, k, pad);
  if (game.screen === 'fight') {
    const over = game.sim.phase === 'end';
    if (game.missing().length && !over) {
      // the fight waits for the controller, or for its player to move to the keyboard. That takes a
      // key nobody mashes in a fight.
      if (k === 'Escape') game.home();
      else if (k === 'Enter' && !pad) game.seats.keysForLost(game.mode);
      return;
    }
    if (!game.paused && !over) {
      if (k === 'KeyP' || k === 'Escape') {
        pause(game, true);
        game.snd.ui();
      } else queueKey(k, game.seats, game.mode);
      return;
    }
    // whoever is still mashing when the winner is called must not skip past it
    if (over && game.sim.pt < 50) return;
    if (k === 'KeyP' && !over) return pause(game, false);
  }
  listKey(game, k, pad);
}

/** Title, pause, results and settings: a list to move up and down. */
function listKey(game: Game, k: string, pad?: PadId) {
  const list = items(game),
    step = STEP[k],
    ok = k === 'Enter' || k === 'Space';
  if (k === 'Escape' || (ok && game.page === 'moves')) {
    if (game.page) open(game, null);
    else if (game.screen === 'title') return;
    else if (game.paused) pause(game, false);
    else reselect(game);
  } else if (game.page === 'moves') {
    if (!step?.[0]) return;
    game.moveList = game.moveList ? 0 : 1;
  } else if (step?.[1]) game.menu = (game.menu + step[1] + list.length) % list.length;
  else if (ok || (step && game.page === 'settings' && game.menu < list.length - 1)) list[game.menu].go(pad);
  else return;
  game.snd.ui();
}

/** Fighter select for one person: yourself and then who to fight, or both when only watching. */
function soloKey(game: Game, k: string, pad?: PadId) {
  const i = game.locked[0] ? 1 : 0,
    step = STEP[k],
    now = k === 'Space';
  if (step) move(game, i, step);
  else if (now || k === 'Enter' || k === 'KeyF' || k === 'KeyJ') {
    if (game.mode === '1p') game.seats.takeSolo(pad);
    if (now) fight(game);
    else lock(game, i);
  } else if (k === 'Escape') {
    if (i) game.locked[0] = false;
    else game.home();
    game.snd.ui();
  }
}

/** Fighter select for two, for whoever is on the keyboard. */
function duoKey(game: Game, k: string) {
  const { seats } = game,
    ok = k === 'Enter' || k === 'Space',
    step = STEP[k];
  if (k === 'Escape') {
    const mine = ([0, 1] as const).filter((i) => seats.duo[i] === 'keys' && game.locked[i]);
    for (const i of mine) game.locked[i] = false;
    if (!mine.length) game.home();
    game.snd.ui();
    return;
  }
  if (ok && game.missing().length) {
    seats.keysForLost('2p');
    game.snd.ui();
    return;
  }
  // Enter works for a keyboard player facing a controller, who has the keyboard to themselves
  const alone = ok && seats.keySeat(0) === seats.keySeat(1),
    left = ['KeyA', 'KeyD', 'KeyW', 'KeyS', 'KeyF'].includes(k) || alone;
  if (!left && !step && k !== 'KeyJ') return;
  const i = seats.keySeat(left ? 0 : 1);
  if (i === -1) return;
  game.lit[i] = 20;
  if (seats.duo[i] !== 'keys') {
    seats.duo[i] = 'keys';
    game.snd.ui();
  } else if (step) move(game, i, step);
  else lock(game, i);
}

/** The arenas to choose from, with the dice last if there is a choice. */
export function arenaCells(game: Game): ArenaPick[] {
  return game.arenas.length > 1 ? [...game.arenas, 'random'] : game.arenas;
}
/** Left and right choose the arena, up and down switch its hazards on and off. */
function arenaKey(game: Game, k: string, pad?: PadId) {
  const cells = arenaCells(game),
    step = STEP[k];
  if (step?.[1]) {
    game.hazards = !game.hazards;
    game.preview();
    game.snd.ui();
  } else if (step) {
    if (cells.length < 2) return;
    const at = cells.indexOf(game.arena) + step[0];
    game.arena = cells[(at + cells.length) % cells.length];
    game.preview();
    game.snd.ui();
  } else if (['Enter', 'Space', 'KeyF', 'KeyJ'].includes(k)) {
    if (game.mode === '1p') game.seats.takeSolo(pad);
    fight(game);
  } else if (k === 'Escape') {
    reselect(game);
    game.snd.ui();
  }
}
