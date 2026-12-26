// What becomes of each fighter who beats the ladder: a short scene and three lines, none of them wise.
import type { AnticSound } from './antics.ts';
import type { CharId } from './moves.ts';
import type { StageId } from './stages.ts';
import type { Angle } from './ultimates/show.ts';
import type { Placed } from './world/props.ts';

export interface Epilogue {
  arena: StageId;
  lines: [string, string, string];
  shots: Angle[];
  /** Solid props on tick n. The winner stands at 0, facing right. */
  set(n: number): Placed[];
  sounds?: [at: number, s: AnticSound][];
  /** And one that comes back every so often. */
  every?: [ticks: number, s: AnticSound];
}
/** When each line shows up, unless someone is in a hurry. */
export const LINES_AT = [20, 200, 380];
/** The scene is over, and only waits for a button. */
export const OVER = 560;

const TAU = Math.PI * 2,
  range = (n: number) => Array.from({ length: n }, (_, i) => i),
  /** 0 before `a`, 1 after `b`, and smooth between them. */
  ramp = (n: number, a: number, b: number) => {
    const k = Math.min(1, Math.max(0, (n - a) / (b - a)));
    return k * k * (3 - 2 * k);
  },
  /** Turned along the way it goes, and a little towards the viewer. */
  facing = (dir: number, out = 0.4) => (dir > 0 ? -out : Math.PI + out),
  /** Something that keeps coming back: where it is on a lap of `lap` units, centred on 0. */
  lap = (d: number, size: number) => ((((d + size / 2) % size) + size) % size) - size / 2,
  /** One shot for each line: the winner's face, what the line is about, and all of it. They cut, so that a line that
   *  is skipped takes its picture along. */
  shots = (...three: [Partial<Angle>, Partial<Angle>, Partial<Angle>]): Angle[] =>
    three.map((a, i) => ({ at: i && LINES_AT[i], zoom: 1, on: 0, cut: true, ease: 1, ...a })),
  /** Slowly past their face, from a little below. */
  face = (zoom = 2.5, more: Partial<Angle> = {}): Partial<Angle> => ({
    zoom,
    look: 'head',
    h: -22,
    orbit: 0.62,
    rise: -30,
    ahead: 26,
    to: { zoom: zoom * 1.14, orbit: 0.3 },
    ...more,
  });

/** The boss turns up in most of these, one way or another. */
export const ENDINGS: Partial<Record<CharId, Epilogue>> = {
  vesna: {
    arena: 'lake',
    lines: [
      'VESNA SPENT THE PRIZE MONEY ON A TINY SUSHI BAR.',
      'EVERYTHING ON THE MENU USED TO BE A GOD.',
      'IT HAS FOUR STARS. THE FIFTH CRITIC ASKED TO SEE THE KITCHEN.',
    ],
    shots: shots(
      face(2.5),
      { zoom: 1.8, h: 128, ahead: 190, orbit: 0.45, rise: 60, to: { ahead: 20, orbit: 0.1 } },
      { zoom: 1.5, h: 170, orbit: -0.3, rise: 70, to: { zoom: 1.02, orbit: 0.16 } },
    ),
    // dinner goes past for ever
    set: (n) => [
      { id: 'board', x: -310, y: 0, z: 125, s: [1, 1.2, 0.6] },
      { id: 'board', x: 310, y: 0, z: 125, s: [1, 1.2, 0.6] },
      ...range(11).map((i): Placed => {
        const x = lap(i * 118 - n * 1.6, 1298),
          hop = Math.max(0, Math.sin(n * 0.12 + i * 2.1)) ** 6 * 16;
        return {
          id: (['nigiri', 'gunkan', 'maki', 'gunkan', 'wasabi'] as const)[i % 5],
          x,
          y: -70 * ramp(620 - Math.abs(x), 0, 40) - hop,
          z: 125,
          s: 1.05,
          ry: 0.3,
        };
      }),
      { id: 'skull', x: -250, y: -34, z: -120, s: 1.3, ry: -0.9 },
      { id: 'sticks', x: 230, y: -24, z: -110, s: 1.2, rz: 1.1 },
    ],
    every: [150, 'step'],
  },
  folly: {
    arena: 'carnival',
    lines: [
      'FOLLY ASKED SWINE DIVINE TO PICK A CARD.',
      'THAT WAS NINE YEARS AGO. IT IS STILL NOT THE RIGHT CARD.',
      'THE DUCKS HAVE STARTED TO CLAP. NOBODY LEAVES BEFORE THE ENCORE.',
    ],
    shots: shots(
      face(2.4),
      { zoom: 1.5, h: 225, orbit: -0.7, rise: -60, to: { orbit: 0.6 } },
      { zoom: 1.45, h: 130, orbit: 0.3, rise: -20, to: { zoom: 1, h: 215, orbit: -0.1 } },
    ),
    set: (n) => [
      // the deck goes round and round
      ...range(36).map((i): Placed => {
        const a = i * 0.349 + n * 0.022,
          up = ramp(n, 20 + i * 4, 80 + i * 4);
        return {
          id: 'card',
          x: Math.cos(a) * 250,
          y: -40 - up * (170 + Math.sin(a * 3 + n * 0.03) * 70),
          z: Math.sin(a) * 190,
          ry: -a + Math.PI / 2,
          rz: Math.sin(n * 0.05 + i) * 0.4,
          s: 1.7 * up,
        };
      }),
      // the best seats
      ...range(7).map((i): Placed => ({
        id: 'duck',
        x: -420 + i * 140,
        y: 200 * (1 - ramp(n, 200 + i * 12, 240 + i * 12)) - Math.max(0, Math.sin(n * 0.16 + i * 1.7)) * 16,
        z: 170,
        s: 0.7,
        ry: facing(i < 3 ? 1 : -1, 1.1),
      })),
    ],
    sounds: [
      [250, 'quack'],
      [400, 'quack'],
    ],
    every: [140, 'quack'],
  },
  gozan: {
    arena: 'lake',
    lines: [
      'GOZAN LEFT TO FIND SOMEONE THEIR OWN SIZE.',
      'IT WAS A DUCK.',
      'THE DUCK RUNS THE NINTH PIT NOW. MORALE HAS NEVER BEEN HIGHER.',
    ],
    shots: shots(
      face(2.1, { rise: -80 }),
      { zoom: 1, h: 270, ahead: 120, orbit: 0.3, rise: -170, to: { zoom: 1.1, orbit: 0.12 } },
      {
        zoom: 1.7,
        h: 90,
        ahead: -120,
        orbit: 0.35,
        rise: -10,
        to: { zoom: 0.84, h: 260, ahead: 90, orbit: 0 },
      },
    ),
    set: (n) => [
      {
        id: 'duck',
        x: 250,
        y: 760 * (1 - ramp(n, 190, 290)) + 20 + Math.sin(n * 0.05) * 8,
        z: -170,
        s: 4.2,
        ry: facing(-1, 0.6),
        rz: Math.sin(n * 0.05 + 1) * 0.04,
      },
      ...range(9).map((i): Placed => {
        const x = lap(i * 150 + n * 2.2, 1350);
        return {
          id: 'duck',
          x,
          y: 8 + Math.sin(n * 0.12 + i * 2) * 5 + 150 * (1 - ramp(n, 300 + i * 9, 350 + i * 9)),
          z: 110,
          s: 0.62,
          ry: facing(1, 0.45),
          rz: Math.sin(n * 0.12 + i) * 0.08,
        };
      }),
    ],
    sounds: [
      [215, 'wet'],
      [290, 'quack'],
      [330, 'quack'],
    ],
    every: [170, 'quack'],
  },
  dusty: {
    arena: 'lake',
    lines: [
      'DUSTY RODE OFF INTO THE SUNSET WITH FORTY COWS.',
      'IT WAS MIDNIGHT, AND THEY HAD BEEN DEAD FOR YEARS.',
      'NOBODY HAS THE HEART TO TELL THE COWS.',
    ],
    shots: shots(
      face(2.4),
      { zoom: 1.25, h: 150, orbit: 0.95, rise: -70, to: { zoom: 1.1, orbit: 0.6 } },
      { zoom: 1, h: 200, orbit: -0.3, rise: 60, to: { zoom: 0.72, h: 240, orbit: 0.12 } },
    ),
    set: (n) =>
      range(9).map((i): Placed => {
        const back = i % 3 !== 2,
          step = n * 0.42 + i * 2.3,
          run = ramp(n, 60, 200);
        return {
          id: Math.sin(step) > 0 ? 'steerA' : 'steerB',
          x: lap(i * 340 + n * 11, 3060) - (1 - run) * 1700,
          y: -Math.abs(Math.sin(step)) * 24,
          z: back ? -130 - (i % 2) * 90 : 190,
          ry: 0,
          rz: Math.sin(step) * 0.08,
          s: back ? 1 : 0.8,
        };
      }),
    every: [9, 'step'],
  },
  ace: {
    arena: 'abattoir',
    lines: [
      'ACE BOUGHT HOT DOGS FOR THE WHOLE STADIUM.',
      'SWINE DIVINE CAME TOO. IN A BUN.',
      'ATTENDANCE IS UP. QUESTIONS ARE NOT ALLOWED.',
    ],
    shots: shots(
      face(2.6),
      { at: 180, zoom: 0.95, h: 230, orbit: 0.4, rise: -150, to: { zoom: 1.05, orbit: 0.2 } },
      { zoom: 1.7, h: 220, orbit: 0.5, rise: -40, to: { zoom: 0.92, orbit: -0.05 } },
    ),
    set: (n) => {
      const y =
          -90 -
          900 * (1 - ramp(n, 180, 214)) -
          Math.abs(Math.sin((n - 214) * 0.12)) * 60 * (1 - ramp(n, 214, 280)),
        big = { x: 0, z: -150, s: 1.7, rz: 0.06 };
      return [
        { id: 'bun', ...big, y },
        { id: 'frank', ...big, y: y - 40, z: -110 },
        { id: 'mustard', ...big, y: y - 60, z: -46 },
        // and one for everybody else
        ...range(12).flatMap((i): Placed[] => {
          const t = (n * 0.9 + i * 47) % 560,
            at = {
              x: lap(i * 197, 1180),
              y: -720 + t * 1.6,
              z: i % 2 ? 90 : -230,
              s: 0.3,
              rz: n * 0.05 + i,
            };
          return n < 330
            ? []
            : [
                { id: 'bun', ...at },
                { id: 'frank', ...at, z: at.z + 9 },
              ];
        }),
      ];
    },
    sounds: [
      [208, 'burst'],
      [340, 'pop'],
    ],
    every: [40, 'pop'],
  },
  stache: {
    arena: 'abattoir',
    lines: [
      'STACHE OPENED A GYM FOR SPARE PARTS.',
      'ARM DAY IS POPULAR. THE HEARTS ONLY DO CARDIO.',
      'MEMBERSHIP COSTS AN ARM AND A LEG. THEY STAY ON AS TRAINERS.',
    ],
    shots: shots(
      face(2.5),
      { zoom: 1.3, h: 170, orbit: 0.85, rise: -30, to: { orbit: 0.45 } },
      { zoom: 1.9, h: 80, orbit: 0.3, rise: 0, to: { zoom: 0.92, h: 215, orbit: 0 } },
    ),
    set: (n) => [
      // a class of fists, doing what they are told
      ...range(6).map((i): Placed => {
        const beat = n * 0.13 + (i % 2 ? Math.PI : 0),
          x = -430 + i * 172;
        return {
          id: 'fist',
          x,
          y: 230 * (1 - ramp(n, 60 + i * 14, 100 + i * 14)) - Math.max(0, Math.sin(beat)) * 46,
          z: -130,
          ry: facing(x < 0 ? 1 : -1, 0.35),
          rz: Math.sin(beat) * 0.22,
          s: 1.4,
        };
      }),
      // laps
      ...range(4).flatMap((i): Placed[] => {
        const S = 1.35,
          step = n * 0.4 + i * 1.9,
          x = lap(i * 330 + n * 5.4, 1320),
          y = -Math.abs(Math.sin(step)) * 12 + 200 * (1 - ramp(n, 190, 230)),
          ry = facing(1);
        return [
          { id: 'heart', x, y: y - 42 * S, z: 120, ry, rz: -0.25, s: S * (1 + 0.08 * Math.sin(step * 2)) },
          ...[1, -1].map((s): Placed => ({
            id: 'leg',
            x,
            y: y - 36 * S,
            z: 120 + s * 11,
            ry,
            rz: Math.sin(step + (s > 0 ? 0 : Math.PI)) * 1.05,
            s: S,
          })),
        ];
      }),
    ],
    every: [24, 'step'],
  },
  snooze: {
    arena: 'lake',
    lines: [
      'SNOOZE WAS OFFERED THE THRONE OF HEAVEN.',
      'SNOOZE ASKED IF IT RECLINED.',
      'SNOOZE NEVER REACHED THE BED. PLEASE DO NOT WAKE THE NEW GOD.',
    ],
    shots: shots(
      face(2.3, { h: 0, rise: 110, ahead: 0, orbit: 0.4, to: { zoom: 2.6, orbit: 0.1 } }),
      { zoom: 1.15, h: 190, orbit: 0.5, rise: -40, to: { orbit: 0.1 } },
      { zoom: 1.7, h: 110, orbit: -0.35, rise: 60, to: { zoom: 1, h: 200, orbit: 0.1 } },
    ),
    // counting rats
    set: (n) => [
      { id: 'bed', x: 30, y: 0, z: -230, s: 1.25 },
      ...range(5).map((i): Placed => {
        const x = lap(i * 290 + n * 3.4, 1450),
          over = Math.max(0, 1 - (x / 330) ** 2),
          hop = Math.abs(Math.sin(n * 0.2 + i));
        return {
          id: 'rat',
          x,
          y: -over * 330 - hop * 12 * (1 - over),
          z: -60,
          ry: facing(1, 0.3),
          rz: over > 0 ? -x / 520 : 0,
          s: 1.7,
        };
      }),
    ],
    every: [85, 'squeak'],
  },
  nibbles: {
    arena: 'lake',
    lines: [
      'NIBBLES WAS CROWNED, PETTED, AND CROWNED AGAIN.',
      'NOBODY WHO DID THE PETTING COULD APPLAUD.',
      'THE THRONE WAS DELICIOUS. HEAVEN IS HIRING.',
    ],
    shots: shots(
      face(3.2, { h: -10, ahead: 14 }),
      { zoom: 2.3, h: 62, orbit: 0.75, rise: 30, to: { zoom: 2, orbit: 0.3 } },
      { zoom: 1.9, h: 90, orbit: -0.2, rise: -40, to: { zoom: 1.12, h: 150, orbit: 0.2 } },
    ),
    // what is left of the queue to pet the new god
    set: (n) => [
      ...range(9).map((i): Placed => {
        const a = i * 0.9 + 0.4;
        return {
          id: i % 3 ? 'bone' : 'skull',
          x: Math.cos(a) * (150 + i * 16),
          y: -8,
          z: Math.sin(a) * 90 - 20,
          ry: a * 2,
          rz: i,
        };
      }),
      ...range(4).map((i): Placed => {
        const x = lap(i * 330 + n * 2.6, 1320);
        return {
          id: 'rat',
          x,
          y: -Math.abs(Math.sin(n * 0.25 + i)) * 10,
          z: -130,
          ry: facing(1, 0.3),
          s: 1.7,
        };
      }),
    ],
    every: [70, 'squeak'],
  },
};
/** Whoever has no story of their own yet. */
export const PLAIN: Epilogue = {
  arena: 'abattoir',
  lines: ['THE GOD IS DEAD.', 'THERE WERE LEFTOVERS.', 'THERE ARE ALWAYS LEFTOVERS.'],
  shots: shots(
    face(),
    { zoom: 1.4, h: 130, orbit: 0.5, to: { orbit: 0.1 } },
    { zoom: 1.4, h: 200, to: { zoom: 0.95 } },
  ),
  set: (n) =>
    range(7).map((i) => ({
      id: 'skull',
      x: -390 + i * 130,
      y: -34 - Math.abs(Math.sin(n * 0.08 + i)) * 20,
      z: -110,
      s: 1.3,
      ry: -Math.PI / 2 + Math.sin(n * 0.03 + i * TAU) * 0.4,
    })),
};
export const endingOf = (ch: CharId) => ENDINGS[ch] ?? PLAIN;
