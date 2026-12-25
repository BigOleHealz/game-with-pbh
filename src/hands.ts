// What hands can do. A shape says how far each joint bends, so it fits every fighter who has the shared skeleton.

/**
 * One hand, as numbers that can be blended: how far index, middle, ring and little finger bend at the knuckle and at
 * the two joints after it, how far each leans away from the middle finger, which way the three bones of the thumb point
 * (along the fingers, out of the palm, and towards the index finger's side), and how far the wrist is bent back.
 * All in degrees, except for the thumb.
 */
export type Hold = readonly number[];
type Three = [number, number, number];

const shape = (
  knuckle: number | number[],
  middle: number | number[],
  end: number | number[],
  spread: number[],
  thumb: [Three, Three, Three],
  wrist = 0,
): Hold => {
  const each = (v: number | number[], i: number) => (typeof v === 'number' ? v : v[i]);
  return [
    ...[0, 1, 2, 3].flatMap((i) => [each(knuckle, i), each(middle, i), each(end, i)]),
    ...spread,
    ...thumb.flat(),
    wrist,
  ];
};
const TOGETHER = [2, 0, -2, -4],
  /** Thumb beside the index finger. */
  BESIDE: [Three, Three, Three] = [
    [0.72, 0.42, 0.55],
    [0.9, 0.3, 0.32],
    [0.96, 0.2, 0.15],
  ];

export const HANDS = {
  /** At ease: the little finger bends the most. */
  open: shape([10, 13, 17, 21], [16, 19, 22, 24], [8, 9, 10, 11], TOGETHER, BESIDE),
  /** The thumb lies across the fingers, not inside them. */
  fist: shape(
    [74, 78, 82, 86],
    [102, 103, 102, 100],
    [58, 60, 60, 58],
    [0, 0, 0, 0],
    [
      [0.68, 0.66, 0.32],
      [0.46, 0.68, -0.57],
      [-0.1, 0.12, -0.98],
    ],
  ),
  /** Every finger as far from the others as it goes: pain, fear, and reaching for someone. */
  splay: shape(
    [-6, -10, -8, -4],
    [12, 8, 10, 14],
    [6, 4, 5, 8],
    [15, 2, -11, -24],
    [
      [0.5, 0.25, 0.83],
      [0.62, 0.12, 0.78],
      [0.75, -0.05, 0.66],
    ],
    14,
  ),
  /** Around something: a throat, a wrist, the brim of a hat, a boulder. */
  grip: shape(
    [34, 38, 42, 46],
    [52, 54, 54, 54],
    [30, 32, 32, 32],
    [6, 1, -4, -9],
    [
      [0.5, 0.78, 0.38],
      [0.6, 0.78, 0.12],
      [0.62, 0.72, -0.3],
    ],
  ),
  /** Closed round the hilt of a sword. */
  hilt: shape(
    [58, 62, 66, 70],
    [74, 76, 76, 74],
    [40, 42, 42, 40],
    [4, 1, -2, -5],
    [
      [0.6, 0.74, 0.3],
      [0.62, 0.74, -0.26],
      [0.4, 0.5, -0.77],
    ],
  ),
  point: shape(
    [2, 80, 84, 87],
    [5, 102, 102, 100],
    [3, 60, 60, 58],
    [0, 0, 0, 0],
    [
      [0.66, 0.68, 0.32],
      [0.44, 0.7, -0.56],
      [0.05, 0.15, -0.98],
    ],
  ),
  /** Thumb and index finger, for something as fine as the end of a moustache. */
  pinch: shape(
    [52, 34, 26, 18],
    [58, 40, 32, 28],
    [24, 18, 16, 14],
    [0, 0, -4, -9],
    [
      [0.6, 0.72, 0.36],
      [0.72, 0.68, 0.16],
      [0.82, 0.56, 0.08],
    ],
  ),
  /** The heel of the hand goes first. */
  palm: shape(
    [4, 2, 6, 12],
    [22, 20, 22, 26],
    [16, 14, 16, 18],
    [5, 0, -5, -11],
    [
      [0.62, 0.38, 0.68],
      [0.8, 0.3, 0.52],
      [0.93, 0.25, 0.25],
    ],
    62,
  ),
} satisfies Record<string, Hold>;
export type Shape = keyof typeof HANDS;

export const mixed = (a: Hold, b: Hold, k: number): Hold => a.map((v, i) => v + (b[i] - v) * k);
/** From an open hand, 0, to a clenched fist, 1. */
export const closed = (fist: number): Hold => mixed(HANDS.open, HANDS.fist, fist);
