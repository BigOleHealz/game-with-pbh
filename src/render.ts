import { H, W } from './camera.ts';
import { curtain, text } from './hud.ts';
import { moveOf } from './moves.ts';
import { overlay } from './overlay.ts';
import type { Game } from './main.ts';
import { settings } from './settings.ts';
import type { State } from './sim.ts';
import { shown } from './shown.ts';
import { running, shotOf } from './world/shots.ts';
import { reel, type Reel } from './cinema.ts';
import { endingOf } from './endings.ts';
import { ENTRANCES } from './entrances.ts';
import { site } from './onstage.ts';
import { HOME, shotOf as entering } from './posing.ts';
import { aimed, dozing, loop, palm, roped, type Prop, type Show } from './ultimates/show.ts';
import { piglet } from './piglet.ts';
import { solids } from './trips.ts';
import type { Placed } from './world/props.ts';
import { widen, type Box } from './rig.ts';
import { arena, ending, ladder, pauseMenu, results, select, title, versus } from './screens.ts';
import { practice } from './trainingView.ts';

export const $ = (id: string) => document.getElementById(id) as HTMLCanvasElement;
export const mk = () => document.createElement('canvas');

/** Whatever has been sent off on its own feet. */
const runners = (game: Game): Placed[] =>
  game.sim.proj
    .filter(running)
    .flatMap((q) =>
      piglet({ x: q.x, y: q.y, z: 20, size: q.amp ? 1.6 : 1.1, dir: q.dir, t: q.t * (q.amp ? 1.25 : 1) }),
    );

/** A rope from the hand of whoever is pulling someone in: spun overhead, thrown, then tight around them. */
function lasso(game: Game): Placed[] {
  return game.sim.f.flatMap((f) => {
    const m = f.st === 'attack' && f.mv && !f.lock ? moveOf(f.ch, f.mv, f.amp) : null;
    // a rope, or whatever it is. Not for someone who does it with their teeth
    if (!m?.pull || m.leap || f.t > m.s + m.a + m.r * 0.6 || (f.mv === 'super' && f.landed)) return [];
    const from = palm(game.views[f.id]);
    if (f.landed) {
      const { chest } = game.views[f.id ? 0 : 1].j,
        round = { x: chest.x, y: chest.y + 24, z: 0 };
      return [
        ...roped(from, { ...round, x: round.x - f.face * 40, z: 14 }),
        loop(round, 47, 40, 0.12 * f.face),
      ];
    }
    const out = Math.min(1, Math.max(0, (f.t - m.s + 5) / 6)),
      back = Math.max(0, (f.t - m.s - m.a) / (m.r * 0.6)),
      a = game.t * 0.55,
      go = out * (1 - back),
      mix = (p: number, q: number) => p + (q - p) * go,
      // the loop flies flat, and lies over to one side then the other as it is swung round
      at = {
        x: mix(from.x + Math.cos(a) * 62, f.x + f.face * (m.box[0] + m.box[2])),
        y: mix(from.y - 52 + Math.sin(a) * 10, f.y + m.box[1] + m.box[3] / 2),
        z: mix(from.z + Math.sin(a) * 58, 0),
      },
      wide = 40 + out * 14,
      tilt = mix(Math.cos(a) * 0.35, f.face * 0.22 + Math.sin(game.t * 0.7) * 0.12);
    return [
      ...roped(
        from,
        { x: at.x - (go ? f.face * wide * go : 0), y: at.y - Math.sin(tilt) * wide * f.face * go, z: at.z },
        go ? 40 * (1 - Math.abs(go * 2 - 1)) + 12 : 6,
      ),
      loop(at, wide, wide * 0.85, tilt),
    ];
  });
}

/** A bat, in the hands of whoever is about to swing one. It is there as soon as they need it, and gone after. */
const bats = (game: Game): Placed[] =>
  game.sim.f.flatMap((f) => {
    const m = f.st === 'attack' && f.mv ? moveOf(f.ch, f.mv, f.amp) : null;
    if (!m?.bats) return [];
    const s = Math.min(1, f.t / 6, Math.max(0, (m.s + m.a + m.r - f.t) / 7)) * (f.amp ? 1.3 : 1),
      v = game.views[f.id];
    return s > 0.05 ? [{ id: 'bat', ...palm(v), rz: aimed(v), s }] : [];
  });

/** Zs drifting off someone who has nodded off, on purpose or not, and about in a yawn on its way to someone. */
function snores(game: Game): Placed[] {
  return [
    ...game.sim.f.flatMap((f) => {
      const m = f.st === 'attack' && f.mv ? moveOf(f.ch, f.mv, f.amp) : null,
        v = game.views[f.id],
        napping = v.expr === 'asleep' && (f.st === 'win' || (f.st === 'dead' && !f.hidden));
      return f.st === 'asleep' || napping || ((m?.rest || m?.through) && f.t > m.s / 2)
        ? dozing(v.j.head, game.t)
        : [];
    }),
    ...game.sim.proj
      .filter((q) => shotOf(q) === 'cloud')
      .flatMap((q) =>
        [0, 1, 2].map((i): Placed => {
          const a = q.t * 0.05 + i * 2.1,
            grow = Math.min(1, q.t / 24) * (q.amp ? 1.45 : 1);
          return {
            id: 'zed',
            x: q.x + Math.sin(a) * 40 * grow,
            y: q.y + (Math.sin(a * 1.3 + i) * 30 - 6) * grow,
            z: 40 * grow,
            s: (0.75 + i * 0.16) * grow,
            ry: Math.sin(a) * 0.5,
            rz: Math.sin(a * 0.8 + i) * 0.35,
          };
        }),
      ),
  ];
}

/** What whoever is coming on, or celebrating, has brought along. */
function onstage({ screen, bill, views, encore, sim }: Game): Placed[] {
  if (screen === 'fight' && encore)
    return encore.turn.set?.(encore.n, site(views[sim.winner], encore.home, encore.dir)) ?? [];
  if (screen !== 'versus') return [];
  const { shot, t } = entering(bill!);
  if (shot === 2) return [];
  return ENTRANCES[bill!.cast[shot]].set?.(t, site(views[shot], shot ? HOME : -HOME, shot ? -1 : 1)) ?? [];
}

/** The killing under way, as its props need to know it. */
function scene({ sim: s, views, t, p }: Game, { who, part, n }: Reel): Prop {
  return {
    own: views[who],
    foe: views[who ? 0 : 1],
    f: s.f[who],
    part,
    n,
    t,
    open: p.gone,
    dir: s.mark.dir,
    mark: s.mark.x,
  };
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
        open: game.p.gone,
        dir: s.mark.dir,
        mark: s.mark.x,
      },
    ]);
}

/** Get everything ready for the pictures of one tick: the world and the characters, and the HUD or menu on top. */
export function arrange(game: Game) {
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
    seen = order.filter((i) => !s.f[i].hidden);
  // what a scene draws can be anywhere
  const box: Box = [1e9, 1e9, -1e9, -1e9];
  for (const b of [fx.bitsBox(), ...seen.map((i) => game.views[i].trailBox())])
    if (b) {
      widen(box, b[0], b[1]);
      widen(box, b[2], b[3]);
    }
  world.front.paint(
    cam,
    (c) => {
      shown.begin(c);
      if (game.xray) return;
      for (const i of seen) game.views[i].drawTrail(c);
      for (const [cut, p] of on) {
        c.save();
        cut.draw?.(c, p);
        c.restore();
      }
      fx.drawBits(c);
    },
    on.some(([cut]) => cut.draw) ? null : box,
  );
  world.set([
    ...lasso(game),
    ...bats(game),
    ...(game.p.gone && game.p.world ? solids(game.p.world, game.p.gone, game.t, game.p.turn) : []),
    ...snores(game),
    ...runners(game),
    ...on.flatMap(([cut, p]) => cut.set?.(p) ?? []),
    ...(game.screen === 'ending' ? endingOf(s.f[0].ch).set(game.tale.n) : []),
    ...onstage(game),
    ...game.antics.placed,
  ]);
  const lit = world.shots.update(s.proj, game.views, game.t, s.arena.def.half);
  if (lit) world.glow(lit);
  world.shots.root.visible = !game.xray;
  world.bleed(fx, game.scale * cam.z, !game.xray);
  game.p.lens = fx.lens;
  game.p.curtain = game.screen === 'fight' ? curtain(s) : null;
  world.arrange(
    cam,
    game.p,
    seen.map((i) => ({ i, flat: s.f[i].flat && s.f[i].st === 'dead' })),
    game.scale,
  );
  const h = game.hudC,
    d = $('hud').width / W;
  h.setTransform(d, 0, 0, d, 0, 0);
  h.clearRect(0, 0, W, H);
  if (game.screen === 'fight') {
    game.hud.draw(h, s, game.t, game.practicing);
    if (game.practicing && !game.paused) practice(game, h);
    if (s.phase === 'end' && game.tally >= 0) results(game, h);
    if (game.paused) pauseMenu(game, h);
  } else if (game.screen === 'title') title(game, h);
  else if (game.screen === 'arena') arena(game, h);
  else if (game.screen === 'versus') versus(game, h);
  else if (game.screen === 'ladder') ladder(game, h);
  else if (game.screen === 'ending') ending(game, h);
  else select(game, h);
  if (game.showInput) overlay(game, h);
  // some browsers only unlock audio on a click or key press, never on a controller button
  if (game.snd.refused && !game.snd.muted && (game.screen !== 'fight' || game.paused))
    text(h, 'CLICK OR PRESS ANY KEY ONCE FOR SOUND', 640, 128, 28, '#8ff4ff', { al: 'center', skew: 0 });
}
