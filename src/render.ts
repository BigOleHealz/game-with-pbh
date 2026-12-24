import { H, W } from './camera.ts';
import { text } from './hud.ts';
import { moveOf } from './moves.ts';
import { overlay } from './overlay.ts';
import type { Game } from './main.ts';
import { settings } from './settings.ts';
import type { State } from './sim.ts';
import { arena, pauseMenu, results, select, title } from './screens.ts';

export const $ = (id: string) => document.getElementById(id) as HTMLCanvasElement;
export const mk = () => document.createElement('canvas');

function projectiles(game: Game, c: CanvasRenderingContext2D) {
  for (const q of game.sim.proj) {
    const { look, pal } = game.views[q.owner],
      big = q.amp ? 1.45 : 1;
    c.save();
    c.translate(q.x, q.y);
    c.scale(q.dir * big, big);
    if (q.vy) c.rotate(Math.atan2(q.vy, Math.abs(q.vx)));
    look.drawShot(c, pal, game.t, q);
    c.restore();
    if (look.shotSplash && game.t % 2) game.fx.splash(q.x, 2, 1.4);
  }
}

/** A rope from the hand of whoever is pulling someone in: spun overhead, thrown, then tight around them. */
function lasso(game: Game, c: CanvasRenderingContext2D) {
  for (const f of game.sim.f) {
    const m = f.st === 'attack' && f.mv ? moveOf(f.ch, f.mv, f.amp) : null;
    if (!m?.pull || f.t > m.s + m.a + m.r * 0.6) continue;
    const from = game.views[f.id].j.h1,
      foe = game.views[f.id ? 0 : 1].j.chest,
      out = Math.min(1, Math.max(0, (f.t - m.s + 5) / 6)),
      back = f.landed ? 0 : Math.max(0, (f.t - m.s - m.a) / (m.r * 0.6)),
      a = game.t * 0.55,
      far = { x: f.x + f.face * (m.box[0] + m.box[2]), y: f.y + m.box[1] + m.box[3] / 2 },
      spin = { x: from.x + Math.cos(a) * 46, y: from.y - 34 + Math.sin(a) * 12 },
      k = out * (1 - back),
      end = f.landed ? foe : { x: spin.x + (far.x - spin.x) * k, y: spin.y + (far.y - spin.y) * k },
      loop = f.landed ? [40, 13] : [34 + out * 14, 13 + out * 8];
    c.save();
    c.lineCap = 'round';
    for (const [col, w] of [
      ['#07020f', 11],
      ['#d9a860', 5],
    ] as const) {
      c.strokeStyle = col;
      c.lineWidth = w;
      c.beginPath();
      c.moveTo(from.x, from.y);
      c.quadraticCurveTo((from.x + end.x) / 2, (from.y + end.y) / 2 + (f.landed ? 0 : 34), end.x, end.y);
      c.stroke();
      c.beginPath();
      c.ellipse(end.x, end.y, loop[0], loop[1], 0, 0, 7);
      c.stroke();
    }
    c.restore();
  }
}

/** Zs drifting off someone who has nodded off, on purpose or not. */
function snores(game: Game, c: CanvasRenderingContext2D) {
  for (const f of game.sim.f) {
    const m = f.st === 'attack' && f.mv ? moveOf(f.ch, f.mv, f.amp) : null;
    if (f.st !== 'asleep' && !(m?.rest && f.t > m.s)) continue;
    const { head } = game.views[f.id].j;
    c.save();
    c.lineJoin = 'round';
    for (let i = 0; i < 3; i++) {
      const k = ((game.t + i * 24) % 72) / 72,
        r = 7 + k * 13,
        x = head.x + 26 + k * 44 + Math.sin(k * 9 + i) * 8,
        y = head.y - 34 - k * 90,
        z = new Path2D(`M${x - r},${y - r} L${x + r},${y - r} L${x - r},${y + r} L${x + r},${y + r}`);
      c.globalAlpha = Math.sin(k * Math.PI);
      for (const [col, w] of [
        ['#07020f', 11],
        ['#e6d4ff', 5],
      ] as const) {
        c.strokeStyle = col;
        c.lineWidth = w;
        c.stroke(z);
      }
    }
    c.restore();
  }
}

/** Draw one frame: world, characters, post effects, then the HUD or menu on top. */
export function render(game: Game) {
  const { cam, world, fx, sim: s } = game,
    sh = cam.shake * { full: 1, reduced: 0.4, off: 0 }[settings.shake];
  cam.place((Math.random() - 0.5) * sh * 2, (Math.random() - 0.5) * sh * 2);
  game.stage.update(s.arena, game.t, game.p);
  const active: State[] = ['attack', 'finish', 'grab', 'throw'];
  const order = (active.includes(s.f[0].st) && s.f[1].st !== 'throw') || s.f[1].hidden ? [1, 0] : [0, 1],
    seen = order.filter((i) => !s.f[i].hidden),
    aura = seen.some((i) => game.views[i].aura > 0.02);
  world.back.paint(
    cam,
    fx.gore.pieces.length || fx.gore.ropes.length || aura
      ? (c) => {
          fx.drawGibs(c, cam.lay);
          for (const i of seen) game.views[i].drawAura(c);
        }
      : null,
  );
  world.front.paint(cam, (c) => {
    for (const i of seen) game.views[i].drawTrail(c);
    projectiles(game, c);
    lasso(game, c);
    snores(game, c);
    fx.drawBlood(c, cam.lay);
    fx.drawBits(c);
  });
  world.render(
    cam,
    game.p,
    seen.map((i) => ({ i, flat: s.f[i].flat && s.f[i].st === 'dead', front: s.f[i].st === 'throw' })),
    game.scale,
  );
  const h = game.hudC,
    d = $('hud').width / W;
  h.setTransform(d, 0, 0, d, 0, 0);
  h.clearRect(0, 0, W, H);
  game.fx.drawLens(h);
  if (game.screen === 'fight') {
    game.hud.draw(h, s, game.t);
    if (s.phase === 'end') results(game, h);
    if (game.paused) pauseMenu(game, h);
  } else if (game.screen === 'title') title(game, h);
  else if (game.screen === 'arena') arena(game, h);
  else select(game, h);
  if (game.showInput) overlay(game, h);
  // some browsers only unlock audio on a click or key press, never on a controller button
  if (game.snd.refused && !game.snd.muted && (game.screen !== 'fight' || game.paused))
    text(h, 'CLICK OR PRESS ANY KEY ONCE FOR SOUND', 640, 128, 28, '#8ff4ff', { al: 'center', skew: 0 });
}
