import { H, W } from './camera.ts';
import { curtain, text } from './hud.ts';
import { moveOf } from './moves.ts';
import { overlay } from './overlay.ts';
import type { Game } from './main.ts';
import { settings } from './settings.ts';
import type { State } from './sim.ts';
import { shown } from './shown.ts';
import { solidShot } from './world/shots.ts';
import { reel, type Reel } from './cinema.ts';
import { endingOf } from './endings.ts';
import { between, rope, snore, type Prop, type Show } from './ultimates/show.ts';
import { arena, ending, ladder, pauseMenu, results, select, title } from './screens.ts';
import { practice } from './trainingView.ts';

export const $ = (id: string) => document.getElementById(id) as HTMLCanvasElement;
export const mk = () => document.createElement('canvas');

function projectiles(game: Game, c: CanvasRenderingContext2D) {
  for (const q of game.sim.proj) {
    if (solidShot(q)) continue;
    const { look, pal } = game.views[q.owner],
      big = q.amp ? 1.45 : 1;
    c.save();
    c.translate(q.x, q.y);
    c.scale(q.dir * big, big);
    if (q.vy) c.rotate(Math.atan2(q.vy, Math.abs(q.vx)));
    look.drawShot?.(c, pal, game.t, q);
    c.restore();
  }
}

/** A rope from the hand of whoever is pulling someone in: spun overhead, thrown, then tight around them. */
function lasso(game: Game, c: CanvasRenderingContext2D) {
  for (const f of game.sim.f) {
    const m = f.st === 'attack' && f.mv && !f.lock ? moveOf(f.ch, f.mv, f.amp) : null;
    // a rope, or whatever it is. Not for someone who does it with their teeth
    if (!m?.pull || m.leap || f.t > m.s + m.a + m.r * 0.6 || (f.mv === 'super' && f.landed)) continue;
    const from = game.views[f.id].j.h1;
    if (f.landed) {
      rope(c, from, game.views[f.id ? 0 : 1].j.chest, [40, 13]);
      continue;
    }
    const out = Math.min(1, Math.max(0, (f.t - m.s + 5) / 6)),
      back = Math.max(0, (f.t - m.s - m.a) / (m.r * 0.6)),
      a = game.t * 0.55,
      far = { x: f.x + f.face * (m.box[0] + m.box[2]), y: f.y + m.box[1] + m.box[3] / 2 },
      spin = { x: from.x + Math.cos(a) * 46, y: from.y - 34 + Math.sin(a) * 12 };
    rope(c, from, between(spin, far, out * (1 - back)), [34 + out * 14, 13 + out * 8], 34);
  }
}

/** Zs drifting off someone who has nodded off, on purpose or not. */
function snores(game: Game, c: CanvasRenderingContext2D) {
  for (const f of game.sim.f) {
    const m = f.st === 'attack' && f.mv ? moveOf(f.ch, f.mv, f.amp) : null;
    const v = game.views[f.id],
      napping = v.expr === 'asleep' && (f.st === 'win' || (f.st === 'dead' && !f.hidden));
    if (f.st === 'asleep' || napping || (m?.rest && f.t > m.s)) snore(c, game.views[f.id].j.head, game.t);
  }
}

/** The killing under way, as its props need to know it. */
function scene({ sim: s, views, t }: Game, { who, part, n }: Reel): Prop {
  return { own: views[who], foe: views[who ? 0 : 1], f: s.f[who], part, n, t, dir: s.mark.dir };
}
/** Everything on stage that brings props along: a killing, or else whoever is in the middle of their ultimate. */
function staged(game: Game, r: Reel | null): [cut: Pick<Show, 'draw' | 'set'>, p: Prop][] {
  if (r) return [[r.cut, scene(game, r)]];
  const { sim: s, views, t } = game;
  return s.f
    .filter((f) => f.st === 'attack' && f.mv === 'super' && (f.lock || !f.landed))
    .map((f) => [
      views[f.id].look.ultra,
      {
        own: views[f.id],
        foe: views[f.id ? 0 : 1],
        f,
        part: f.lock ? 'scene' : 'move',
        n: f.lock || f.t,
        t,
        dir: s.mark.dir,
      },
    ]);
}

/** Draw one frame: world, characters, post effects, then the HUD or menu on top. */
export function render(game: Game) {
  const { cam, world, fx, sim: s } = game,
    felt = { full: 1, reduced: 0.4, off: 0 }[settings.shake],
    sh = cam.shake * felt;
  cam.clear = game.xray;
  cam.place((Math.random() - 0.5) * sh * 2, (Math.random() - 0.5) * sh * 2, felt);
  game.stage.update(s, game.t, game.p, game.views, fx.gore.pieces);
  const active: State[] = ['attack', 'finish', 'grab', 'throw'];
  const order = (active.includes(s.f[0].st) && s.f[1].st !== 'throw') || s.f[1].hidden ? [1, 0] : [0, 1],
    r = reel(s),
    on = staged(game, r),
    star = s.ending ? undefined : game.ultimate()?.who,
    seen = order.filter((i) => !s.f[i].hidden),
    aura = seen.some((i) => game.views[i].aura > 0.02 && !game.views[i].look.actor);
  world.back.paint(
    cam,
    aura
      ? (c) => {
          for (const i of seen) game.views[i].drawAura(c);
        }
      : null,
  );
  world.front.paint(cam, (c) => {
    shown.begin(c);
    if (game.xray) return;
    for (const i of seen) game.views[i].drawTrail(c);
    projectiles(game, c);
    lasso(game, c);
    snores(game, c);
    for (const [cut, p] of on) {
      c.save();
      cut.draw?.(c, p);
      c.restore();
    }
    fx.drawBits(c);
  });
  world.set([
    ...on.flatMap(([cut, p]) => cut.set?.(p) ?? []),
    ...(game.screen === 'ending' ? endingOf(s.f[0].ch).set(game.tale.n) : []),
    ...game.antics.placed,
  ]);
  const lit = world.shots.update(s.proj, game.views, game.t, s.arena.def.half);
  if (lit) world.glow(lit);
  world.shots.root.visible = !game.xray;
  world.bleed(fx, game.scale * cam.z, !game.xray);
  world.render(
    cam,
    game.p,
    // a drawing has no depth, and would be flat in front of the bones
    seen
      .filter((i) => !game.xray || game.views[i].peek || game.views[i].look.actor)
      .map((i) => ({
        i,
        flat: s.f[i].flat && s.f[i].st === 'dead',
        front: s.f[i].st === 'throw' || star === i,
        behind: star !== undefined && star !== i,
      })),
    game.scale,
  );
  const h = game.hudC,
    d = $('hud').width / W;
  h.setTransform(d, 0, 0, d, 0, 0);
  h.clearRect(0, 0, W, H);
  game.fx.drawLens(h);
  if (game.screen === 'fight') {
    curtain(h, s);
    game.hud.draw(h, s, game.t, game.practicing);
    if (game.practicing && !game.paused) practice(game, h);
    if (s.phase === 'end') results(game, h);
    if (game.paused) pauseMenu(game, h);
  } else if (game.screen === 'title') title(game, h);
  else if (game.screen === 'arena') arena(game, h);
  else if (game.screen === 'ladder') ladder(game, h);
  else if (game.screen === 'ending') ending(game, h);
  else select(game, h);
  if (game.showInput) overlay(game, h);
  // some browsers only unlock audio on a click or key press, never on a controller button
  if (game.snd.refused && !game.snd.muted && (game.screen !== 'fight' || game.paused))
    text(h, 'CLICK OR PRESS ANY KEY ONCE FOR SOUND', 640, 128, 28, '#8ff4ff', { al: 'center', skew: 0 });
}
