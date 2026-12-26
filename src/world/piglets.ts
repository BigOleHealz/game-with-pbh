// The solid parts of a piglet, which face +x. ../piglet.ts puts them together and has them run.
import type { BufferGeometry } from 'three';
import { ball, bar, cord, sculpt, type Look, type P3 } from './sculpt.ts';

const SKIN: Look = { color: '#f58fb0', kind: 'hide' },
  PALE: Look = { color: '#ffc4d6', kind: 'hide' },
  DARK: Look = { color: '#cf5f88', kind: 'hide' },
  HOOF: Look = { color: '#4a2f3e', kind: 'bone' },
  INKY: Look = { color: '#1a0610', kind: 'hide' };
/** All of it but the legs and wings. It has seen what happens to pigs here. */
export function pigShape(): BufferGeometry {
  const eye = (s: number): ReturnType<typeof ball>[] => [
    ball([39, 20, s * 10.5], 7.4, { color: '#fff8ee', kind: 'bone' }),
    ball([43.2, 20.6, s * 15.4], [4, 4.6, 3.6], INKY),
  ];
  return sculpt({
    lumps: [
      ball([-3, 0, 0], [35, 23, 22], SKIN),
      ball([-4, -8, 0], [27, 17, 18], PALE),
      ball([-24, 2, 0], [16, 19, 19], SKIN),
      ball([32, 13, 0], [20, 19, 18], SKIN),
      // cheeks, and a snout with two holes in it
      ball([38, 5, 10], 8, SKIN),
      ball([38, 5, -10], 8, SKIN),
      bar([44, 10, 0], [57, 9, 0], 9.6, 9, DARK),
      ball([62.5, 11, 3.8], [5, 3.2, 1.9], { ...INKY, cut: true }),
      ball([62.5, 11, -3.8], [5, 3.2, 1.9], { ...INKY, cut: true }),
      // screaming
      ball([51, -4, 0], [9, 5.5, 7], { color: '#5b0a1c', kind: 'meat', cut: true }),
      ...[1, -1].flatMap((s) => [
        ...eye(s),
        ...cord(
          [
            [25, 27, s * 10, 5.5],
            [22, 37, s * 16, 5],
            [27, 42, s * 21, 1.8],
          ],
          DARK,
        ),
      ]),
      ...cord(
        Array.from({ length: 12 }, (_, i): [number, number, number, number] => {
          const a = i * 0.72;
          return [-37 - i * 1.3, 7 + Math.sin(a) * 6 + i * 0.4, Math.cos(a) * 6 - 6, 2.6 - i * 0.1];
        }),
        SKIN,
      ),
    ],
    from: [-60, -29, -30],
    to: [72, 48, 30],
    cell: 1.7,
    melt: 3,
    rough: 0.5,
  });
}
/** Hangs from the hip. */
export const pigLegShape = () =>
  sculpt({
    lumps: [
      bar([0, 2, 0], [-1, -14, 0], 8.4, 5.4, SKIN),
      bar([-1, -13, 0], [1.5, -18, 0], 5.2, 5.6, HOOF),
      bar([2, -20.5, 2.6], [5, -21, 2.8], 3.2, 2.6, HOOF),
      bar([2, -20.5, -2.6], [5, -21, -2.8], 3.2, 2.6, HOOF),
    ],
    from: [-13, -27, -12],
    to: [13, 13, 12],
    cell: 1.3,
    melt: 2,
  });
/** Reaches along z, and is no use at all. */
export const pigWingShape = () =>
  sculpt({
    lumps: [0, 1, 2, 3, 4].map((i) => {
      const long = 37 - i * 5.5,
        a = -0.05 - i * 0.24,
        b: P3 = [4 - i * 3.4 + Math.sin(a) * long, 1.5 - i * 0.5, Math.cos(a) * long];
      return bar([4 - i * 2.6, 0, 1], b, 4.4, 1.2, { color: i % 2 ? '#e8d8d2' : '#fff4e2', kind: 'cloth' });
    }),
    from: [-44, -8, -6],
    to: [13, 9, 45],
    cell: 1.3,
    melt: 1.4,
  });
