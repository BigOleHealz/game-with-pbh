// A look made from a rigged 3D model instead of drawing code.
import type { FighterView } from '../fighterView.ts';
import type { MoveId } from '../moves.ts';
import { CROUCH, type Atk, type Pose } from '../poses.ts';
import type { Puppet } from '../puppet.ts';
import type { C2, Look, Palette } from '../rig.ts';

/** What sets one model apart from another. Anything left out comes from the shared brawler below. */
export interface ModelLook {
  /** Height in world units, hat included. */
  height: number;
  /** Where the sleeves end, in model units from the middle of the body. Arms below this are bare skin. */
  sleeve: number;
  /** rim, glow and glow2 light the fighter. a dyes the second player's clothes. */
  pal: [Partial<Palette>, Partial<Palette>];
  poses?: Record<string, Pose>;
  attacks?: Partial<Record<MoveId, Atk>>;
  finisher: Look['finisher'];
  drawShot: Look['drawShot'];
}

export const brawler: Record<string, Pose> = {
  idle: [10, -6, 40, 128, 58, 122, 30, -14, -24, -46, 0, 0],
  walk: [14, -6, 36, 120, 54, 116, 0, 0, 0, 0, 0, 0],
  crouch: [30, -14, 50, 135, 60, 130, ...CROUCH, 0, 0],
  jump: [12, 0, 70, 140, 40, 120, 78, -42, 26, -60, 0, 0],
  dash: [38, -26, -40, 40, -50, 30, 70, 5, -50, -75, 0, 0],
  block: [-2, 8, 74, 168, 66, 160, 30, -15, -28, -48, 0, 0],
  hurt: [-24, -30, -30, 30, -60, 5, 30, -2, -30, -45, 0, 0],
  launched: [-20, -30, -120, -150, 150, 190, 50, 10, 15, -40, -65, 0],
  down: [-4, -12, 160, 175, -40, -70, 12, -10, 34, -30, -88, 0],
  getup: [46, 10, 40, 20, 10, 40, ...CROUCH, 0, 0],
  dizzy: [16, 34, 8, 16, -8, 8, 20, -8, -16, -34, 0, 0],
  held: [-14, -30, -30, -10, 30, 20, 16, -10, -10, -30, 0, 0],
  win: [-8, -16, -24, 60, 160, 178, 16, 2, -16, -14, 0, 0],
  dead: [-4, -30, 165, 150, -60, -90, 6, -30, 28, 4, -89, 0],
};
export const strikes: Record<MoveId, Atk> = {
  lp: {
    wind: [6, 0, -20, 110, 50, 120, 30, -12, -26, -50, 0, 0],
    hit: [26, -8, 88, 90, 30, 126, 48, 0, -36, -54, 0, 0],
  },
  hp: {
    wind: [-18, -4, -70, 40, 66, 130, 16, -18, -30, -48, 0, 0],
    hit: [40, -12, 94, 92, -50, 40, 64, -4, -46, -58, 0, 0],
  },
  lk: {
    wind: [-8, 0, 20, 110, 30, 110, 92, -20, -8, -24, 0, 0],
    hit: [-30, 14, -10, 80, 10, 90, 106, 98, -6, -16, 0, 0],
  },
  cl: {
    wind: [26, -8, -10, 95, 40, 118, ...CROUCH, 0, 0],
    hit: [42, -18, 78, 84, 20, 116, ...CROUCH, 0, 0],
  },
  chp: {
    wind: [48, 0, -40, 10, 40, 100, ...CROUCH, 0, 0],
    hit: [-16, -24, 164, 178, -40, 50, 26, 0, -20, -34, 0, 0],
  },
  clk: {
    wind: [30, -10, 45, 110, 20, 104, ...CROUCH, 0, 0],
    hit: [-30, 16, -30, 10, -60, -10, 72, 78, 62, -84, 0, 0],
  },
  air: {
    wind: [-12, 0, 160, 200, 60, 130, 80, -50, 30, -60, 0, 0],
    hit: [46, 0, 56, 44, 10, 90, 58, -60, -8, -70, 0, 0],
  },
  sp: {
    wind: [-16, -8, 170, 215, 70, 100, 40, -20, -26, -40, 0, 0],
    hit: [44, -10, 72, 56, -50, 20, 62, -4, -44, -58, 0, 0],
  },
  fsp: {
    wind: [28, -10, -60, 40, 50, 120, 60, -28, -34, -66, 0, 0],
    hit: [54, -36, 96, 92, -70, -20, 80, 14, -62, -80, 0, 0],
  },
  super: {
    wind: [36, -14, -60, 20, -50, 30, 66, -20, -44, -72, 0, 0],
    hit: [50, -32, 94, 90, 76, 84, 80, 14, -62, -80, 0, 0],
  },
};
/** Fists come undone when a fighter is hurt. */
const LIMP = { cool: 1, rage: 1, hurt: 0.35, dead: 0.2 };
const base: Palette = {
  skin: '#e8b89a',
  skinS: '#8d4a5c',
  a: '#8a8296',
  aS: '#2a2140',
  b: '#c22a1a',
  bS: '#5a0a1c',
  hair: '#4a3424',
  hairS: '#1c1010',
  rim: '#ffd9a0',
  glow: '#ffb43a',
  glow2: '#ff2a5a',
};

export function modelLook(m: Puppet, d: ModelLook): Look {
  const poses = { ...brawler, ...d.poses };
  /** Select screen and cut-in portraits, kept because they are large and hold still. */
  const busts = new Map<string, HTMLCanvasElement>();
  const px = (v: number) => v * m.scale;
  const nothing = () => {};

  function bust(v: FighterView, face: number, density: number) {
    const rage = v.expr === 'rage',
      half = px(0.36),
      size = Math.min(1600, Math.ceil(half * 2 * density)),
      key = [v.pal === look.pal[1], face, rage, size, Math.round(v.dmg * 5)].join();
    let c = busts.get(key);
    if (!c) {
      const pose = [0, rage ? 9 : 0, -8, 0, 8, 0, 0, 0, 0, 0, 0, 0];
      const shot = m.render({
        pose,
        face,
        hip: { x: 0, y: 0 },
        mid: { x: face * px(0.03), y: -px(0.81) }, // about eye level
        half,
        density: size / half / 2,
        dmg: v.dmg,
        turn: 34,
        headTurn: rage ? 44 : 50,
        fist: 1,
        alt: v.pal === look.pal[1],
        sleeve: d.sleeve,
        rim: v.pal.rim,
        tint: v.pal.a,
        ink: 0.9,
      });
      c = document.createElement('canvas');
      c.width = c.height = shot.size;
      c.getContext('2d')!.drawImage(shot.image, 0, 0);
      if (busts.size > 12) busts.delete(busts.keys().next().value!);
      busts.set(key, c);
    }
    return { c, half };
  }

  const look: Look = {
    dim: {
      thigh: m.length('thighR', 'shinR'),
      shin: m.length('shinR', 'footR'),
      torso: m.length('pelvis', 'neck'),
      ua: m.length('uarmR', 'farmR', 1.14),
      fa: m.length('farmR', 'handR', 1.14) + m.length('handR', 'fingR', 1.42),
      head: 32,
      neck: m.length('neck', 'head') + px(0.1),
    },
    pal: [
      { ...base, ...d.pal[0] },
      { ...base, ...d.pal[1] },
    ],
    poses,
    attacks: { ...strikes, ...d.attacks },
    finisher: d.finisher,
    shoulders: [-18, 20, px(0.07)],
    hips: [-8, 8],
    neck: [14, 12],
    headScale: 1,
    auraWidth: 58,
    tailColor: (p) => p.aS,
    chains: () => ({ back: [], scarf: [], tails: [] }),
    drape: nothing,
    trail(j) {
      const l = Math.hypot(j.h1.x - j.e1.x, j.h1.y - j.e1.y) || 1,
        nx = (-(j.h1.y - j.e1.y) / l) * 17,
        ny = ((j.h1.x - j.e1.x) / l) * 17;
      return { a: { x: j.h1.x + nx, y: j.h1.y + ny }, b: { x: j.h1.x - nx, y: j.h1.y - ny } };
    },
    drawBody(v, c) {
      const t = c.getTransform(),
        density = Math.hypot(t.a, t.b),
        half = 285,
        mid = { x: (v.j.hip.x + v.j.chest.x) / 2, y: (v.j.hip.y + v.j.chest.y) / 2 };
      const shot = m.render({
        pose: v.pose,
        face: v.face,
        hip: v.j.hip,
        mid,
        half,
        density,
        dmg: Math.min(1, v.dmg * 0.9 + v.bloody * 0.4),
        turn: 34,
        headTurn: 30,
        fist: LIMP[v.expr],
        alt: v.pal === look.pal[1],
        sleeve: d.sleeve,
        rim: v.pal.rim,
        tint: v.pal.a,
        ink: 2.6,
      });
      c.drawImage(shot.image, 0, 0, shot.size, shot.size, mid.x - half, mid.y - half, half * 2, half * 2);
    },
    drawBack: nothing,
    drawArm: nothing,
    drawLeg: nothing,
    drawTorso: nothing,
    drawHead(v, c: C2) {
      const t = c.getTransform(),
        left = t.a < 0,
        { c: img, half } = bust(v, left ? -1 : 1, Math.hypot(t.a, t.b)),
        r = half * 0.8;
      c.save();
      if (left) c.scale(-1, 1); // drawn facing the right way already, so writing isn't mirrored
      c.drawImage(img, -r, -r, r * 2, r * 2);
      c.restore();
    },
    drawShot: d.drawShot,
  };
  return look;
}
