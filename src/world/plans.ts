// The ways in which a 3D body comes apart: where each cut goes, on the model as it stands at rest.
import type { Rest, Triple } from './anatomy.ts';
import type { Cut, How } from './cutting.ts';
import type { DiceStyle } from '../moves.ts';

/** What the weapon does to flesh, unless a scene says otherwise. */
export const HOW: Record<DiceStyle, How> = {
  petals: 'clean',
  cubes: 'clean',
  split: 'clean',
  thirds: 'clean',
  waist: 'torn',
  tear: 'torn',
  head: 'torn',
  burst: 'crushed',
  pop: 'crushed',
};
export type PlanId = `${DiceStyle} ${How}`;
export const planId = (style: DiceStyle, how: How = HOW[style]): PlanId => `${style} ${how}`;

/** The number of a joint in the rig. */
type Joint = (name: string) => number;

/** The cuts of a plan, in the order they are made. The whole body is called `body` until the first. */
export function planOf(id: PlanId, rest: Rest, joints: readonly string[], joint: Joint): Cut[] {
  const [style, how] = id.split(' ') as [DiceStyle, How],
    mix = (a: string, b: string, k: number) => rest[a].clone().lerp(rest[b], k),
    /** Everything that hangs from a limb, for cuts that must miss the rest of the body. */
    limb = (part: 'arm' | 'leg', n: 'L' | 'R') =>
      joints
        .filter(
          (j) =>
            j.endsWith(n) &&
            (part === 'leg'
              ? /^(thigh|knee|shin|foot)/.test(j)
              : /^(uarm|elbow|farm|hand|thumb|index|middle|ring|little)/.test(j)),
        )
        .map(joint),
    cuts: Cut[] = [],
    cut = (of: string, into: [string, string], at: Triple, n: Triple, more: Partial<Cut> = {}) =>
      cuts.push({ of, into, at, n, how, ...more }),
    /** Through the neck, lower in front, where the chin is. */
    neck = (of: string, k = 0.32) => cut(of, [of, 'head'], mix('neck', 'head', k).toArray(), [0, 1, 0.24]),
    /** Across a limb, k of the way from one joint to the next. The part further out is the new one. */
    across = (of: string, name: string, a: string, b: string, k: number, tilt: Triple = [0, 0, 0]) => {
      const n = a.slice(-1) as 'L' | 'R',
        way = rest[b].clone().sub(rest[a]).normalize().toArray();
      cut(of, [of, name], mix(a, b, k).toArray(), way.map((v, i) => v + tilt[i]) as Triple, {
        only: limb(/^(thigh|shin)/.test(a) ? 'leg' : 'arm', n),
      });
    },
    /** Hands hang lower than this, and stay on. */
    waist = (of: string, top: string, k: number, n: Triple = [0, 1, 0]) =>
      cut(of, [of, top], mix('spine', 'chest', k).toArray(), n, {
        spare: [...limb('arm', 'L'), ...limb('arm', 'R')],
      });

  if (style === 'head' || style === 'pop') neck('body', style === 'pop' ? 0.45 : 0.32);
  else if (style === 'waist') waist('body', 'top', 0.1, [0.1, 1, 0.06]);
  else if (style === 'tear') waist('body', 'top', 0.05, [-0.12, 1, -0.1]);
  else if (style === 'thirds') {
    waist('body', 'top', 0.1, [-0.22, 1, 0.05]);
    neck('top');
  } else if (style === 'split') cut('body', ['right', 'left'], [0.004, 0, 0], [1, 0.02, 0]);
  else if (style === 'petals') {
    neck('body', 0.25);
    waist('body', 'top', 0, [0.35, 1, 0.1]);
    // from one shoulder to the ribs on the other side
    cut('top', ['top', 'slope'], mix('spine', 'chest', 1.15).toArray(), [-0.75, 1, 0.15]);
    across('body', 'legL', 'thighL', 'shinL', 0.45, [0.25, 0, 0.3]);
    across('body', 'legR', 'thighR', 'shinR', 0.75, [0.3, 0, -0.2]);
    across('legR', 'footR', 'shinR', 'footR', 0.5, [-0.4, 0, 0.2]);
    for (const [n, k] of [
      ['L', 0.7],
      ['R', 0.45],
    ] as const)
      for (const part of ['top', 'slope'])
        across(part, `arm${n} ${part}`, `uarm${n}`, `farm${n}`, k, [0, 0, n === 'L' ? 0.4 : -0.3]);
  } else if (style === 'cubes') {
    const rows = [
      mix('neck', 'head', 0.3).y,
      0.4 * rest.chest.y + 0.6 * rest.neck.y,
      0.8 * rest.chest.y + 0.2 * rest.neck.y,
      0.5 * rest.spine.y + 0.5 * rest.chest.y,
      rest.pelvis.y + 0.02,
      rest.pelvis.y + (rest.shinL.y - rest.pelvis.y) * 0.467,
      rest.shinL.y + 0.02,
      0.5 * (rest.shinL.y + rest.footL.y),
    ];
    // from the bottom up, each cut leaves everything over it as the body
    rows
      .reverse()
      .forEach((y, i) => cut('body', [`row${i}`, 'body'], [0, y, 0], [0.02, 1, 0.015 - i * 0.004]));
    for (const i of [4, 5, 6, 7])
      for (const s of [-1, 1])
        cut(
          `row${i}`,
          s < 0 ? [`row${i} R`, `row${i}`] : [`row${i}`, `row${i} L`],
          [s * 0.052, 0, 0],
          [1, 0.02, 0],
        );
  } else {
    neck('body', 0.3);
    waist('body', 'top', 0.05, [0.15, 1, -0.1]);
    for (const n of ['L', 'R'] as const) {
      across('body', 'thigh' + n, 'thigh' + n, 'shin' + n, 0.16);
      across('thigh' + n, 'shin' + n, 'shin' + n, 'foot' + n, n === 'L' ? 0.05 : 0.4);
      across('top', 'arm' + n, 'uarm' + n, 'farm' + n, 0.14);
      across('arm' + n, 'farm' + n, 'farm' + n, 'hand' + n, n === 'L' ? 0.35 : 0.08);
    }
    cut('top', ['ribsR', 'ribsL'], [-0.012, 0, 0], [1, 0.16, 0.1]);
    cut('body', ['hipR', 'hipL'], [0.01, 0, 0], [1, -0.1, 0]);
  }
  return cuts;
}
