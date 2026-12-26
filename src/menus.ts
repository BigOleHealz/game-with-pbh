// What each button does on each menu. How the menus look is in screens.ts.
import { clearQueue, DIR, PAD, queueKey, queuePad, rumble, type Pad } from './input.ts';
import { atTop, climb, lost, won } from './ladder.ts';
import type { Game } from './main.ts';
import { ROSTER, type CharId } from './moves.ts';
import type { Mode, PadId } from './seats.ts';
import type { StageId } from './stages.ts';
import {
  ACTIONS,
  ATTACKS,
  bindKey,
  bindPad,
  CHANNELS,
  DIFFICULTIES,
  LEVELS,
  MAX_VOLUME,
  QUALITIES,
  reset,
  save,
  settings,
  type Action,
  type Attack,
} from './settings.ts';
import { CHALLENGES, DUMMIES } from './training.ts';

/** What the cursor can sit on: a fighter, or the dice. */
export type Pick = CharId | 'random';
export type ArenaPick = StageId | 'random';
/** A menu page on top of the title or pause menu. */
export type Page = 'moves' | 'settings' | 'sound' | 'controls' | 'binds' | null;
/** Where BACK goes from each page. */
const PARENT = {
  moves: null,
  settings: null,
  sound: 'settings',
  controls: 'settings',
  binds: 'controls',
} as const;
export const ACTION_NAMES: Record<Action, string> = {
  l: 'LEFT',
  r: 'RIGHT',
  u: 'JUMP',
  d: 'CROUCH',
  lp: 'LIGHT',
  hp: 'HEAVY',
  lk: 'KICK',
  sp: 'SPECIAL',
  su: 'ULTRA',
};

const any = <T>(list: T[]) => list[Math.floor(Math.random() * list.length)];
/** Anyone but ch, at random. */
export function rival(ch: CharId): CharId {
  return any(ROSTER.filter((c) => c !== ch));
}

interface Item {
  name: string;
  go(pad?: PadId): void;
  /** Left and right change the choice, for lines that hold one. */
  turn?(by: number): void;
}
/** The list of choices on screen now, if it is that kind of screen. */
export function items(game: Game): Item[] {
  const home = { name: 'MAIN MENU', go: () => game.home() };
  if (game.page === 'settings') return settingItems(game);
  if (game.page === 'sound') return soundItems(game);
  if (game.page === 'controls') return controlItems(game);
  if (game.page === 'binds') return bindItems(game);
  if (game.page === 'moves') return [];
  if (game.screen === 'title')
    return [
      cpuFight(game),
      ladderLine(game),
      { name: 'TWO PLAYERS', go: (pad) => choose(game, '2p', pad) },
      { name: 'WATCH A SLAUGHTER', go: () => choose(game, 'demo') },
      { name: 'TRAINING', go: (pad) => choose(game, '1p', pad, true) },
      { name: 'SETTINGS', go: () => open(game, 'settings') },
    ];
  if (game.screen !== 'fight') return [];
  if (game.paused && game.practicing) return practiceItems(game);
  if (game.paused)
    return [
      { name: 'RESUME', go: () => pause(game, false) },
      ...(game.sim.phase === 'finisher'
        ? [
            {
              name: 'SKIP FINISHER',
              go: () => {
                pause(game, false);
                game.skip();
              },
            },
          ]
        : []),
      { name: 'MOVE LIST', go: () => open(game, 'moves') },
      { name: 'SETTINGS', go: () => open(game, 'settings') },
      { name: 'RESTART', go: () => game.again() },
      { name: 'QUIT', go: () => game.home() },
    ];
  if (game.sim.phase !== 'end') return [];
  const { run } = game;
  if (run && game.sim.winner === 0)
    return [
      atTop(run)
        ? { name: 'CLAIM YOUR REWARD', go: () => game.toEnding() }
        : {
            name: 'NEXT VICTIM',
            go: () => {
              won(run);
              game.toLadder();
            },
          },
      home,
    ];
  if (run)
    return [
      {
        name: 'TRY AGAIN',
        go: () => {
          lost(run);
          game.climb();
        },
      },
      home,
    ];
  return [
    { name: 'REMATCH', go: () => game.again() },
    { name: 'CHANGE FIGHTERS', go: () => reselect(game) },
    home,
  ];
}

/** The pause menu of a practice fight, where the dummy and the challenges are set. */
function practiceItems(game: Game): Item[] {
  const t = game.training,
    you = game.sim.f[0].ch;
  return [
    { name: 'RESUME', go: () => pause(game, false) },
    {
      name: 'RESET POSITIONS',
      go: () => {
        game.resetPractice();
        pause(game, false);
      },
    },
    option('DUMMY', DUMMIES, t.dummy, (v) => (t.dummy = v)),
    option(
      'COMBO CHALLENGE',
      CHALLENGES,
      t.challenge,
      (v) => {
        t.challenge = v;
        t.clear();
      },
      (v) => (t.cleared.has(`${you} ${v}`) ? `${v} ✓` : v),
    ),
    option(
      'HITBOXES AND FRAMES',
      [false, true],
      t.boxes,
      (v) => (t.boxes = v),
      (v) => (v ? 'on' : 'off'),
    ),
    { name: 'MOVE LIST', go: () => open(game, 'moves') },
    { name: 'SETTINGS', go: () => open(game, 'settings') },
    { name: 'QUIT', go: () => game.home() },
  ];
}

/** A solo fight. Left and right on the line set how hard the CPU is. */
function cpuFight(game: Game): Item {
  const level = option('', DIFFICULTIES, settings.cpu, (v) => (settings.cpu = v));
  return {
    name: `FIGHT THE CPU  ◀ ${settings.cpu.toUpperCase()} ▶`,
    go: (pad) => choose(game, '1p', pad),
    turn: level.turn,
  };
}

/** Fight after fight, up to the boss. It starts from the same difficulty as the line above. */
function ladderLine(game: Game): Item {
  return {
    ...cpuFight(game),
    name: `ARCADE LADDER  ◀ ${settings.cpu.toUpperCase()} ▶`,
    go: (pad) => {
      choose(game, '1p', pad);
      game.climbing = true;
    },
  };
}

/** A line that steps through a list of values. Choosing it wraps round; left and right stop at the ends. */
function option<T>(
  label: string,
  values: readonly T[],
  now: T,
  set: (v: T) => void,
  show: (v: T) => string = String,
): Item {
  const at = values.indexOf(now),
    to = (n: number) => {
      set(values[n]);
      save();
    };
  return {
    name: `${label}:  ${show(now).toUpperCase()}`,
    go: () => to((at + 1) % values.length),
    turn: (by) => {
      const n = Math.max(0, Math.min(values.length - 1, at + by));
      if (n !== at) to(n);
    },
  };
}
const back = (game: Game): Item => ({ name: 'BACK', go: () => close(game) });

function settingItems(game: Game): Item[] {
  return [
    option(
      'FLASHING EFFECTS',
      [false, true],
      game.calm,
      (v) => (settings.calm = v),
      (v) => (v ? 'reduced' : 'full'),
    ),
    option('SCREEN SHAKE', LEVELS, settings.shake, (v) => (settings.shake = v)),
    option('RUMBLE', LEVELS, settings.rumble, (v) => (settings.rumble = v)),
    option('GRAPHICS', QUALITIES, settings.quality, (v) => {
      settings.quality = v;
      game.setQuality();
    }),
    { name: 'SOUND', go: () => open(game, 'sound') },
    { name: 'CONTROLS', go: () => open(game, 'controls') },
    {
      name: game.sure ? 'CHOOSE AGAIN TO RESET EVERYTHING' : 'RESET TO DEFAULTS',
      go: () => {
        if (game.sure) {
          reset();
          game.snd.level();
          game.setQuality();
        }
        game.sure = !game.sure;
      },
    },
    back(game),
  ];
}
const STEPS = Array.from({ length: MAX_VOLUME + 1 }, (_, n) => n);
function soundItems(game: Game): Item[] {
  return [
    ...CHANNELS.map((c) =>
      option(`${c.toUpperCase()} VOLUME`, STEPS, settings.volume[c], (v) => {
        settings.volume[c] = v;
        game.snd.level();
        if (c === 'voices') game.speaker.call('fight'); // so that you can hear how loud it is
      }),
    ),
    option(
      'SOUND',
      [false, true],
      !settings.muted,
      () => game.snd.toggle(),
      (v) => (v ? 'on' : 'off'),
    ),
    back(game),
  ];
}
function controlItems(game: Game): Item[] {
  const of = (player: 0 | 1, pad: boolean): Item => ({
    name: `PLAYER ${player + 1}  ${pad ? 'CONTROLLER' : 'KEYBOARD'}`,
    go: () => {
      game.binds = { player, pad };
      open(game, 'binds');
    },
  });
  return [of(0, false), of(0, true), of(1, false), of(1, true), back(game)];
}
/** One line for each thing that can be moved. The screen adds what it is on now. */
export function bindable(game: Game): readonly Action[] {
  return game.binds.pad ? ATTACKS : ACTIONS;
}
function bindItems(game: Game): Item[] {
  return [
    ...bindable(game).map((a) => ({ name: ACTION_NAMES[a], go: () => (game.binding = a) })),
    back(game),
  ];
}
/** The next key or button after choosing an action goes on it. */
function bound(game: Game, ok: boolean) {
  if (!ok) return;
  game.binding = null;
  game.snd.ching();
}
function cancel(game: Game) {
  game.binding = null;
  game.snd.ui();
}

/** Open a page on top of the menu that is up. */
function open(game: Game, page: NonNullable<Page>) {
  game.under.push(game.menu);
  game.menu = 0;
  game.page = page;
}
/** Back to the page below, with the cursor where it was. */
function close(game: Game) {
  if (!game.page) return;
  game.page = PARENT[game.page];
  game.menu = game.under.pop() ?? 0;
  game.sure = false;
}
/** Drop every page, for a fresh menu. */
export function closeAll(game: Game) {
  game.page = null;
  game.binding = null;
  game.sure = false;
  game.under = [];
  game.menu = 0;
}
function pause(game: Game, on: boolean) {
  game.paused = on;
  closeAll(game);
  game.menu = 0;
  clearQueue();
}
function choose(game: Game, mode: Mode, pad?: PadId, practice = false) {
  game.mode = mode;
  game.practicing = practice;
  game.climbing = false;
  game.run = null;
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
  game.lineUp();
}
/** Both fighters are chosen: on to the arena. */
function toArena(game: Game) {
  game.screen = 'arena';
  game.preview();
}
/** You are chosen, and everyone else is on the way up. */
function toLadder(game: Game) {
  const [p] = game.pick;
  game.run = climb(p === 'random' ? any(ROSTER) : p, ROSTER, settings.cpu);
  game.toLadder();
}
function fight(game: Game, now = false) {
  const [p, q] = game.pick,
    a = p === 'random' ? any(ROSTER) : p,
    b = q === 'random' ? rival(a) : q;
  const stage = game.arena === 'random' ? any(game.arenas) : game.arena;
  // whoever is in a hurry, or only practising, skips the introductions
  if (now || game.practicing) game.begin(a, b, game.mode, stage);
  else game.present(a, b, game.mode, stage);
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
  if (game.binding) {
    // Menu and View back out, and so does B while it is a keyboard that is being changed
    if (n === PAD.menu || n === PAD.view || (!game.binds.pad && n === PAD.b)) cancel(game);
    else if (game.binds.pad) bound(game, bindPad(game.binds.player, game.binding as Attack, n));
    return;
  }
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
    if (!button || (game.screen !== 'fight' && game.screen !== 'versus')) return;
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
  } else if (game.screen === 'arena' || game.screen === 'versus' || game.sim.phase === 'end') {
    // any button will do to get on with it
    const go = asKey || (game.screen === 'versus' || game.tally < 0 ? 'Enter' : '');
    if (go) key(game, go, pad);
  } else if (n === PAD.view && game.practicing) game.resetPractice();
  else if (n === PAD.menu) key(game, 'KeyP', pad);
  else if (mode !== 'demo') queuePad(n, seats.player(mode, pad.index) as 0 | 1, pad.at);
}

/** Whether a key has been given something to do in a fight. */
const inUse = (k: string) => settings.keys.some((m) => Object.values(m).some((codes) => codes.includes(k)));

/** One key press, on whichever screen is up. Most controller presses arrive here as keys, with the pad. */
export function key(game: Game, k: string, pad?: PadId) {
  if (!pad) game.device = 'keys';
  if (game.binding) {
    if (k === 'Escape') cancel(game);
    else if (!game.binds.pad) bound(game, bindKey(game.binds.player, game.binding, k));
    return;
  }
  if (k === 'KeyM') return game.snd.toggle();
  if (k === 'Backquote') {
    game.showInput = !game.showInput;
    return;
  }
  if (game.screen === 'select') return game.mode === '2p' ? duoKey(game, k) : soloKey(game, k, pad);
  if (game.screen === 'arena') return arenaKey(game, k, pad);
  if (game.screen === 'versus') {
    // the press that got here may still be a mash
    if (!STEP[k] && game.bill!.n > 12) game.met();
    return;
  }
  if (game.screen === 'ladder') return ladderKey(game, k, pad);
  if (game.screen === 'ending') return endingKey(game, k);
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
      } else if (k === 'Backspace' && game.practicing && !inUse(k)) game.resetPractice();
      else queueKey(k, game.seats, game.mode);
      return;
    }
    // whoever is still mashing when the winner is called must not skip past it
    if (over && game.tally < 0) {
      if (!STEP[k] && game.sim.pt > 20) game.curtsy();
      return;
    }
    if (over && (game.sim.pt < 50 || (game.encore && game.tally < 14))) return;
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
    if (game.page) close(game);
    else if (game.screen === 'title') return;
    else if (game.paused) pause(game, false);
    else if (game.run)
      return; // a run ends by choosing to
    else reselect(game);
  } else if (game.page === 'moves') {
    if (!step?.[0]) return;
    game.moveList = game.moveList ? 0 : 1;
  } else if (step?.[1]) {
    game.menu = (game.menu + step[1] + list.length) % list.length;
    game.sure = false;
  } else if (ok) list[game.menu].go(pad);
  else if (step && list[game.menu]?.turn) list[game.menu].turn!(step[0]);
  else return;
  game.snd.ui();
}

/** A player's light attack also picks and joins, wherever they have put it. */
const light = (i: 0 | 1) => settings.keys[i].lp[0];
const picks = (k: string) => ['KeyF', 'KeyJ', light(0), light(1)].includes(k);

/** Fighter select for one person: yourself and then who to fight, or both when only watching. */
function soloKey(game: Game, k: string, pad?: PadId) {
  const i = game.locked[0] ? 1 : 0,
    step = STEP[k],
    now = k === 'Space';
  if (step) move(game, i, step);
  else if (now || k === 'Enter' || picks(k)) {
    if (game.mode === '1p') game.seats.takeSolo(pad);
    if (game.climbing) {
      game.snd.ching();
      toLadder(game);
    } else if (now) fight(game, true);
    else lock(game, i);
  } else if (k === 'Escape') {
    if (i) game.locked[0] = false;
    else game.home();
    game.snd.ui();
  }
}

/** Between the fights of the ladder: on to the next, or give up, which takes asking twice. */
function ladderKey(game: Game, k: string, pad?: PadId) {
  if (k === 'Enter' || k === 'Space' || picks(k)) {
    game.seats.takeSolo(pad);
    game.climb();
  } else if (k === 'Escape') {
    if (game.sure) game.home();
    else game.sure = true;
    game.snd.ui();
  } else if (STEP[k]) game.sure = false;
}
/** An ending: hurry it along, line by line, and then back to the title. */
function endingKey(game: Game, k: string) {
  if (k !== 'Enter' && k !== 'Space' && k !== 'Escape' && !picks(k)) return;
  if (game.nextLine()) return;
  game.home();
  game.snd.ui();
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
    left = ['KeyA', 'KeyD', 'KeyW', 'KeyS', light(0)].includes(k) || alone;
  if (!left && !step && k !== light(1)) return;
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
  } else if (k === 'Enter' || k === 'Space' || picks(k)) {
    if (game.mode === '1p') game.seats.takeSolo(pad);
    fight(game);
  } else if (k === 'Escape') {
    reselect(game);
    game.snd.ui();
  }
}
