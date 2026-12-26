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
  bone(at: number, v: number, f = this.in(700, 1500)) {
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
  /** Something held back by its own grip: it sticks, slips and sticks again, from `f0` to `f1` in pitch.
   *  `rate` is slips a second at the start and the end. */
  creak(at: number, len: number, f0: number, f1: number, [r0, r1]: [number, number], q: number, v: number) {
    for (let k = 0; k < 1;) {
      const f = f0 * (f1 / f0) ** k * this.in(0.94, 1.06);
      this.noise(at + k * len, 0.035, 'band', f, f * 0.9, q, v * this.in(0.5, 1) * (0.4 + 0.6 * k));
      k += this.in(0.6, 1.4) / (r0 + (r1 - r0) * k) / len;
    }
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

  // bone: dry, hard and short
  /** One big bone, and the splinters off it. */
  snap: recipe(0.32, 4, 2.8, (t) => {
    t.noise(0, 0.01, 'high', 1800, 1800, 0.7, 1.4);
    t.bone(0, 1.5, t.in(380, 560));
    t.bone(0.013, 1);
    t.drum(0, 0.12, 240, 110, 0.7);
    t.many(5, 0.04, 0.25, (at, v) => t.bone(at, v * 0.35, t.in(1300, 2200)));
  }),
  /** A joint leaving its socket. */
  pop: recipe(0.16, 5, 2.4, (t) => {
    t.noise(0, 0.006, 'high', 2200, 2200, 0.8, 0.9);
    t.drum(0, 0.08, t.in(400, 540), 150, 1.4, 14);
    t.noise(0, 0.04, 'low', 900, 200, 1, 0.7);
    t.blob(0.014, 0.9);
  }),
  /** Hollow, with something in it. */
  skull: recipe(0.3, 4, 2.6, (t) => {
    const f = t.in(390, 480);
    t.noise(0, 0.008, 'high', 2600, 2600, 0.8, 1.2);
    t.ring(0, 0.12, [f, f * 1.73, f * 2.9], 1.1);
    t.bone(0.01, 1);
    t.many(3, 0.03, 0.14, (at, v) => t.bone(at, v * 0.5));
    t.many(3, 0.03, 0.22, (at, v) => t.blob(at, v * 0.6));
  }),
  /** Small hard things bouncing on a floor. */
  teeth: recipe(0.75, 4, 1.8, (t) =>
    t.many(11, 0, 0.68, (at, v) => {
      const f = t.in(2600, 4600);
      t.ring(at, 0.035, [f, f * 1.61], v * 0.8);
      t.noise(at, 0.007, 'high', 5000, 5000, 1, v * 0.7);
    }),
  ),
  /** A backbone coming out, one link after another, faster and faster. */
  spine: recipe(0.8, 3, 2.4, (t) => {
    for (let at = 0, gap = 0.085; at < 0.7; at += gap, gap = Math.max(0.028, gap * 0.88)) {
      t.drum(at, 0.045, t.in(380, 540), 170, 0.9, 14);
      t.bone(at, 0.7, t.in(600, 950));
      t.blob(at + 0.012, 0.4);
    }
  }),
  /** Bone turning against bone. */
  grind: recipe(0.62, 4, 2.2, (t) => {
    t.creak(0, 0.56, t.in(300, 380), t.in(480, 640), [26, 44], 5, 1.4);
    t.many(5, 0.05, 0.5, (at, v) => t.bone(at, v * 0.3));
  }),

  // flesh: soft and low, and never quite still
  /** Something pointed going in, and being held on to. */
  stab: recipe(0.26, 4, 2.2, (t) => {
    t.noise(0, 0.02, 'high', 4200, 3000, 0.8, 0.8);
    t.drum(0, 0.13, t.in(155, 185), 72, 1.2);
    t.noise(0, 0.09, 'band', 1700, 380, 1, 1.4);
    t.blob(0.03, 1.1);
    t.blob(0.08, 0.8);
  }),
  /** A long wet thing pulled out of a hole that fits it. */
  slurp: recipe(0.56, 4, 2, (t) => {
    t.noise(0, 0.47, 'band', t.in(330, 430), t.in(1300, 1700), 5, 1.7, swell(0.7));
    for (let at = 0; at < 0.44; at += t.in(0.02, 0.05)) t.blob(at, 0.5 + at);
    t.noise(0.44, 0.09, 'low', 2200, 260, 0.9, 1.6);
  }),
  /** Pressed until it comes out somewhere else. */
  squish: recipe(0.4, 5, 2, (t) => {
    t.noise(0, 0.24, 'low', 1000, 210, 1.2, 1.3, swell(0.15));
    t.many(15, 0, 0.34, (at, v) => t.blob(at, v * 0.9));
  }),
  /** An artery: three beats of it, each weaker. */
  gush: recipe(1.1, 3, 1.8, (t) => {
    for (let i = 0; i < 3; i++) {
      const at = i * t.in(0.24, 0.29),
        v = 1 - i * 0.27;
      t.noise(at, 0.36, 'high', 2000, 1300, 0.7, 0.22 * v, swell(0.15));
      t.noise(at, 0.3, 'band', 1000, 480, 1, 1.1 * v, swell(0.15));
    }
    t.many(16, 0.08, 1, (at, v) => t.blob(at, v * 0.45));
  }),
  /** The last of it, into a puddle. */
  drip: recipe(0.95, 4, 1.5, (t) =>
    t.many(6, 0, 0.88, (at, v) => {
      t.drum(at, 0.055, t.in(480, 760), t.in(1100, 1700), v, 5);
      t.noise(at, 0.008, 'high', 3000, 3000, 1, v * 0.3);
    }),
  ),
  /** Skin pulled as far as it goes, and then some. */
  stretch: recipe(0.55, 4, 2, (t) => {
    t.creak(0, 0.5, t.in(320, 400), t.in(1000, 1300), [38, 95], 9, 1.6);
    t.noise(0, 0.5, 'band', 300, 700, 2, 0.4, swell(0.85));
  }),
  /** Three bites, with bones in. */
  chew: recipe(0.72, 3, 2.4, (t) => {
    for (const at of [0, t.in(0.2, 0.24), t.in(0.42, 0.48)]) {
      t.noise(at, 0.14, 'low', 1200, 240, 1, 1);
      t.many(5, at, at + 0.12, (a, v) => t.bone(a, v * 0.7));
      t.many(4, at + 0.02, at + 0.18, (a, v) => t.blob(a, v));
    }
  }),
  /** Down in one. */
  gulp: recipe(0.4, 3, 2, (t) => {
    t.drum(0, 0.17, t.in(270, 330), t.in(82, 100), 1.3, 5);
    t.blob(0.04, 0.9);
    t.drum(0.18, 0.14, t.in(95, 115), t.in(190, 230), 0.9, 5);
    t.blob(0.2, 0.7);
  }),

  // steel
  /** The guard meets the mouth of the scabbard. */
  click: recipe(0.36, 3, 1.8, (t) => {
    const f = t.in(1150, 1300);
    t.noise(0, 0.004, 'high', 4000, 4000, 0.8, 1.2);
    t.ring(0, 0.06, [f, f * 1.7, f * 2.75], 0.8);
    t.drum(0, 0.045, 380, 220, 0.6);
    t.ring(0, 0.34, [5200, 7430], 0.1);
  }),
  /** A long blade going home. */
  slide: recipe(0.42, 3, 1.4, (t) => {
    t.noise(0, 0.41, 'high', t.in(3000, 3600), 7000, 2, 0.7, swell(0.7));
    const f = t.in(3000, 3500);
    t.ring(0, 0.4, [f, f * 1.51], 0.1);
  }),

  // wood, rope and cloth
  /** The sweet spot of a bat. */
  wood: recipe(0.2, 4, 2.4, (t) => {
    const f = t.in(560, 700);
    t.noise(0, 0.006, 'high', 2600, 2600, 0.8, 1);
    t.ring(0, 0.11, [f, f * 1.71, f * 2.73, f * 4.1], 1);
    t.noise(0, 0.03, 'band', 2800, 1200, 1.2, 1.1);
    t.drum(0, 0.09, 260, 140, 0.7);
  }),
  /** A rope with somebody's weight on it. */
  rope: recipe(0.58, 3, 1.8, (t) => t.creak(0, 0.53, t.in(640, 760), t.in(760, 940), [16, 30], 9, 1.6)),
  /** The end of a rope, faster than sound. */
  lash: recipe(0.24, 4, 2.2, (t) => {
    t.noise(0, 0.014, 'high', 4600, 4600, 0.7, 1.7);
    t.noise(0, 0.09, 'band', 4200, 900, 1, 0.9);
    t.noise(0.02, 0.2, 'high', 3000, 6000, 1, 0.2);
  }),
  cloth: recipe(0.34, 4, 1.4, (t) => {
    t.noise(0, 0.17, 'band', t.in(1200, 1500), 2600, 0.9, 0.9, swell(0.25));
    t.noise(0.13, 0.19, 'band', 2500, t.in(1000, 1300), 0.9, 0.8, swell(0.25));
  }),
  /** Cloth torn: higher and finer than meat, with nothing under it. */
  shred: recipe(0.4, 3, 1.8, (t) => {
    for (let at = 0; at < 0.36; at += t.in(0.004, 0.012))
      t.noise(at, 0.01, 'band', t.in(2400, 4400), 2400, 2, t.in(0.5, 1.2));
    t.noise(0, 0.36, 'high', 3000, 4200, 0.8, 0.35, swell(0.8));
  }),
  /** One pull on a zip. */
  zip: recipe(0.17, 5, 1.8, (t) => {
    for (let i = 0; i < 15; i++) {
      const at = i * 0.0098 * t.in(0.96, 1.04);
      t.noise(at, 0.006, 'high', 2800 + i * 190, 2800, 1, 1);
      t.ring(at, 0.009, [2100 + i * 120], 0.7);
    }
  }),

  // everything else people get killed with
  hoof: recipe(0.24, 5, 2.4, (t) => {
    const f = t.in(500, 680);
    t.ring(0, 0.055, [f, f * 1.6, f * 2.6], 0.9);
    t.drum(0, 0.2, t.in(115, 140), 52, 1.3);
    t.noise(0, 0.06, 'low', 1400, 300, 0.8, 1);
  }),
  /** Nine tons of beef, passing. */
  herd: recipe(2.7, 2, 2, (t) => {
    for (let at = 0; at < 2.5; at += t.in(0.022, 0.06)) {
      const near = Math.sin((at / 2.6) * Math.PI) ** 1.5;
      t.drum(at, 0.13, t.in(88, 135), 44, near * t.in(0.5, 1.1));
      if (t.rnd() < 0.4) t.ring(at, 0.045, [t.in(480, 700), t.in(900, 1200)], near * 0.35);
    }
    t.noise(0, 2.6, 'low', 130, 210, 0.9, 1.1, swell(0.5));
  }),
  /** Every spring in a mattress. */
  springs: recipe(0.6, 4, 1.8, (t) => {
    for (let i = 0; i < 7; i++) {
      const f = t.in(210, 720);
      t.ring(i * t.in(0.02, 0.05), 0.32, [f, f * 1.47, f * 2.71], 0.5);
    }
    t.creak(0, 0.2, 900, 1300, [30, 40], 7, 0.6);
  }),
  /** Out of a bottle that is nearly empty. */
  squirt: recipe(0.36, 4, 2, (t) => {
    t.creak(0, 0.3, t.in(480, 580), t.in(800, 1000), [60, 85], 3, 1.5);
    t.many(6, 0, 0.3, (at, v) => t.blob(at, v * 0.6));
  }),
  /** Sweets on a floor. */
  sweets: recipe(1, 3, 1.6, (t) =>
    t.many(20, 0, 0.92, (at, v) => {
      const f = t.in(1300, 2500);
      t.ring(at, 0.03, [f, f * 1.33], v * 0.7);
      t.noise(at, 0.014, 'band', 3600, 3000, 1.5, v * 0.5);
    }),
  ),
  /** Air leaving something with lips. */
  balloon: recipe(1.35, 3, 2, (t) => {
    const wob = t.in(9, 13);
    for (let at = 0; at < 1.3;) {
      const k = at / 1.3,
        f = (1250 - 650 * k) * (1 + 0.2 * Math.sin(at * wob));
      t.noise(at, 0.012, 'band', f, f * 0.8, 3, 1.4 * (1 - k * 0.6));
      at += 1 / ((150 - 85 * k) * (1 + 0.16 * Math.sin(at * wob * 1.7)));
    }
    t.noise(0, 1.3, 'high', 3000, 2000, 0.8, 0.14);
  }),
  /** Fire catching. */
  flame: recipe(0.95, 3, 1.5, (t) => {
    t.noise(0, 0.9, 'low', 420, 1000, 0.8, 1.2, swell(0.12));
    t.noise(0, 0.9, 'band', 900, 1700, 0.8, 0.4, swell(0.2));
    t.many(12, 0.05, 0.85, (at, v) => t.noise(at, 0.008, 'high', 2500, 2500, 0.8, v * 0.7));
  }),
  /** The last bars of an old tune about a weasel, on a music box whose crank is turned faster and faster. */
  weasel: recipe(1.56, 2, 1.5, (t) => {
    const tune = [523, 523, 587, 587, 659, 784, 659, 523, 392],
      hold = [2, 1, 2, 1, 1, 1, 1, 2, 1];
    let at = 0.02;
    tune.forEach((f, i) => {
      t.ring(at, 0.34, [f * 2, f * 4.02, f * 6.3], 0.8);
      t.noise(at, 0.008, 'high', 3600, 3600, 0.8, 0.3);
      at += hold[i] * (0.155 - i * 0.006);
    });
    for (let c = 0; c < 1.5; c += 0.085 - c * 0.022) t.noise(c, 0.007, 'band', 2300, 1700, 3, 0.6);
  }),
  /** A clown's nose, sat on. */
  honk: recipe(0.5, 3, 2.4, (t) => {
    const f = t.in(230, 270);
    for (const [at, k] of [
      [0, 1],
      [0.21, 0.84],
    ]) {
      for (let c = 0; c < 0.17; c += 1 / (f * k)) t.noise(at + c, 0.004, 'band', 1150 * k, 900 * k, 3, 1.3);
      t.noise(at, 0.16, 'high', 2600, 2000, 0.8, 0.12);
    }
  }),
  /** An electric motor with something heavy on it. */
  winch: recipe(0.95, 3, 1.8, (t) => {
    for (let i = 0; i < 80; i++) {
      const k = i / 80;
      t.ring(k * 0.86, 0.022, [t.in(310, 330) + k * 90, 640 + k * 180], 0.5);
    }
    t.noise(0, 0.9, 'band', 900, 1300, 3, 0.5, swell(0.3));
    t.ring(0.88, 0.05, [900, 1460], 0.8);
  }),
  /** A slow tune on a hollow bone, by someone who means it, up to the last note. */
  flute: recipe(1.25, 2, 1.3, (t) => {
    const tune: [at: number, len: number, from: number, to: number][] = [
      [0, 0.24, 587, 587],
      [0.21, 0.14, 622, 622],
      [0.33, 0.25, 784, 784],
      [0.56, 0.3, 880, 932],
      [0.84, 0.36, 1180, 1420],
    ];
    tune.forEach(([at, len, from, to], i) => {
      const sour = i === tune.length - 1;
      // breath first, and then the note comes out of it
      t.noise(at, len, 'band', from * 1.02, to * 1.02, 1.6, 0.35, swell(0.2));
      t.noise(at, len, 'band', from, to, sour ? 14 : 45, sour ? 5 : 9, swell(0.35));
      if (sour) t.noise(at + 0.04, len - 0.06, 'band', from * 1.51, to * 1.43, 18, 4, swell(0.3));
    });
  }),
  /** Better luck next time. */
  sad: recipe(1.1, 2, 1.7, (t) => {
    [311, 294, 277].forEach((f, i) => {
      const len = i === 2 ? 0.55 : 0.2;
      for (let c = 0; c < len; c += 1 / f)
        t.noise(i * 0.23 + c, 0.005, 'band', f * 3.2 * (1 - (i === 2 ? c * 0.18 : 0)), f * 2.4, 2, 1);
    });
  }),
  /** Lights, bells and a very small brass band. */
  fanfare: recipe(1.5, 2, 1.6, (t) => {
    [523, 659, 784, 1047, 784, 1047].forEach((f, i) => {
      const at = [0, 0.1, 0.2, 0.3, 0.46, 0.56][i];
      t.ring(at, i === 5 ? 0.8 : 0.3, [f, f * 2, f * 3.01], 0.7);
      t.noise(at, i === 5 ? 0.4 : 0.09, 'band', f * 2, f * 2, 9, 0.8);
    });
    for (let at = 0.5; at < 1.4; at += 0.045) t.ring(at, 0.06, [2093, 3140], 0.35);
  }),
  /** Everybody in the stands at once. They have no lungs. */
  crowd: recipe(1.3, 3, 1.6, (t) => {
    t.many(26, 0, 1.05, (at, v) => {
      const f = t.in(480, 1100);
      t.noise(at, t.in(0.08, 0.2), 'band', f, f * t.in(1.1, 1.5), 7, v * 1.4, swell(0.3));
    });
    t.many(18, 0.05, 1.15, (at, v) => t.noise(at, 0.012, 'band', 1500, 1100, 1.4, v));
  }),
  // feet, hands and what they wear
  /** An open hand on bare skin. */
  slap: recipe(0.14, 5, 2.4, (t) => {
    t.noise(0, 0.01, 'high', 2600, 2600, 0.7, 1.5);
    t.noise(0, 0.08, 'band', t.in(2000, 2800), 1100, 0.8, 1.4);
    t.drum(0, 0.06, 420, 220, 0.4);
  }),
  /** The heel of a boot. */
  boot: recipe(0.16, 5, 2.2, (t) => {
    t.noise(0, 0.008, 'high', 1800, 1800, 0.7, 0.9);
    t.drum(0, 0.13, t.in(120, 230), t.in(55, 85), t.in(0.8, 1.2));
    t.noise(0, t.in(0.04, 0.08), 'low', t.in(1200, 2200), 300, 0.8, 1.2);
  }),
  /** A bare foot. */
  pad: recipe(0.14, 5, 1.8, (t) => {
    t.drum(0, 0.12, t.in(100, 200), t.in(50, 75), t.in(0.7, 1));
    t.noise(0, t.in(0.04, 0.07), 'band', t.in(700, 1400), 500, 0.8, 1.2);
  }),
  /** One in a sock. */
  sock: recipe(0.16, 4, 1.6, (t) => {
    t.drum(0, 0.14, t.in(80, 150), t.in(45, 65), t.in(0.7, 1));
    t.noise(0, 0.1, 'band', t.in(1200, 2000), 700, 0.7, 0.5);
  }),
  /** And what it stands in. */
  splash: recipe(0.36, 4, 1.8, (t) => {
    t.noise(0, 0.3, 'band', t.in(1500, 2000), 3200, 0.8, 1, fall(4));
    t.many(9, 0.02, 0.3, (at, v) => t.blob(at, v * 0.7));
  }),
  /** Small bells, or a pair of spurs. */
  jingle: recipe(0.34, 4, 1.4, (t) => {
    t.many(5, 0, 0.1, (at, v) => {
      const f = t.in(3300, 5200);
      t.ring(at, 0.2, [f, f * 1.41, f * 2.1], v * 0.5);
    });
  }),
  /** The edge of a sword through nothing but air. */
  swish: recipe(0.2, 5, 1.3, (t) => {
    t.noise(0, 0.19, 'band', t.in(1500, 1900), t.in(4200, 5400), 2.4, 1, swell(0.42));
    t.noise(0, 0.19, 'high', 5200, 7600, 1, 0.25, swell(0.42));
  }),
  /** A pack of cards, all of them at once. */
  cards: recipe(0.4, 3, 1.7, (t) => {
    for (let at = 0; at < 0.33; at += t.in(0.007, 0.013))
      t.noise(at, 0.009, 'band', t.in(3200, 5200), 2600, 1.2, t.in(0.6, 1));
  }),
  /** Four nails at a time. */
  claw: recipe(0.24, 5, 2.2, (t) => {
    for (let n = 0; n < 4; n++) {
      const at = n * t.in(0.006, 0.014);
      t.noise(at, 0.13, 'band', t.in(2400, 3400), 1000, 2, 0.9, fall(4));
      t.noise(at, 0.01, 'high', 3000, 3000, 0.8, 0.8);
    }
    t.many(5, 0.02, 0.18, (at, v) => t.blob(at, v * 0.4));
  }),
  /** A piglet that has had enough. */
  squeal: recipe(0.5, 3, 2, (t) => {
    const f = t.in(900, 1100);
    for (let at = 0; at < 0.44; at += 1 / 190) {
      const k = at / 0.44;
      t.noise(
        at,
        0.012,
        'band',
        f * (1 + Math.sin(k * Math.PI) * 0.9),
        f * 1.5,
        9,
        1.4 * Math.sin(Math.PI * Math.min(1, k * 1.6 + 0.12)),
      );
    }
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
