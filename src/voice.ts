// A voice built from nothing but maths: a buzz for the throat, and filters for the shape of the mouth. No
// recording and nobody's real voice goes into it. No browser audio here, so it can be tested in Node.
// voices.ts says who sounds like what and what they say; speaker.ts plays it.
import { dice } from './foley.ts';

export const VOICE_RATE = 22050;
/** Samples between changes of the mouth: 5 ms. */
const STEP = 110;

export interface Throat {
  /** Hz. */
  pitch: number;
  /** Above 1 is a smaller head, below 1 a bigger one. */
  size: number;
  /** 0 is clean, 1 is a monster. */
  growl: number;
  /** 0 to 1, how much air leaks out. */
  breath: number;
  /** Above 1 talks faster. */
  speed: number;
  /** How hard it is pushed into distortion. */
  drive: number;
}
/** Something to say. */
export interface Line {
  /** What it says, for people reading the code. */
  text: string;
  /** How it is said, as sounds from the table below. 1 after a vowel stresses it, 2 shouts it out long,
   *  and _ is a pause. */
  say: string;
  /** Pitch along the way, as multiples of the speaker's own. */
  tune?: number[];
  /** Extra growl, for screams. */
  rough?: number;
}

type Mouth = [f1: number, f2: number, f3: number];
interface Sound {
  /** Where the mouth is, and where it moves to if it does. */
  at: Mouth;
  to?: Mouth;
  ms: number;
  /** How much throat, 0 to 1. */
  buzz: number;
  /** Hiss at the teeth or lips: its pitch, how narrow, how loud. */
  hiss?: [hz: number, q: number, v: number];
  /** Shuts the mouth, then lets go with a click like `hiss`, and this many ms of breath. */
  stop?: number;
  /** Only breath, through the mouth of whatever comes next. */
  air?: boolean;
  nose?: boolean;
}
const vowel = (ms: number, at: Mouth, to?: Mouth): Sound => ({ at, to, ms, buzz: 1 });
const glide = (ms: number, at: Mouth): Sound => ({ at, ms, buzz: 0.75 });
const nasal = (ms: number, at: Mouth): Sound => ({ at, ms, buzz: 0.6, nose: true });
const hissy = (ms: number, at: Mouth, hiss: Sound['hiss'], buzz = 0): Sound => ({ at, ms, buzz, hiss });
const stop = (ms: number, at: Mouth, hiss: Sound['hiss'], puff: number, buzz = 0): Sound => ({
  at,
  ms,
  buzz,
  hiss,
  stop: puff,
});

const SOUNDS: Record<string, Sound> = {
  iy: vowel(120, [290, 2270, 3000]),
  ih: vowel(85, [400, 1950, 2560]),
  ey: vowel(140, [500, 1850, 2500], [330, 2200, 2700]),
  eh: vowel(100, [560, 1800, 2500]),
  ae: vowel(140, [690, 1690, 2420]),
  aa: vowel(140, [740, 1100, 2450]),
  ao: vowel(140, [580, 860, 2450]),
  ow: vowel(145, [540, 1000, 2400], [370, 780, 2300]),
  uh: vowel(90, [440, 1050, 2250]),
  uw: vowel(130, [310, 900, 2240]),
  ah: vowel(100, [640, 1200, 2450]),
  ax: vowel(60, [500, 1400, 2450]),
  er: vowel(130, [470, 1300, 1650]),
  ay: vowel(170, [760, 1150, 2450], [360, 2050, 2650]),
  aw: vowel(170, [760, 1250, 2450], [420, 850, 2300]),
  oy: vowel(180, [540, 850, 2450], [360, 1980, 2560]),
  w: glide(65, [300, 620, 2200]),
  y: glide(60, [270, 2250, 3000]),
  r: glide(70, [330, 1080, 1450]),
  l: glide(70, [350, 980, 2750]),
  m: nasal(75, [260, 950, 2150]),
  n: nasal(70, [260, 1550, 2550]),
  ng: nasal(85, [260, 2050, 2650]),
  v: hissy(60, [260, 1100, 2150], [3500, 0.7, 0.1], 0.5),
  dh: hissy(50, [270, 1350, 2550], [4500, 0.7, 0.07], 0.55),
  z: hissy(80, [270, 1650, 2550], [6200, 1.4, 0.3], 0.4),
  s: hissy(110, [320, 1650, 2550], [6400, 1.4, 0.6]),
  sh: hissy(110, [320, 1850, 2450], [3000, 1.6, 0.7]),
  zh: hissy(80, [290, 1850, 2450], [3000, 1.6, 0.35], 0.45),
  f: hissy(95, [320, 1100, 2150], [4200, 0.5, 0.26]),
  th: hissy(85, [320, 1350, 2550], [5200, 0.6, 0.2]),
  hh: { at: [500, 1400, 2450], ms: 65, buzz: 0, air: true },
  b: stop(60, [220, 850, 2150], [700, 0.8, 0.5], 0, 0.3),
  d: stop(50, [220, 1720, 2600], [4200, 1, 0.5], 0, 0.3),
  g: stop(60, [220, 1950, 2400], [2100, 2, 0.6], 8, 0.3),
  p: stop(75, [250, 850, 2150], [900, 0.8, 0.6], 45),
  t: stop(65, [250, 1720, 2600], [4600, 1, 0.8], 45),
  k: stop(70, [250, 1950, 2400], [2100, 2, 0.8], 50),
};

/** One 5 ms slice: the mouth, and how much of each source goes through it. */
interface Slice {
  mouth: Mouth;
  buzz: number;
  air: number;
  hiss: [number, number, number] | null;
  nose: number;
  stress: number;
}

/** Turn a line into slices. */
function slices(say: string, speed: number): Slice[] {
  const words = say
    .trim()
    .split(/\s+/)
    .map((w) => {
      const [, id, mark] = /^([a-z]+|_)([12]?)$/.exec(w) ?? [];
      if (id !== '_' && !SOUNDS[id]) throw new Error(`no such sound: ${w}`);
      return { id, stress: Number(mark || 0) };
    });
  const out: Slice[] = [],
    rest: Mouth = [500, 1400, 2450];
  words.forEach(({ id, stress }, i) => {
    const add = (ms: number, s: Partial<Slice>, from = rest, to = from) => {
      const n = Math.max(1, Math.round(ms / 5));
      for (let k = 0; k < n; k++)
        out.push({
          // hold the first half of a double vowel, then move
          mouth: from.map((f, j) => f + (to[j] - f) * Math.max(0, Math.min(1, (k / n - 0.4) / 0.4))) as Mouth,
          buzz: 0,
          air: 0,
          hiss: null,
          nose: 0,
          stress,
          ...s,
        });
    };
    if (id === '_') return add(110 / speed, {});
    const s = SOUNDS[id],
      after = SOUNDS[words[i + 1]?.id]?.at,
      last = i === words.length - 1 || words[i + 1].id === '_',
      ms = (s.ms * [1, 1.5, 3.2][stress] * (last && !s.stop ? 1.35 : 1)) / speed;
    if (s.stop !== undefined) {
      add(ms, { buzz: s.buzz }, s.at);
      add(12, { hiss: s.hiss }, s.at);
      if (s.stop) add(s.stop, { air: last ? 0.25 : 0.6 }, after ?? s.at);
    } else if (s.air) add(ms, { air: 0.7 }, after ?? s.at);
    else add(ms, { buzz: s.buzz, hiss: s.hiss ?? null, nose: s.nose ? 1 : 0 }, s.at, s.to);
  });
  return out;
}

/** Average over `n` slices either side, which is how a mouth gets from one sound to the next. */
const blur = (d: number[], n: number) =>
  d.map((_, i) => {
    let t = 0;
    for (let k = -n; k <= n; k++) t += d[Math.max(0, Math.min(d.length - 1, i + k))];
    return t / (2 * n + 1);
  });
/** A point `k` of the way along a list of numbers. */
const along = (d: number[], k: number) => {
  const x = k * (d.length - 1),
    i = Math.min(d.length - 2, Math.floor(x));
  return d.length < 2 ? d[0] : d[i] + (d[i + 1] - d[i]) * (x - i);
};

/** How a mouth looks: 0 is shut and 1 as far open as it goes, then from -1 for round lips to 1 for wide ones. */
export type Lips = [open: number, wide: number];
/** Slices of `say` last this long, in seconds. */
export const SLICE = STEP / VOICE_RATE;
const seeded = (who: Throat, line: Line, take: number) =>
  dice(take * 7919 + line.say.length * 131 + Math.round(who.pitch));

/** The mouth of someone saying the same take as speak() makes, one for each SLICE of it. */
export function lips(who: Throat, line: Line, take = 0): Lips[] {
  const rnd = seeded(who, line, take),
    s = slices(line.say, who.speed * (1 + (rnd() - 0.5) * 0.08)),
    unit = (v: number) => Math.max(0, Math.min(1, v)),
    open = blur(
      s.map((x) => {
        // the first echo of a mouth rises as the jaw drops. Teeth are together for a hiss, and lips for a pause
        const jaw = x.nose ? 0.03 : 0.12 + 0.88 * unit((x.mouth[0] - 270) / 450);
        return jaw * unit(x.buzz * 1.3 + x.air) * (1 + x.stress * 0.12) + (x.hiss && !x.buzz ? 0.08 : 0);
      }),
      6,
    ),
    wide = blur(
      s.map((x) =>
        x.buzz || x.hiss ? unit((x.mouth[1] - 1650) / 600) * 0.8 - unit((1250 - x.mouth[1]) / 450) : 0,
      ),
      7,
    );
  return open.map((v, i) => [Math.min(1.1, v), wide[i]]);
}

/** The mouth of someone in a recording, one for each SLICE of it: the louder, the wider. */
export function gape(d: Float32Array, rate: number): Lips[] {
  const n = Math.round(SLICE * rate),
    loud = Array.from({ length: Math.ceil(d.length / n) }, (_, i) => {
      const s = d.subarray(i * n, (i + 1) * n);
      return Math.sqrt(s.reduce((a, x) => a + x * x, 0) / s.length);
    }),
    top = Math.max(...loud, 1e-6);
  return blur(
    loud.map((v) => (v / top) ** 0.7),
    6,
  ).map((v) => [v, 0.25 * v]);
}

/** One take of someone saying something. Another `take` is the same line a little differently. */
export function speak(who: Throat, line: Line, take = 0): Float32Array<ArrayBuffer> {
  const rnd = seeded(who, line, take),
    near = (v: number) => 1 + (rnd() - 0.5) * v,
    s = slices(line.say, who.speed * near(0.08)),
    n = s.length,
    tune = line.tune ?? [1.12, 1.05, 0.98, 0.78],
    lean = near(0.1),
    mouth = [0, 1, 2].map((j) =>
      blur(
        s.map((x) => x.mouth[j] * who.size),
        5,
      ),
    ),
    pitch = blur(
      s.map((x, i) => who.pitch * lean * along(tune, i / n) * (1 + x.stress * 0.09)),
      8,
    ),
    buzz = blur(
      s.map((x) => x.buzz),
      2,
    ),
    air = blur(
      s.map((x) => x.air),
      1,
    ),
    nose = blur(
      s.map((x) => x.nose),
      2,
    ),
    growl = Math.min(1, who.growl + (line.rough ?? 0)),
    out = new Float32Array(n * STEP + 1200),
    // five echoes of the mouth, one after another, each remembering its last two samples
    a = new Float64Array(5),
    b = new Float64Array(5),
    c = new Float64Array(5),
    y1 = new Float64Array(5),
    y2 = new Float64Array(5);
  let ph = 0,
    pulse = 0,
    beat = 1,
    slip = 1,
    lo = 0,
    band = 0;
  for (let i = 0; i < n; i++) {
    const m = mouth.map((d) => d[i]),
      wide = 1 + nose[i] * 1.8,
      f = [m[0], m[1], m[2], 3450 * who.size, 4400 * who.size],
      w = [75, 95 * wide, 130 * wide, 210 * wide, 280 * wide];
    for (let k = 0; k < 5; k++) {
      const r = Math.exp((-Math.PI * w[k]) / VOICE_RATE);
      c[k] = -r * r;
      b[k] = 2 * r * Math.cos((2 * Math.PI * Math.min(f[k], 9500)) / VOICE_RATE);
      a[k] = 1 - b[k] - c[k];
    }
    const h = s[i].hiss,
      g = h ? Math.tan((Math.PI * h[0]) / VOICE_RATE) : 0,
      q = h ? 1 / h[1] : 1;
    for (let j = 0; j < STEP; j++) {
      ph += (pitch[i] * slip) / VOICE_RATE;
      if (ph >= 1) {
        ph -= 1;
        pulse++;
        // a growl is a throat that can't keep time: every other pulse is weak, and none are quite even
        beat = (pulse % 2 ? 1 - growl * 0.62 : 1) * (1 - rnd() * (0.06 + growl * 0.4));
        slip = 1 + (rnd() - 0.5) * (0.02 + growl * 0.13);
      }
      const u = ph / 0.62,
        open = u < 1,
        noise = rnd() * 2 - 1,
        throat = open ? u * (2 - 3 * u) * beat : 0;
      let x =
        buzz[i] * (throat + noise * (open ? 0.35 : 0.1) * (who.breath + growl * 0.25)) +
        air[i] * noise * 0.32;
      for (let k = 0; k < 5; k++) {
        const y = a[k] * x + b[k] * y1[k] + c[k] * y2[k];
        y2[k] = y1[k];
        y1[k] = y;
        x = y;
      }
      // the hiss doesn't go through the mouth, since it is made at the front of it
      if (h) {
        const hi = (noise - (q + g) * band - lo) / (1 + g * (g + q)),
          mid = g * hi + band,
          low = g * mid + lo;
        band = g * hi + mid;
        lo = g * mid + low;
        x += mid * q * h[2] * 1.6;
      } else band = lo = 0;
      out[i * STEP + j] = x;
    }
  }
  return level(out, who.drive);
}

/** Even out the loud and quiet parts, push it into soft clipping, and bring the peak to 0.9. */
function level(d: Float32Array<ArrayBuffer>, drive: number) {
  let env = 0,
    top = 0;
  for (let i = 0; i < d.length; i++) {
    env = Math.max(Math.abs(d[i]), env * 0.9994);
    top = Math.max(top, env);
  }
  env = 0;
  let max = 0;
  for (let i = 0; i < d.length; i++) {
    env = Math.max(Math.abs(d[i]), env * 0.9994);
    d[i] = Math.tanh(((d[i] / top) * drive) / (0.35 + (0.65 * env) / top));
    max = Math.max(max, Math.abs(d[i]));
  }
  const end = 500;
  for (let i = 0; i < d.length; i++) d[i] *= (0.9 / max) * Math.min(1, i / 60, (d.length - 1 - i) / end);
  return d;
}
