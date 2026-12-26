// What the things in things.ts sound like and spill when they hit, stick, bounce and break.
import type { Layer, Sound } from './audio.ts';
import type { Fx } from './fx.ts';
import type { Ev } from './sim.ts';
import type { ThingId } from './things.ts';

export interface Mess {
  fx: Fx;
  snd: Sound;
  shake(k: number): void;
}
type Happening = Extract<Ev, { e: 'object' }>['st'];
type Doing = (m: Mess, x: number, y: number) => void;

const EMBERS = ['#fff', '#ffd36a', '#ff7a1f', '#ff3a0a'],
  BRASS = ['#fff', '#ffe9a0', '#c9a94a'],
  STEEL = ['#fff', '#d8fff6', '#8fc8c0'],
  CHIPS = ['#d9b98a', '#8a5a34', '#5a3520'];
const either = () => (Math.random() < 0.5 ? 1 : -1);
const sparks = ({ fx }: Mess, x: number, y: number, n: number, c: string[]) => {
  for (const d of [1, -1]) fx.sparks(x, y, d, n, c);
};
const play = ({ snd }: Mess, ...layers: Layer[]) => snd.play(layers);

const SPLAT: Partial<Record<Happening, Doing>> = {
  land(m, x) {
    m.fx.splash(x, 14, 1.1);
    play(m, ['splat', 0.4], ['thud', 0.4]);
  },
};
const DOES: Record<ThingId, Partial<Record<Happening, Doing>>> = {
  bell: {
    stick(m, x, y) {
      m.snd.gong();
      play(m, ['clang', 1], ['skull', 0.6, 0.02]);
      m.fx.ring(x, y - 50, 170, BRASS[1]);
      m.fx.ring(x, y - 50, 300, BRASS[2]);
      sparks(m, x, y - 50, 20, BRASS);
      // it was a tight fit
      m.fx.gore.spill(x, y, either(), 3, 0.7, ['tooth', 'eye', 'meat']);
      m.shake(16);
    },
    land(m, x) {
      m.fx.splash(x, 26, 1.4);
      m.fx.ring(x, 0, 110, BRASS[2]);
      play(m, ['clang', 0.7], ['thud', 0.7]);
      m.shake(10);
    },
    crack(m, x, y) {
      m.snd.gong();
      play(m, ['clang', 0.6]);
      sparks(m, x, y - 60, 10, BRASS);
      m.shake(6);
    },
    break(m, x, y) {
      m.snd.gong();
      play(m, ['clang', 1], ['shatter', 0.7]);
      m.fx.ring(x, y - 50, 240, BRASS[1]);
      sparks(m, x, y - 50, 40, BRASS);
      m.shake(16);
    },
  },
  pole: {
    stick(m, x, y) {
      // out of the back, with whatever was on the way
      play(m, ['stab', 1], ['rip', 0.7, 0.02], ['spine', 0.6, 0.04], ['gush', 0.6, 0.1]);
      for (const d of [1, -1]) m.fx.blood(x, y, d, 30, 1, 0.7);
      m.fx.gutSpill(x, y, either(), 2);
      m.fx.gore.spill(x, y, either(), 3, 0.9, ['spine', 'liver', 'bone']);
      m.shake(12);
    },
    land(m, x) {
      play(m, ['wood', 0.8], ['clink', 0.4, 0.03]);
      m.fx.splash(x, 10);
    },
    crack(m, x, y) {
      play(m, ['wood', 0.7], ['snap', 0.4]);
      sparks(m, x, y - 20, 8, CHIPS);
    },
    break(m, x, y) {
      play(m, ['snap', 1], ['wood', 1, 0.02], ['clink', 0.6, 0.12]);
      sparks(m, x, y - 20, 26, CHIPS);
      m.fx.gore.spill(x, y - 20, either(), 2, 0.8, ['bone', 'tooth']);
      m.shake(7);
    },
  },
  scalpel: {
    stick(m, x, y) {
      play(m, ['slice', 1], ['stab', 0.9, 0.02], ['gush', 0.7, 0.08]);
      for (const d of [1, -1]) m.fx.blood(x, y, d, 26, 1, 1);
      m.fx.gutSpill(x, y, either(), 2);
      m.fx.gore.spill(x, y, either(), 3, 0.9, ['kidney', 'strip', 'stomach']);
      m.shake(11);
    },
    land(m, x) {
      play(m, ['clang', 0.5], ['clink', 0.7, 0.05]);
      sparks(m, x, -8, 8, STEEL);
    },
    crack(m, x, y) {
      play(m, ['clink', 0.9], ['slide', 0.3]);
      sparks(m, x, y - 20, 12, STEEL);
    },
    break(m, x, y) {
      play(m, ['snap', 0.9], ['clang', 0.9, 0.02], ['clink', 0.7, 0.14]);
      sparks(m, x, y - 20, 30, STEEL);
      m.shake(7);
    },
  },
  lantern: {
    break(m, x, y) {
      m.snd.crash();
      play(m, ['flame', 0.9, 0.04]);
      m.fx.rubble(x, y, 12);
      sparks(m, x, Math.min(y, -30), 40, EMBERS);
      m.fx.ring(x, Math.min(y, -30), 210, EMBERS[1]);
      m.shake(15);
    },
  },
  head: {
    ...SPLAT,
    bounce(m, x, y) {
      play(m, ['splat', 0.55], ['skull', y ? 0.6 : 0.3], ['balloon', 0.12]);
      m.fx.blood(x, y - 40, either(), 14, 0.7, 2);
      m.fx.gore.spill(x, y - 40, either(), y ? 3 : 1, 0.6, ['tooth', 'strip', 'eye']);
      if (!y) m.fx.splash(x, 16, 1.2);
      m.shake(y ? 7 : 4);
    },
    crack(m, x, y) {
      play(m, ['crunch', 0.6], ['wet', 0.6]);
      m.fx.gutHit(x, y - 40, either(), 4);
    },
    break(m, x, y) {
      play(m, ['skull', 1], ['pop', 1, 0.02], ['splat', 1, 0.03]);
      m.fx.butcher(x, y, 1);
      m.fx.gore.spill(x, y - 40, either(), 4, 1, ['eye', 'brain', 'jaw', 'eye']);
      m.shake(12);
    },
  },
  fish: {
    ...SPLAT,
    stick(m, x, y) {
      play(m, ['teeth', 1], ['chew', 0.9, 0.05], ['wet', 0.8]);
      m.fx.gutHit(x, y, either(), 5);
      for (const d of [1, -1]) m.fx.blood(x, y, d, 18, 0.8);
      m.shake(9);
    },
    bounce(m, x, y) {
      play(m, ['smack', 0.4], ['wet', 0.5], ['teeth', 0.35, 0.05]);
      m.fx.splash(x, 12, 1.1);
      if (y) m.fx.blood(x, y, either(), 8, 0.6);
      m.shake(3);
    },
    crack(m, x, y) {
      play(m, ['squish', 0.8], ['teeth', 0.4]);
      m.fx.blood(x, y - 20, either(), 12, 0.6);
    },
    break(m, x, y) {
      play(m, ['pop', 0.8], ['splat', 0.9], ['gush', 0.6, 0.05]);
      // it had eaten
      for (const d of [1, -1]) m.fx.gutSpill(x, y - 25, d, 1);
      m.fx.gore.spill(x, y - 25, either(), 4, 0.9, ['eye', 'bone', 'jaw', 'tooth']);
      m.fx.blood(x, y - 25, either(), 26, 0.9, 2);
      m.shake(8);
    },
  },
};

/** Something happened to one of the arena's objects. False if it isn't one of these, or has nothing special here. */
export function mess(m: Mess, { kind, st, x, y }: Extract<Ev, { e: 'object' }>) {
  const does = DOES[kind as ThingId]?.[st];
  does?.(m, x, y);
  return !!does;
}

/** What is stuck to someone hurts them again. */
export function gnaw(m: Mess, kind: string, x: number, y: number) {
  const d = either();
  if (kind === 'fish') {
    play(m, ['chew', 0.7], ['wet', 0.4]);
    m.fx.gutHit(x, y, d, 4);
    m.fx.blood(x, y, d, 14, 0.7);
    m.shake(4);
  } else {
    play(m, ['drip', 0.5], ['squish', 0.3]);
    m.fx.blood(x, y, d, 9, 0.4, 2);
    m.fx.gore.spill(x, y, d, 1, 0.4, ['strip']);
  }
}
/** Someone pulls it out. Not all of them stays in. */
export function pull(m: Mess, x: number, y: number) {
  play(m, ['stretch', 0.8], ['rip', 0.9, 0.1], ['gush', 0.7, 0.18]);
  for (const d of [1, -1]) {
    m.fx.blood(x, y, d, 30, 0.9, 1.4);
    m.fx.gutSpill(x, y, d, 1);
  }
  m.shake(9);
}
export function scorch(m: Mess, x: number) {
  play(m, ['flame', 0.3]);
  sparks(m, x, -30, 7, EMBERS);
  m.fx.mist(x, -60, 1, 0.8);
}
