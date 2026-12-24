import { GROUND, H, W } from './camera.ts';
import { text } from './hud.ts';
import { overlay } from './overlay.ts';
import type { Game } from './main.ts';
import { pauseMenu, results, select, title } from './menus.ts';

export const $ = (id: string) => document.getElementById(id) as HTMLCanvasElement;
export const mk = () => document.createElement('canvas');

function projectiles(game: Game, c: CanvasRenderingContext2D) {
  for (const q of game.sim.proj) {
    const s = Math.sign(q.vx),
      P = game.views[q.owner].pal;
    c.save();
    c.translate(q.x, q.y);
    c.scale(s, 1);
    if (q.ch === 'vesna') {
      c.globalCompositeOperation = 'lighter';
      c.shadowColor = P.glow2;
      c.shadowBlur = 40;
      for (const [col, k] of [
        [P.glow2, 1.25],
        [P.glow, 1],
        ['#fff', 0.7],
      ] as const) {
        c.fillStyle = col;
        c.globalAlpha = 0.85;
        c.beginPath();
        c.moveTo(-34, -100 * k);
        c.quadraticCurveTo(64 * k, 0, -34, 100 * k);
        c.quadraticCurveTo(14, 0, -34, -100 * k);
        c.fill();
      }
    } else
      for (let i = 0; i < 6; i++) {
        const x = -i * 24,
          h = (150 - i * 20) * (0.75 + 0.25 * Math.sin(game.t * 0.7 + i * 2));
        for (const [col, w, m] of [
          ['#1a0008', 24, 1.06],
          ['#d8002b', 18, 1],
          ['#ff7a1a', 9, 0.72],
          ['#fff0a0', 4, 0.45],
        ] as const) {
          c.fillStyle = col;
          c.beginPath();
          c.moveTo(x - w, 6);
          c.quadraticCurveTo(x - w * 0.3, -h * 0.5 * m, x + 12, -h * m);
          c.quadraticCurveTo(x + w * 0.8, -h * 0.4 * m, x + w, 6);
          c.fill();
        }
      }
    c.restore();
    if (q.ch === 'gozan' && game.t % 2) game.fx.splash(q.x, 2, 1.4);
  }
}

/** Draw one frame: world, characters, post effects, then the HUD or menu on top. */
export function render(game: Game) {
  const c = game.sc,
    k = game.cc,
    S = game.scale,
    { cam } = game,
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
  c.strokeStyle = '#ff8fb4';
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
  // characters on their own layer so the lake can mirror them
  k.save();
  world(k);
  const s = game.sim;
  game.fx.drawGibs(k);
  const order = s.f[0].st === 'attack' || s.f[0].st === 'finish' || s.f[1].hidden ? [1, 0] : [0, 1];
  for (const i of order) if (!s.f[i].hidden) game.views[i].draw(k);
  for (const i of order) if (!s.f[i].hidden) game.views[i].drawTrail(k);
  // seat the figures in the scene: lake light from below, sky light from above
  k.save();
  k.setTransform(S, 0, 0, S, 0, 0);
  k.globalCompositeOperation = 'source-atop';
  const lg = k.createLinearGradient(0, gy - 330 * cam.z, 0, gy + 10);
  lg.addColorStop(0, 'rgba(255,190,240,.10)');
  lg.addColorStop(0.45, 'rgba(60,0,60,.06)');
  lg.addColorStop(1, 'rgba(120,0,45,.42)');
  k.fillStyle = lg;
  k.fillRect(0, 0, W, H);
  k.restore();
  projectiles(game, k);
  game.fx.drawBlood(k);
  k.restore();
  c.save();
  c.globalAlpha = 0.34;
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
      text(h, 'GET CLOSE + HEAVY  =  FINISHER', 640, 430, 34, '#ffec3d', { al: 'center', ink: '#7a0020' });
    if (game.paused) pauseMenu(game, h);
  } else if (game.screen === 'title') title(game, h);
  else select(game, h);
  if (game.showInput) overlay(game, h);
  // some browsers only unlock audio on a click or key press, never on a controller button
  if (game.pads.length && !game.snd.on && !game.snd.muted)
    text(h, 'CLICK OR PRESS ANY KEY ONCE FOR SOUND', 640, 128, 28, '#8ff4ff', { al: 'center', skew: 0 });
}
