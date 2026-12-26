// A look made from a rigged 3D model instead of drawing code.
import { FACES, type Acting, type Expr, type Face } from '../acting.ts';
import type { FighterView } from '../fighterView.ts';
import type { Basic, MoveId } from '../moves.ts';
import { CROUCH, type Atk, type Pose } from '../poses.ts';
import { HANDS } from '../hands.ts';
import type { Puppet, Shot3 } from '../puppet.ts';
import { TURNED, type C2, type Grapple, type Look, type Palette } from '../rig.ts';
import type { Show } from '../ultimates/show.ts';
import type { Slab } from '../world/crust.ts';
import type { Carried } from '../world/katana.ts';
import type { Worn } from '../world/regalia.ts';

/** What sets one model apart from another. Anything left out comes from the shared brawler below. */
export interface ModelLook {
  /** Height in world units, hat included. */
  height: number;
  /** Where the sleeves end, in model units from the middle of the body. Arms below this are bare skin. */
  sleeve: number;
  /** Whose fingers are a person's own: they get nails and creases, and lose what cutting them apart left behind. */
  hands?: 'bare';
  /** The arm with an iron plate over its shoulder, which rides up less far than the arm does. */
  plate?: 'L' | 'R';
  /** Short hair of which single strands stand out, and not whole locks. Under a hat, none grows on the hat. */
  hair?: 'short' | 'under a hat';
  /** No shoes, only socks, which reach up to this height, in model units. */
  socks?: number;
  /** Boxers, up to this height, where the clothes let the body show at the waist. */
  boxers?: number;
  /** A shirt tucked into a belt under a waistcoat that swings: how high the belt reaches, in front and at the back. */
  belt?: readonly [front: number, back: number];
  /** The foot of a tuft that the scan left standing off the head like a horn, in model units. It is laid down. */
  horn?: readonly [number, number, number];
  /** The second player's clothes, trimmings, seams and hair each get a colour of their own. */
  dyes?: readonly string[];
  /** A sword, in the near hand. Poses say where it points. */
  carries?: () => Carried;
  /** What is worn on the head, but no part of it. */
  wears?: () => Worn;
  /** See `Look.close`. */
  close?: number;
  sharp?: boolean;
  finisherTrail?: Look['finisherTrail'];
  /** How many degrees from straight ahead the face can still be seen, if a hood hides it from further round. */
  hood?: number;
  /** Fur from head to toe: the second player's is dyed all over. */
  coat?: boolean;
  /** For a second player who is another colour all over: what the skin, the reds and golds, and the pale cloth become. */
  tones?: Shot3['tones'];
  /** Where the slabs of a fighter with the `plates` trait grow, the first to go last. */
  crust?: readonly Slab[];
  /** What a portrait shows: how high up the eyes are, and half its height. In model units. */
  bust?: { eyes: number; half: number };
  /** Skin that shows through torn clothes, if it differs from the shared one. */
  skin?: string;
  /** rim, glow and glow2 light the fighter. a dyes the second player's clothes. */
  pal: [Partial<Palette>, Partial<Palette>];
  poses?: Record<string, Pose>;
  acting: Acting;
  faces?: Partial<Record<Expr, Partial<Face>>>;
  /** Punches and kicks. */
  basics: Record<Basic, Atk>;
  /** The down and back specials are each fighter's own. */
  attacks: Partial<Record<MoveId, Atk>> & Record<'dsp' | 'bsp', Atk>;
  /** Specials that share their numbers with someone else's, but not their looks. Scenes keep to the plain ones. */
  own?: Partial<Record<'sp' | 'fsp', Atk>>;
  throws: Record<'fwd' | 'back', Grapple>;
  finisher: Look['finisher'];
  ultra(attacks: Record<MoveId, Atk>, poses: Record<string, Pose>): Show;
}

export const brawler: Record<string, Pose> = {
  idle: [8, -4, 12, 130, 46, 120, -14, -34, 24, -8, 0, 0],
  walk: [12, -4, 10, 128, 42, 116, 0, 0, 0, 0, 0, 0],
  crouch: [30, -14, 50, 135, 60, 130, ...CROUCH, 0, 0],
  jump: [12, 0, 70, 140, 40, 120, 26, -60, 78, -42, 0, 0],
  dash: [38, -26, -40, 40, -50, 30, -50, -75, 70, 5, 0, 0],
  block: [-2, 8, 74, 168, 66, 160, -28, -48, 30, -15, 0, 0],
  hurt: [-24, -30, -30, 30, -60, 5, -30, -45, 30, -2, 0, 0],
  launched: [-20, -30, -120, -150, 150, 190, 50, 10, 15, -40, -65, 0],
  down: [-4, -12, 160, 175, -40, -70, 12, -10, 34, -30, -88, 0],
  getup: [46, 10, 40, 20, 10, 40, ...CROUCH, 0, 0],
  dizzy: [16, 34, 8, 16, -8, 8, -16, -34, 20, -8, 0, 0],
  held: [-14, -30, -30, -10, 30, 20, -10, -30, 16, -10, 0, 0],
  win: [-8, -16, -24, 60, 160, 178, -16, -14, 16, 2, 0, 0],
  dead: [-4, -30, 165, 150, -60, -90, 6, -30, 28, 4, -89, 0],
};
/** Plain blows. The shared specials use these, and so do throws, ultimates and finishers. */
export const strikes: Record<Exclude<MoveId, 'dsp' | 'bsp'>, Atk> = {
  lp: {
    wind: [6, 0, -20, 110, 50, 120, -26, -50, 30, -12, 0, 0],
    hit: [26, -8, 88, 90, 30, 126, -36, -54, 48, 0, 0, 0],
  },
  hp: {
    wind: [-18, -4, -70, 40, 66, 130, -30, -48, 16, -18, 0, 0],
    hit: [40, -12, 94, 92, -50, 40, -46, -58, 64, -4, 0, 0],
  },
  lk: {
    wind: [-8, 0, 20, 110, 30, 110, 92, -20, -8, -24, 0, 0],
    hit: [-30, 14, -10, 80, 10, 90, 106, 98, -6, -16, 0, 0],
    still: true,
  },
  cl: {
    wind: [26, -8, -10, 95, 40, 118, ...CROUCH, 0, 0],
    hit: [42, -18, 78, 84, 20, 116, ...CROUCH, 0, 0],
  },
  chp: {
    wind: [48, 0, -40, 10, 40, 100, ...CROUCH, 0, 0],
    hit: [-16, -24, 164, 178, -40, 50, -20, -34, 26, 0, 0, 0],
  },
  clk: {
    wind: [30, -10, 45, 110, 20, 104, ...CROUCH, 0, 0],
    hit: [-30, 16, -30, 10, -60, -10, 72, 78, 62, -84, 0, 0],
    still: true,
  },
  alp: {
    wind: [0, 0, -30, 110, 50, 120, 24, -62, 76, -44, 0, 0],
    hit: [34, -10, 78, 80, 20, 120, -14, -80, 62, -58, 0, 0],
  },
  alk: {
    wind: [-10, 0, 30, 120, 40, 110, 88, -40, 60, -70, 0, 0],
    hit: [-24, 12, -20, 60, 20, 90, 74, 66, 40, -86, 0, 0],
    still: true,
  },
  ahp: {
    wind: [-12, 0, 160, 200, 60, 130, 30, -60, 80, -50, 0, 0],
    hit: [46, 0, 56, 44, 10, 90, -8, -70, 58, -60, 0, 0],
  },
  sp: {
    wind: [-16, -8, 170, 215, 70, 100, -26, -40, 40, -20, 0, 0],
    hit: [44, -10, 72, 56, -50, 20, -44, -58, 62, -4, 0, 0],
  },
  fsp: {
    wind: [28, -10, -60, 40, 50, 120, -34, -66, 60, -28, 0, 0],
    hit: [54, -36, 96, 92, -70, -20, -62, -80, 80, 14, 0, 0],
  },
  super: {
    wind: [36, -14, -60, 20, -50, 30, -44, -72, 66, -20, 0, 0],
    hit: [50, -32, 94, 90, 76, 84, -62, -80, 80, 14, 0, 0],
  },
};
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
  const poses = { ...brawler, ...d.poses },
    plain = { ...strikes, ...d.attacks },
    attacks = { ...plain, ...d.basics, ...d.own };
  m.carries = d.carries;
  m.wears = d.wears;
  /** Select screen portraits, kept because they are large and hold still. */
  const busts = new Map<string, HTMLCanvasElement>();
  const px = (v: number) => v * m.scale;
  const nothing = () => {};

  function bust(v: FighterView, face: number, density: number) {
    const rage = v.expr === 'rage',
      half = px(d.bust?.half ?? 0.28),
      size = Math.min(1600, Math.ceil(half * 2 * density)),
      key = [v.pal === look.pal[1], face, v.expr, size, Math.round(v.dmg * 5), v.wounds.key].join();
    let c = busts.get(key);
    if (!c) {
      const pose = [0, rage ? 9 : 0, -8, 0, 8, 0, 0, 0, 0, 0, 0, 0];
      const shot = m.render({
        pose,
        face,
        hip: { x: 0, y: 0 },
        mid: { x: face * px(0.03), y: -px(d.bust?.eyes ?? 0.795) }, // about eye level
        half,
        density: size / half / 2,
        dmg: v.dmg * 0.8,
        wounds: v.wounds,
        flesh: d.skin ?? base.skin,
        turn: 34,
        headTurn: rage ? 44 : 50,
        hold: [HANDS.fist, HANDS.fist],
        gaze: [9, 0],
        alt: v.pal === look.pal[1],
        coat: d.coat,
        dyes: d.dyes,
        tones: d.tones,
        sleeve: d.sleeve,
        rim: v.rim ?? v.pal.rim,
        tint: v.pal.a,
        ink: 0.45,
        mood: { ...FACES[v.expr], ...d.faces?.[v.expr] },
        tick: 0,
        glow: v.pal.glow,
        aura: 0,
        trim: v.pal.b,
      });
      c = document.createElement('canvas');
      c.width = c.height = shot.size;
      c.getContext('2d')!.drawImage(shot.image, 0, 0);
      if (busts.size > 12) busts.delete(busts.keys().next().value!);
      busts.set(key, c);
    }
    return c;
  }

  const figure = (v: FighterView): Shot3 => ({
    pose: v.pose,
    face: v.face,
    hip: v.j.hip,
    mid: { x: (v.j.hip.x + v.j.chest.x) / 2, y: (v.j.hip.y + v.j.chest.y) / 2 },
    half: 285,
    density: 1,
    dmg: Math.min(1, v.dmg * 0.6 + v.bloody * 0.25),
    wounds: v.wounds,
    flesh: d.skin ?? base.skin,
    turn: TURNED,
    headTurn: TURNED + v.cheat,
    twist: v.twist,
    flare: v.flare,
    hold: v.grasp,
    // the eyes stay where they were
    gaze: [v.gaze[0] + v.cheat * 0.5, v.gaze[1]],
    alt: v.pal === look.pal[1],
    coat: d.coat,
    dyes: d.dyes,
    tones: d.tones,
    sleeve: d.sleeve,
    rim: v.pal.rim,
    tint: v.pal.a,
    ink: 1.3,
    hands: v.hands,
    feet: v.footing?.feet,
    about: v.about,
    mood: v.mood,
    tick: v.time,
    plates: v.plates,
    glow: v.pal.glow,
    aura: v.aura,
    trim: v.pal.b,
    armed: d.carries && {
      blood: Math.min(1, v.bloody * 1.2 + Math.max(0, v.dmg - 0.2) * 0.4),
      both: v.both,
      sheathed: v.sheathed,
    },
  });

  const look: Look = {
    dim: {
      thigh: m.length('thighR', 'shinR'),
      shin: m.length('shinR', 'footR'),
      torso: m.length('pelvis', 'neck'),
      ua: m.length('uarmR', 'farmR'),
      fa: m.length('farmR', 'palmR'),
      head: 32,
      neck: m.length('neck', 'head') + px(0.1),
    },
    pal: [
      { ...base, ...d.pal[0] },
      { ...base, ...d.pal[1] },
    ],
    poses,
    attacks,
    staged: plain,
    throws: d.throws,
    acting: d.acting,
    faces: d.faces,
    finisher: d.finisher,
    finisherTrail: d.finisherTrail,
    sharp: d.sharp,
    armed: !!d.carries,
    ultra: d.ultra(plain, poses),
    shoulders: [-18, 20, px(0.07)],
    hips: [-8, 8],
    neck: [14, 12],
    headScale: 1,
    hood: d.hood,
    auraWidth: 58,
    tailColor: (p) => p.aS,
    chains: () => ({ back: [], scarf: [], tails: [] }),
    drape: nothing,
    trail(j) {
      // the outer part of the blade
      if (d.carries)
        return {
          a: { x: j.h1.x + (j.tip.x - j.h1.x) * 0.35, y: j.h1.y + (j.tip.y - j.h1.y) * 0.35 },
          b: { ...j.tip },
        };
      const l = Math.hypot(j.h1.x - j.e1.x, j.h1.y - j.e1.y) || 1,
        nx = (-(j.h1.y - j.e1.y) / l) * 17,
        ny = ((j.h1.x - j.e1.x) / l) * 17;
      return { a: { x: j.h1.x + nx, y: j.h1.y + ny }, b: { x: j.h1.x - nx, y: j.h1.y - ny } };
    },
    close: d.close,
    actor: () => m.actor(false, d.crust),
    butcher: () => m.butcher,
    stand: (v, a) => a.pose(figure(v)),
    drawBody(v, c) {
      const t = c.getTransform(),
        o = { ...figure(v), density: Math.hypot(t.a, t.b) },
        { half, mid } = o,
        shot = m.render(o);
      c.drawImage(shot.image, 0, 0, shot.size, shot.size, mid.x - half, mid.y - half, half * 2, half * 2);
    },
    drawBack: nothing,
    drawArm: nothing,
    drawLeg: nothing,
    drawTorso: nothing,
    drawHead(v, c: C2) {
      const t = c.getTransform(),
        left = t.a < 0,
        img = bust(v, left ? -1 : 1, Math.hypot(t.a, t.b)),
        r = 56;
      c.save();
      if (left) c.scale(-1, 1); // drawn facing the right way already, so writing isn't mirrored
      c.drawImage(img, -r, -r, r * 2, r * 2);
      c.restore();
    },
  };
  return look;
}
