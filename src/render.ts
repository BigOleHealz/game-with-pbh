import { H, W } from './camera.ts';
import { text } from './hud.ts';
import { CHARS } from './moves.ts';
import { overlay } from './overlay.ts';
import type { Game } from './main.ts';
import { ESCAPE, type State } from './sim.ts';
import { arena, pauseMenu, results, select, title } from './screens.ts';
import { fightKeys, line } from './glyphs.ts';

export const $ = (id: string) => document.getElementById(id) as HTMLCanvasElement;
export const mk = () => document.createElement('canvas');

function projectiles(game: Game, c: CanvasRenderingContext2D) {
  for (const q of game.sim.proj) {
    const s = Math.sign(q.vx),
      { look, pal } = game.views[q.owner];
    c.save();
    c.translate(q.x, q.y);
    c.scale(s, 1);
    look.drawShot(c, pal, game.t);
    c.restore();
    if (look.shotSplash && game.t % 2) game.fx.splash(q.x, 2, 1.4);
  }
}

/** Tell a player what to press next to something they can pick up, and while they hold it. */
function prompts(game: Game, h: CanvasRenderingContext2D) {
  for (const f of game.sim.f) {
    if (game.mode === 'demo' || (game.mode === '1p' && f.id)) continue;
    const by = game.sim.f[f.id ? 0 : 1];
    if (f.st === 'held' && by.st === 'throw' && by.t <= ESCAPE) {
      const [x, y] = game.cam.toScreen(f.x, -CHARS[f.ch].height - 60),
        [{ lp, lk }] = fightKeys(game, f.id);
      line(h, `${lp} + ${lk}  =  ESCAPE`, x * W, Math.max(125, (1 - y) * H), 36, '#ffec3d');
      continue;
    }
    const { arena } = game.sim,
      free = f.st === 'idle' || f.st === 'walk' || f.st === 'crouch',
      o = f.st === 'carry' ? arena.held(f.id) : free ? game.sim.reachable(f) : null;
    if (!o) continue;
    const [x, y] = game.cam.toScreen(o.x, (free ? f.y - CHARS[f.ch].height : o.y - o.spec.height) - 40),
      [{ lp, hp }] = fightKeys(game, f.id),
      s = f.st === 'carry' ? 'ANY ATTACK  =  SMASH' : `${lp} + ${hp}  =  LIFT`;
    line(h, s, Math.max(130, Math.min(W - 130, x * W)), Math.max(125, (1 - y) * H), 30, '#ffec3d');
  }
}

/** Draw one frame: world, characters, post effects, then the HUD or menu on top. */
export function render(game: Game) {
  const { cam, world, fx, sim: s } = game,
    sh = cam.shake * (game.calm ? 0.4 : 1);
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
    game.hud.draw(h, s, game.t, game.mode);
    if (s.phase === 'end') results(game, h);
    if (s.phase === 'dizzy' && game.mode !== 'demo' && !(game.mode === '1p' && s.winner === 1))
      line(
        h,
        `GET CLOSE + ${fightKeys(game, s.winner as 0 | 1)[0].hp}  =  FINISHER`,
        640,
        430,
        38,
        '#ffec3d',
      );
    if (s.phase === 'fight') prompts(game, h);
    if (game.paused) pauseMenu(game, h);
  } else if (game.screen === 'title') title(game, h);
  else if (game.screen === 'arena') arena(game, h);
  else select(game, h);
  if (game.showInput) overlay(game, h);
  // some browsers only unlock audio on a click or key press, never on a controller button
  if (game.pads.length && !game.snd.on && !game.snd.muted)
    text(h, 'CLICK OR PRESS ANY KEY ONCE FOR SOUND', 640, 128, 28, '#8ff4ff', { al: 'center', skew: 0 });
}
