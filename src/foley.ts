// The raw sounds of the fight, built from noise and sine waves. Pure maths: no browser audio here, so it can
// be tested in Node. audio.ts layers these into hits. Each sound has several takes, no two the same.

export const RATE = 44100;

/** Numbers from 0 to 1 that are the same on every run, so that the tests hear what the players hear. */
export function dice(seed: number) {
  let a = seed | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Band = 'low' | 'band' | 'high';
/** How loud, `k` of the way through. */
type Shape = (k: number) => number;
/** Sudden, then dying away. Higher `n` dies faster. */
const fall =
  (n = 5): Shape =>
  (k) =>
    Math.exp(-n * k) * (1 - k);
/** Swells to its loudest at `peak`, then away. */
const swell =
  (peak: number): Shape =>
  (k) =>
    (k < peak ? k / peak : (1 - k) / (1 - peak)) ** 2;

/** A stretch of sound being built. Times are seconds, pitches Hz. */
export class Take {
  d: Float32Array<ArrayBuffer>;
  rnd: () => number;
  constructor(seconds: number, seed: number) {
    this.d = new Float32Array(Math.ceil(seconds * RATE));
    this.rnd = dice(seed);
  }
  /** A number from a to b. */
  in(a: number, b: number) {
    return a + (b - a) * this.rnd();
  }
  /** Filtered noise, sliding from pitch f0 to f1. Higher q is narrower, closer to a note. */
  noise(at: number, len: number, band: Band, f0: number, f1: number, q: number, v: number, shape = fall()) {
    const { d, rnd } = this,
      from = Math.floor(at * RATE),
      n = Math.floor(len * RATE),
      k = 1 / q;
    let a = 0,
      b = 0,
      g = 0;
    for (let i = 0; i < n && from + i < d.length; i++) {
      if (i % 32 === 0) g = Math.tan((Math.PI * Math.min(18000, f0 * (f1 / f0) ** (i / n))) / RATE);
      const x = rnd() * 2 - 1,
        h = (x - (k + g) * a - b) / (1 + g * (g + k)),
        m = g * h + a,
        l = g * m + b;
      a = g * h + m;
      b = g * m + l;
      d[from + i] += v * shape(i / n) * (band === 'low' ? l : band === 'band' ? m * k : h);
    }
  }
  /** A sine that starts at f0 and drops quickly to f1, like a struck drum. */
  drum(at: number, len: number, f0: number, f1: number, v: number, drop = 9) {
    const { d } = this,
      from = Math.floor(at * RATE),
      n = Math.floor(len * RATE);
    let ph = 0;
    for (let i = 0; i < n && from + i < d.length; i++) {
      const k = i / n;
      ph += (2 * Math.PI * (f1 + (f0 - f1) * Math.exp(-drop * k))) / RATE;
      d[from + i] += v * Math.sin(ph) * Math.min(1, i / 40) * fall(4)(k);
    }
  }
  /** Something hard ringing at several pitches at once. The higher ones die sooner. */
  ring(at: number, len: number, pitches: number[], v: number) {
    const { d } = this,
      from = Math.floor(at * RATE);
    pitches.forEach((f, p) => {
      const n = Math.floor((len / (1 + p * 0.35)) * RATE),
        w = (2 * Math.PI * f) / RATE,
        amp = v / (1 + p * 0.4),
        ph = this.in(0, 6);
      for (let i = 0; i < n && from + i < d.length; i++)
        d[from + i] += amp * Math.sin(ph + w * i) * Math.min(1, i / 20) * fall(6)(i / n);
    });
  }
  /** One bone breaking: a click, and a short dry knock after it. */
  bone(at: number, v: number) {
    const f = this.in(700, 1500);
    this.noise(at, 0.006, 'high', 2500, 2500, 0.8, v * 1.2);
    this.ring(at, 0.045, [f, f * 1.62, f * 2.41, f * 3.7], v * 0.55);
    this.noise(at, 0.03, 'band', f * 2.4, f, 2, v);
  }
  /** One blob of something wet. Its pitch slides up or down, which is what makes it sound like a mouth. */
  blob(at: number, v: number) {
    const f = this.in(260, 950),
      to = f * (this.rnd() < 0.6 ? this.in(1.4, 2.4) : this.in(0.4, 0.7));
    this.noise(at, this.in(0.025, 0.08), 'band', f, to, this.in(5, 9), v * 3, swell(0.25));
  }
  /** A chip of stone landing. */
  chip(at: number, v: number) {
    const f = this.in(420, 1900);
    this.ring(at, 0.05, [f, f * 1.37, f * 2.23], v * 0.4);
    this.noise(at, 0.04, 'band', f * 1.6, f * 0.8, 2.5, v);
  }
  /** `n` of something between two moments, bunched up early on, each quieter than the last or so. */
  many(n: number, from: number, to: number, one: (at: number, v: number) => void) {
    for (let i = 0; i < n; i++) {
      const k = (i + this.rnd()) / n;
      one(from + (to - from) * k ** 1.4, (1 - k * 0.75) * this.in(0.6, 1));
    }
  }
  /** Push it into soft clipping by `drive`, bring the peak to 0.9 and take the click off the end. */
  done(drive: number) {
    const { d } = this;
    let top = 0;
    for (const x of d) top = Math.max(top, Math.abs(x));
    const g = drive / (top || 1),
      out = 0.9 / Math.tanh(drive),
      end = Math.min(d.length, 400);
    for (let i = 0; i < d.length; i++)
      d[i] = Math.tanh(d[i] * g) * out * Math.min(1, (d.length - 1 - i) / end);
    return d;
  }
}

interface Recipe {
  /** Seconds. */
  len: number;
  takes: number;
  drive: number;
  make(t: Take): void;
}
const recipe = (len: number, takes: number, drive: number, make: (t: Take) => void): Recipe => ({
  len,
  takes,
  drive,
  make,
});

const RECIPES = {
  /** Fist on flesh: the slap. */
  smack: recipe(0.16, 5, 2.2, (t) => {
    t.noise(0, 0.012, 'high', 3000, 3000, 0.7, 0.8);
    t.noise(0, 0.11, 'band', t.in(1300, 1900), 500, 0.9, 1.6);
    t.drum(0, 0.13, t.in(230, 290), 90, 0.9);
  }),
  /** The weight behind it. */
  thud: recipe(0.42, 4, 2.4, (t) => {
    t.drum(0, 0.4, t.in(150, 185), t.in(40, 48), 1.3, 11);
    t.noise(0, 0.12, 'low', 1100, 130, 0.8, 1.3);
  }),
  /** Felt more than heard. */
  sub: recipe(0.95, 2, 1.8, (t) => {
    t.drum(0, 0.95, t.in(98, 110), t.in(27, 31), 1.2, 7);
    t.noise(0, 0.3, 'low', 300, 50, 0.8, 0.6);
  }),
  /** One or two bones. */
  crack: recipe(0.2, 5, 2.6, (t) => {
    t.bone(0, 1);
    t.bone(t.in(0.018, 0.035), 0.85);
    if (t.rnd() < 0.6) t.bone(t.in(0.06, 0.1), 0.5);
  }),
  /** A whole ribcage. */
  crunch: recipe(0.65, 3, 2.8, (t) => {
    t.noise(0, 0.2, 'band', 900, 260, 1.2, 1.2);
    t.many(17, 0, 0.55, (at, v) => t.bone(at, v));
    t.many(6, 0.03, 0.4, (at, v) => t.blob(at, v * 0.5));
  }),
  /** Something soft giving way. */
  wet: recipe(0.36, 5, 1.8, (t) => {
    t.noise(0, 0.09, 'low', 1500, 300, 1, 0.7);
    t.many(8, 0, 0.27, (at, v) => t.blob(at, v));
  }),
  /** A bucket of it, and the drips after. */
  splat: recipe(1.15, 3, 2, (t) => {
    t.noise(0, 0.24, 'low', 3600, 240, 0.8, 1.6);
    t.noise(0.02, 0.4, 'band', 1300, 300, 1.4, 0.8);
    t.many(22, 0, 0.8, (at, v) => t.blob(at, v * 0.9));
    t.many(6, 0.5, 1.05, (at, v) => t.blob(at, v * 0.4));
  }),
  /** Meat torn along the grain: the fibres go one after another, faster and faster. */
  rip: recipe(0.62, 3, 2.4, (t) => {
    for (let at = 0, gap = 0.03; at < 0.5; at += gap * t.in(0.6, 1.4), gap = Math.max(0.007, gap * 0.93))
      t.noise(at, 0.022, 'band', t.in(900, 1500) + at * 1800, 700, 1.6, t.in(0.6, 1.2) * (0.6 + at));
    t.noise(0, 0.55, 'band', 500, 1500, 1, 0.5, swell(0.8));
    t.noise(0.48, 0.12, 'low', 2600, 300, 0.9, 1.6);
  }),
  /** A blade through the air and out the other side. */
  slice: recipe(0.26, 5, 1.6, (t) => {
    t.noise(0, 0.2, 'high', t.in(3000, 4000), 9500, 1.6, 0.7, fall(3));
    t.noise(0, 0.05, 'band', 5200, 2400, 1.5, 1.5);
    const f = t.in(2500, 3100);
    t.ring(0, 0.25, [f, f * 1.51, f * 2.27], 0.3);
  }),
  /** The same, cut deep. */
  cleave: recipe(0.5, 4, 2, (t) => {
    t.noise(0, 0.3, 'high', t.in(2000, 2600), 8000, 1.4, 0.7, fall(3));
    t.noise(0, 0.12, 'band', 3000, 700, 1.1, 1.8);
    t.many(5, 0.04, 0.3, (at, v) => t.blob(at, v * 0.8));
    const f = t.in(1500, 1900);
    t.ring(0, 0.48, [f, f * 1.48, f * 2.31, f * 3.1], 0.3);
  }),
  /** Steel on steel. */
  clink: recipe(0.32, 4, 1.5, (t) => {
    const f = t.in(1750, 2050);
    t.noise(0, 0.008, 'high', 5000, 5000, 0.8, 0.8);
    t.ring(0, 0.31, [f, f * 1.47, f * 2.09, f * 2.56, f * 3.4], 0.5);
  }),
  clang: recipe(0.8, 3, 2, (t) => {
    const f = t.in(560, 660);
    t.noise(0, 0.02, 'high', 3000, 3000, 0.8, 1);
    t.ring(0, 0.78, [f, f * 1.47, f * 2.09, f * 2.56, f * 3.39, f * 4.6, f * 6.1], 0.5);
  }),
  /** A fighter thrown into rock that holds. */
  knock: recipe(0.35, 3, 2.4, (t) => {
    t.drum(0, 0.2, 190, 70, 1);
    t.ring(0, 0.09, [t.in(300, 380), 610, 990], 0.6);
    t.many(5, 0, 0.28, (at, v) => t.chip(at, v * 0.6));
  }),
  /** Rock that doesn't. */
  shatter: recipe(1.3, 3, 2.6, (t) => {
    t.drum(0, 0.5, 120, 32, 1.4);
    t.noise(0, 0.4, 'low', 3200, 140, 0.8, 1.8);
    t.many(34, 0, 1.2, (at, v) => t.chip(at, v));
  }),
  /** Rock dragged over rock. */
  drag: recipe(0.5, 2, 1.8, (t) => {
    for (let at = 0; at < 0.42; at += t.in(0.012, 0.035))
      t.noise(at, 0.05, 'band', t.in(220, 520), 180, 2, t.in(0.5, 1.2));
    t.noise(0, 0.5, 'low', 160, 260, 1, 0.8, swell(0.6));
  }),
  /** A body hitting a wet floor. */
  fall: recipe(0.6, 4, 2.2, (t) => {
    t.drum(0, 0.35, t.in(105, 145), t.in(33, 46), 1.4);
    t.noise(0, 0.06, 'band', 1000, 400, 0.8, 1.2);
    t.noise(0.01, 0.3, 'high', 1500, 3000, 0.7, 0.16, swell(0.12));
    t.many(5, 0.05, 0.4, (at, v) => t.blob(at, v * 0.35));
  }),
  /** Two hands full of someone's clothes. */
  grab: recipe(0.3, 3, 1.8, (t) => {
    t.noise(0, 0.05, 'band', 900, 500, 0.9, 1.4);
    t.noise(0.02, 0.12, 'band', 1800, 2900, 1.1, 0.8, swell(0.4));
    t.noise(0.12, 0.17, 'band', 2500, 1300, 1.1, 0.9, swell(0.3));
    t.drum(0, 0.12, 170, 80, 0.8);
  }),
  whoosh: recipe(0.2, 4, 1.2, (t) => {
    t.noise(0, 0.2, 'band', t.in(800, 1100), t.in(2600, 3600), 1.4, 1, swell(0.45));
  }),
  /** Something big swung or thrown. */
  heave: recipe(0.36, 4, 1.4, (t) => {
    t.noise(0, 0.36, 'band', t.in(260, 340), t.in(1100, 1500), 1.2, 1, swell(0.5));
    t.noise(0, 0.3, 'low', 120, 260, 1, 0.8, swell(0.5));
  }),
  // New sounds go at the end: the place in this list seeds the random numbers of every sound.
  /** Steel teeth at full speed, coming and then going away. */
  saw: recipe(2.1, 2, 1.6, (t) => {
    t.noise(0, 2.1, 'band', 1500, 3300, 7, 0.9, swell(0.5));
    t.noise(0, 2.1, 'band', 3900, 6100, 9, 0.5, swell(0.5));
    for (let at = 0; at < 2; at += 0.021) t.noise(at, 0.012, 'band', t.in(2300, 3000), 2100, 3, 0.5);
    t.noise(0, 2, 'low', 190, 260, 1, 0.7, swell(0.5));
  }),
  chains: recipe(1.1, 2, 1.6, (t) => {
    t.many(17, 0, 1, (at, v) => {
      const f = t.in(1500, 2900);
      t.ring(at, 0.07, [f, f * 1.52, f * 2.3], v * 0.4);
    });
  }),
} satisfies Record<string, Recipe>;
export type Foley = keyof typeof RECIPES;
export const FOLEY = Object.keys(RECIPES) as Foley[];
export const takesOf = (s: Foley) => RECIPES[s].takes;

export function render(s: Foley, take: number): Float32Array<ArrayBuffer> {
  const { len, drive, make }: Recipe = RECIPES[s],
    t = new Take(len, FOLEY.indexOf(s) * 1000 + take * 77 + 5);
  make(t);
  return t.done(drive);
}
