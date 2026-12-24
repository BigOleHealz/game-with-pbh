import { H, W } from './camera.ts';
import { FighterView } from './fighterView.ts';
import { drip, text } from './hud.ts';
import { clearQueue, queueKey } from './input.ts';
import type { Game } from './main.ts';
import { CHARS, type CharId } from './moves.ts';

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
      on = game.pick[0] === ch,
      on2 = game.pick[1] === ch && game.mode === '2p';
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
  text(
    h,
    game.mode === '2p'
      ? 'P1  A/D + F      P2  ARROWS + J      PADS  STICK + A      ESC  BACK'
      : 'LEFT/RIGHT      ENTER  FIGHT      ESC  BACK',
    640,
    668,
    27,
    '#fff',
    { al: 'center' },
  );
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
  text(h, 'ENTER  REMATCH          ESC  TITLE', 640, 670, 34, '#fff', { al: 'center' });
  h.globalAlpha = 1;
}

export function pauseMenu(game: Game, h: CanvasRenderingContext2D) {
  h.fillStyle = 'rgba(5,0,12,.72)';
  h.fillRect(0, 0, W, H);
  drip(h, 'PAUSED', 640, 170, 110, game.t);
  controls(game, h, 330);
  text(h, 'P  RESUME      ESC  QUIT TO TITLE', 640, 650, 28, '#fff', { al: 'center' });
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

/** One key press, on whichever screen is up. Controllers arrive here as keys too. */
export function key(game: Game, k: string) {
  if (k === 'KeyM') {
    game.snd.toggle();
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
      }
    }
  } else if (game.screen === 'select') {
    const flip = (i: 0 | 1) => {
      if (!game.locked[i]) {
        game.pick[i] = game.pick[i] === 'vesna' ? 'gozan' : 'vesna';
        game.snd.ui();
      }
    };
    if (k === 'Escape') {
      game.screen = 'title';
      return;
    }
    if (game.mode === '1p') {
      if (L || R) flip(0);
      if (ok || k === 'KeyF' || k === 'KeyJ') {
        game.pick[1] = game.pick[0] === 'vesna' ? 'gozan' : 'vesna';
        game.begin();
      }
    } else {
      if (k === 'KeyA' || k === 'KeyD') flip(0);
      if (k === 'ArrowLeft' || k === 'ArrowRight') flip(1);
      if (k === 'KeyF') game.locked[0] = true;
      if (k === 'KeyJ') game.locked[1] = true;
      if (ok) game.locked = [true, true];
      if (game.locked[0] && game.locked[1]) game.begin();
    }
  } else {
    if (game.sim.phase === 'end' && game.sim.pt > 25) {
      if (ok) game.begin();
      if (k === 'Escape') game.home();
      return;
    }
    if (k === 'KeyP' || (k === 'Escape' && !game.paused)) {
      game.paused = !game.paused;
      clearQueue();
    } else if (k === 'Escape') game.home();
    queueKey(k, game.mode === '2p');
  }
}
