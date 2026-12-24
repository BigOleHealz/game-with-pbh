import { H, W } from './camera.ts';
import { FighterView } from './fighterView.ts';
import { drip, text } from './hud.ts';
import { clearQueue, DIR, PAD, queueKey, queuePad, rumble, type Pad } from './input.ts';
import type { Game } from './main.ts';
import { CHARS, type CharId } from './moves.ts';
import type { PadId } from './seats.ts';

export function title(game: Game, h: CanvasRenderingContext2D) {
  const g = h.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, 'rgba(5,0,14,.55)');
  g.addColorStop(0.5, 'rgba(5,0,14,.12)');
  g.addColorStop(1, 'rgba(5,0,14,.85)');
  h.fillStyle = g;
  h.fillRect(0, 0, W, H);
  text(h, '血', 250, 210, 330, 'rgba(255,255,255,.95)', {
    jp: true,
    al: 'center',
    skew: 0,
    ink: '#c4002a',
    w: 20,
  });
  text(h, '幻', 1030, 210, 330, 'rgba(255,255,255,.95)', {
    jp: true,
    al: 'center',
    skew: 0,
    ink: '#c4002a',
    w: 20,
  });
  drip(h, 'HEMOTRIP', 640, 235, 178, game.t);
  items(game).forEach((s, i) => {
    const on = i === game.menu;
    text(h, s, 640, 432 + i * 52, on ? 48 : 36, on ? '#ffec3d' : '#fff', {
      al: 'center',
      ink: on ? '#a8002c' : '#0a0014',
    });
  });
  text(h, 'ARROWS + ENTER     M  SOUND     EXTREME CARTOON GORE, FLASHING LIGHTS', 640, 692, 22, '#e9c9ff', {
    al: 'center',
    skew: 0,
  });
}
function items(game: Game) {
  return [
    'FIGHT THE CPU',
    'TWO PLAYERS',
    'WATCH A SLAUGHTER',
    `FLASHING EFFECTS: ${game.calm ? 'REDUCED' : 'FULL'}`,
  ];
}

const heads: Record<CharId, FighterView> = {
  vesna: new FighterView('vesna', false),
  gozan: new FighterView('gozan', false),
};
export function select(game: Game, h: CanvasRenderingContext2D) {
  h.fillStyle = 'rgba(5,0,14,.62)';
  h.fillRect(0, 0, W, H);
  drip(h, 'CHOOSE YOUR BUTCHER', 640, 78, 84, game.t);
  (['vesna', 'gozan'] as CharId[]).forEach((ch, i) => {
    const x = 340 + i * 600,
      C = CHARS[ch],
      v = heads[ch],
      two = game.mode === '2p',
      on = game.pick[0] === ch && (!two || !!game.seats.duo[0]),
      on2 = game.pick[1] === ch && two && !!game.seats.duo[1];
    v.time++;
    v.expr = on || on2 ? 'rage' : 'cool';
    const box = new Path2D(`M${x - 250},150 L${x + 270},150 L${x + 240},520 L${x - 280},520 Z`);
    h.save();
    h.save();
    h.clip(box);
    const g = h.createLinearGradient(0, 150, 0, 520);
    g.addColorStop(0, v.pal.glow2);
    g.addColorStop(1, '#12001f');
    h.fillStyle = g;
    h.fillRect(x - 300, 150, 600, 380);
    text(h, C.kanji, x + (i ? 130 : -140), 300, 330, 'rgba(255,255,255,.28)', {
      jp: true,
      al: 'center',
      skew: 0,
      w: 0.01,
    });
    v.drawHead(h, x, 372, on || on2 ? 5 : 4.5, 0, i ? -1 : 1);
    h.restore();
    h.lineWidth = on || on2 ? 9 : 3;
    h.strokeStyle = on ? '#ffec3d' : on2 ? '#36f0ff' : '#fff';
    h.stroke(box);
    h.restore();
    text(h, C.name, x, 548, 56, '#fff', { al: 'center', ink: '#a8002c' });
    text(h, C.title, x, 594, 25, '#ffb3d0', { al: 'center' });
    if (on) text(h, game.locked[0] ? 'P1 LOCKED' : 'P1', x - 180, 176, 36, '#ffec3d', { al: 'center' });
    if (on2) text(h, game.locked[1] ? 'P2 LOCKED' : 'P2', x + 180, 176, 36, '#36f0ff', { al: 'center' });
  });
  if (game.mode !== '2p') {
    text(h, 'LEFT/RIGHT      ENTER / PAD A   FIGHT      ESC / PAD B   BACK', 640, 668, 27, '#fff', {
      al: 'center',
    });
    return;
  }
  for (const i of [0, 1] as const) {
    if (game.lit[i] > 0) game.lit[i]--;
    const s = game.locked[i] ? `${device(game, i)}   READY` : device(game, i);
    text(h, `P${i + 1}   ${s}`, 340 + i * 600, 642, 30 + game.lit[i] * 0.8, P_COL[i], { al: 'center' });
  }
  text(h, 'LEFT/RIGHT  CHOOSE      A / F / J  LOCK IN      B  LEAVE      ESC  BACK', 640, 692, 22, '#fff', {
    al: 'center',
  });
}
const P_COL = ['#ffec3d', '#36f0ff'];
/** What player i is holding, or how to join. */
function device(game: Game, i: 0 | 1) {
  const s = game.seats.duo[i],
    k = i ? 'J' : 'F';
  if (!s) return `PRESS A OR ${k} TO JOIN`;
  if (s === 'keys') {
    const both = game.seats.keySeat(i ? 0 : 1) === i;
    return both ? 'KEYBOARD' : i ? 'KEYBOARD, ARROWS + J K L' : 'KEYBOARD, WASD + F G H';
  }
  return s.lost ? 'LOST, PRESS A OR ENTER' : `CONTROLLER ${s.pad + 1}`;
}

export function results(game: Game, h: CanvasRenderingContext2D) {
  const s = game.sim,
    w = s.f[s.winner],
    k = Math.min(1, s.pt / 20);
  h.globalAlpha = k;
  const g = h.createLinearGradient(0, 380, 0, H);
  g.addColorStop(0, 'rgba(5,0,14,0)');
  g.addColorStop(1, 'rgba(5,0,14,.92)');
  h.fillStyle = g;
  h.fillRect(0, 380, W, 340);
  drip(h, `${CHARS[w.ch].name} FEASTS`, 640, 120, 100, s.pt);
  if (w.hp >= 100) text(h, 'UNTOUCHED', 640, 200, 46, '#ffec3d', { al: 'center' });
  text(h, 'ENTER / PAD A   REMATCH          ESC / PAD B   TITLE', 640, 670, 34, '#fff', { al: 'center' });
  h.globalAlpha = 1;
}

export function pauseMenu(game: Game, h: CanvasRenderingContext2D) {
  h.fillStyle = 'rgba(5,0,12,.72)';
  h.fillRect(0, 0, W, H);
  const gone = game.missing();
  if (gone.length) {
    const solo = game.mode === '1p',
      i = gone[0];
    drip(h, 'CONTROLLER LOST', 640, 190, 110, 70);
    text(
      h,
      solo ? 'RECONNECT YOUR CONTROLLER' : `PLAYER ${i + 1}, RECONNECT YOUR CONTROLLER`,
      640,
      350,
      54,
      P_COL[i],
      { al: 'center' },
    );
    text(h, 'THEN PRESS ANY BUTTON ON IT', 640, 420, 38, '#fff', { al: 'center' });
    if (gone.length > 1) text(h, 'PLAYER 2 GOES NEXT', 640, 480, 32, P_COL[1], { al: 'center' });
    text(h, 'NO CONTROLLER?  PRESS ENTER TO PLAY ON THE KEYBOARD', 640, 560, 28, '#8ff4ff', { al: 'center' });
    text(h, 'ESC / PAD VIEW   QUIT TO TITLE', 640, 650, 28, '#fff', { al: 'center' });
    return;
  }
  drip(h, 'PAUSED', 640, 170, 110, game.t);
  if (game.mode === '2p')
    for (const i of [0, 1] as const)
      text(h, `P${i + 1}   ${device(game, i)}`, 340 + i * 600, 604, 25, P_COL[i], { al: 'center' });
  controls(game, h, 330);
  text(h, 'P / PAD A   RESUME      ESC / PAD B   QUIT TO TITLE', 640, 650, 28, '#fff', { al: 'center' });
}
function controls(game: Game, h: CanvasRenderingContext2D, y: number) {
  const L = (a: string, b: string, x: number, i: number) => {
    text(h, a, x, y + i * 38, 25, '#ff5a78', { al: 'right', skew: 0, w: 5 });
    text(h, b, x + 18, y + i * 38, 25, '#fff', { skew: 0, w: 5 });
  };
  text(
    h,
    'XBOX PAD:   X LIGHT    Y HEAVY    A KICK    B SPECIAL    RB / RT ULTRA',
    640,
    y + 226,
    27,
    '#8ff4ff',
    { al: 'center', skew: 0, w: 5 },
  );
  text(h, 'PLAYER 1', 330, y - 46, 32, '#ffec3d', { al: 'center' });
  text(h, 'PLAYER 2  (OR PLAYER 1 WHEN SOLO)', 930, y - 46, 32, '#ffec3d', { al: 'center' });
  [
    ['W A S D', 'move, jump, crouch'],
    ['F / G / H', 'light, heavy, kick'],
    ['R', 'special (hold forward: rush)'],
    ['T', 'ultra, when the meter is full'],
    ['HOLD BACK', 'block   (double tap: dash)'],
  ].forEach(([a, b], i) => L(a, b, 230, i));
  [
    ['ARROWS', 'move, jump, crouch'],
    ['J / K / L', 'light, heavy, kick'],
    ['I', 'special (hold forward: rush)'],
    ['O', 'ultra, when the meter is full'],
    ['DOWN + HEAVY', 'launcher   (down + kick: sweep)'],
  ].forEach(([a, b], i) => L(a, b, 840, i));
}

function flip(game: Game, i: 0 | 1) {
  if (game.locked[i]) return;
  game.pick[i] = game.pick[i] === 'vesna' ? 'gozan' : 'vesna';
  game.snd.ui();
}
/** Lock player i in, and start once both are. */
function lock(game: Game, i: 0 | 1) {
  game.locked[i] = true;
  if (game.locked[0] && game.locked[1]) game.begin();
}
/** Seat a controller, and shake it so that its owner knows which one it is. */
function join(game: Game, pad: PadId) {
  const i = game.seats.claim(pad);
  if (i < 0) return;
  game.lit[i] = 20;
  game.snd.ui();
  rumble(pad.index, 0.8, 200);
}

/** One controller press (button n), on whichever screen is up. */
export function padPress(game: Game, pad: Pad, n: number) {
  const { seats, mode } = game,
    button = n < DIR.l,
    ok = n === PAD.a || n === PAD.menu,
    asKey =
      n === DIR.l
        ? 'ArrowLeft'
        : n === DIR.r
          ? 'ArrowRight'
          : n === DIR.u
            ? 'ArrowUp'
            : n === DIR.d
              ? 'ArrowDown'
              : ok
                ? 'Enter'
                : n === PAD.b
                  ? 'Escape'
                  : '';
  if (game.screen === 'title' || (game.screen === 'select' && mode === '1p')) {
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
    if (n === DIR.l || n === DIR.r) flip(game, i);
    else if (ok) lock(game, i);
    else if (n === PAD.b) {
      if (game.locked[i]) game.locked[i] = false;
      else seats.duo[i] = null;
      game.snd.ui();
    }
    return;
  }
  if (mode !== 'demo' && seats.player(mode, pad.index) < 0) {
    // no seat: it can take a lost one, or player 1's in a solo fight started on the keyboard
    if (!button) return;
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
  if (game.sim.phase === 'end' && !game.paused) {
    if (ok || n === PAD.b) key(game, asKey, pad);
  } else if (game.paused) {
    // someone mashing A or B as the pause hits must not resume the fight or quit it
    if (game.missing().length) {
      if (n === PAD.view) key(game, 'Escape', pad);
    } else if (game.pausedFor < 500 && n !== PAD.menu) return;
    else if (ok) key(game, 'KeyP', pad);
    else if (n === PAD.b) key(game, 'Escape', pad);
  } else if (n === PAD.menu) key(game, 'KeyP', pad);
  else if (mode !== 'demo') queuePad(n, seats.player(mode, pad.index) as 0 | 1, pad.at);
}

/** One key press, on whichever screen is up. Most controller presses arrive here as keys, with the pad. */
export function key(game: Game, k: string, pad?: PadId) {
  if (k === 'KeyM') {
    game.snd.toggle();
    return;
  }
  if (k === 'Backquote') {
    game.showInput = !game.showInput;
    return;
  }
  const L = k === 'ArrowLeft' || k === 'KeyA',
    R = k === 'ArrowRight' || k === 'KeyD',
    ok = k === 'Enter' || k === 'Space';
  if (game.screen === 'title') {
    if (k === 'ArrowUp' || k === 'KeyW') {
      game.menu = (game.menu + 3) % 4;
      game.snd.ui();
    }
    if (k === 'ArrowDown' || k === 'KeyS') {
      game.menu = (game.menu + 1) % 4;
      game.snd.ui();
    }
    if (ok) {
      game.snd.ui();
      if (game.menu === 3) game.calm = !game.calm;
      else if (game.menu === 2) {
        game.mode = 'demo';
        game.begin();
      } else {
        game.mode = game.menu ? '2p' : '1p';
        game.locked = [false, false];
        game.screen = 'select';
        if (game.mode === '1p') game.seats.takeSolo(pad);
        else {
          game.seats.freeKeys();
          if (pad) join(game, pad);
        }
      }
    }
  } else if (game.screen === 'select') {
    if (k === 'Escape') {
      game.screen = 'title';
      return;
    }
    if (game.mode === '1p') {
      if (L || R) flip(game, 0);
      if (ok || k === 'KeyF' || k === 'KeyJ') {
        game.seats.takeSolo(pad);
        game.pick[1] = game.pick[0] === 'vesna' ? 'gozan' : 'vesna';
        game.begin();
      }
    } else {
      const { seats } = game;
      if (ok && game.missing().length) {
        seats.keysForLost('2p');
        game.snd.ui();
        return;
      }
      // Enter works for a keyboard player facing a controller, who has the keyboard to themselves
      const alone = ok && seats.keySeat(0) === seats.keySeat(1),
        left = k === 'KeyA' || k === 'KeyD' || k === 'KeyF' || alone;
      if (!left && !L && !R && k !== 'KeyJ') return;
      const i = seats.keySeat(left ? 0 : 1);
      if (i === -1) return;
      game.lit[i] = 20;
      if (seats.duo[i] !== 'keys') {
        seats.duo[i] = 'keys';
        game.snd.ui();
      } else if (L || R) flip(game, i);
      else lock(game, i);
    }
  } else {
    if (game.sim.phase === 'end' && game.sim.pt > 25) {
      if (ok) game.begin();
      if (k === 'Escape') game.home();
      return;
    }
    if (game.missing().length && k !== 'Escape') {
      // the fight waits for the controller, or for its player to move to the keyboard. That takes a
      // key nobody mashes in a fight.
      if (k === 'Enter' && !pad) game.seats.keysForLost(game.mode);
      return;
    }
    if (k === 'KeyP' || (k === 'Escape' && !game.paused)) {
      game.paused = !game.paused;
      clearQueue();
    } else if (k === 'Escape') game.home();
    queueKey(k, game.seats, game.mode);
  }
}
