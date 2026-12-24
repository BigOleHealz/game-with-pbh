import { GROUND, H, W } from './camera.ts';
import { text } from './hud.ts';
import { overlay } from './overlay.ts';
import type { Game } from './main.ts';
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

/** Draw one frame: world, characters, post effects, then the HUD or menu on top. */
export function render(game: Game) {
  const c = game.sc,
    k = game.cc,
    S = game.scale,
    { cam } = game,
    { floor, light } = game.stage.def,
    sh = cam.shake * (game.calm ? 0.4 : 1),
    sx = (Math.random() - 0.5) * sh * 2,
    sy = (Math.random() - 0.5) * sh * 2,
    gy = GROUND + cam.y + sy;
  const hz = gy - 82 * cam.z;
  game.p.horizon = 1 - hz / H;
  game.p.camx = cam.x;
  game.p.zoom = cam.z;
  c.setTransform(S, 0, 0, S, 0, 0);
  c.clearRect(0, 0, W, H);
  k.setTransform(S, 0, 0, S, 0, 0);
  k.clearRect(0, 0, W, H);
  const world = (q: CanvasRenderingContext2D) => {
    q.translate(W / 2 + sx, gy);
    q.rotate(cam.roll);
    q.scale(cam.z, cam.z);
    q.translate(-cam.x, 0);
  };
  c.save();
  c.translate(W / 2 + sx, hz);
  c.rotate(cam.roll * 0.6);
  c.scale(0.6 + cam.z * 0.5, 0.6 + cam.z * 0.5);
  game.stage.draw(c, cam.x, game.t);
  c.restore();
  c.save();
  world(c);
  game.fx.drawFloor(c);
  c.strokeStyle = floor.ripple;
  for (const v of game.views)
    if (v.shadow > 0.05)
      for (let i = 0; i < 3; i++) {
        const q = (game.t * 0.012 + i / 3) % 1;
        c.globalAlpha = (1 - q) * 0.4 * v.shadow;
        c.lineWidth = 2;
        c.beginPath();
        c.ellipse(v.j.hip.x, 4, 40 + q * 95, 8 + q * 17, 0, 0, 7);
        c.stroke();
      }
  c.restore();
  // characters on their own layer so the floor can mirror them
  k.save();
  world(k);
  const s = game.sim;
  game.stage.drawThings(k, s.arena, game.t);
  game.fx.drawGibs(k);
  const order = s.f[0].st === 'attack' || s.f[0].st === 'finish' || s.f[1].hidden ? [1, 0] : [0, 1];
  for (const i of order) if (!s.f[i].hidden) game.views[i].draw(k);
  for (const i of order) if (!s.f[i].hidden) game.views[i].drawTrail(k);
  // seat the figures in the scene: floor light from below, sky light from above
  k.save();
  k.setTransform(S, 0, 0, S, 0, 0);
  k.globalCompositeOperation = 'source-atop';
  const lg = k.createLinearGradient(0, gy - 330 * cam.z, 0, gy + 10);
  lg.addColorStop(0, light.sky);
  lg.addColorStop(0.45, light.mid);
  lg.addColorStop(1, light.floor);
  k.fillStyle = lg;
  k.fillRect(0, 0, W, H);
  k.restore();
  projectiles(game, k);
  game.fx.drawBlood(k);
  k.restore();
  c.save();
  c.globalAlpha = floor.mirror;
  c.translate(0, gy + 8);
  c.scale(1, -0.36);
  c.translate(0, -gy);
  c.beginPath();
  c.rect(0, -2000, W, 2000 + gy);
  c.clip();
  c.drawImage(game.chars, 0, 0, W, H);
  c.restore();
  c.drawImage(game.chars, 0, 0, W, H);
  c.save();
  world(c);
  game.fx.drawBits(c);
  c.restore();
  game.post.render(game.scene, game.p);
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
    if (game.paused) pauseMenu(game, h);
  } else if (game.screen === 'title') title(game, h);
  else if (game.screen === 'arena') arena(game, h);
  else select(game, h);
  if (game.showInput) overlay(game, h);
  // some browsers only unlock audio on a click or key press, never on a controller button
  if (game.pads.length && !game.snd.on && !game.snd.muted)
    text(h, 'CLICK OR PRESS ANY KEY ONCE FOR SOUND', 640, 128, 28, '#8ff4ff', { al: 'center', skew: 0 });
}
