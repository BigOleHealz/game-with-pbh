// Cuts the recordings in src/recorded/ out of the clips they come from, and writes the list of sources next
// to them. Needs macOS, for afconvert. Run it again after changing a cut:
//
//   node scripts/cut-recordings.mjs <folder>
//
// The folder holds dev_clips_info_FSD50K.json and eval_clips_info_FSD50K.json from the FSD50K dataset
// (https://huggingface.co/datasets/Fhrozen/FSD50k). Clips are fetched into it as they are needed. Only clips
// whose own licence is CC0 get through.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const RATE = 44100,
  DATA = 'https://huggingface.co/datasets/Fhrozen/FSD50k/resolve/main/clips',
  OUT = new URL('../src/recorded/', import.meta.url).pathname,
  RAW = process.argv[2];
if (!RAW) throw new Error('usage: node scripts/cut-recordings.mjs <folder>');

/** How loud each sound is at its loudest, in dB: the same as the generated one it replaces, so that the mix
 *  of every hit and scene stays as it was. `hit` sounds start on the dot. A take is a list of layers:
 *  [clip, from, seconds, volume, { at, rate, low, high }], where `low` and `high` keep only what is below or
 *  above that many Hz. Seconds are of the clip. */
const chop = (n) => [101733, [0.24, 0.72, 1.24, 1.75, 2.18, 2.76, 3.36][n], 0.26, 0.6, { low: 500 }];
/** Weight behind something wet. */
const fall = (n, v = 0.6) => [[346692, 346694][n], 0.5, 0.26, v];
const FOLEY = {
  crack: {
    db: -12,
    hit: true,
    takes: [
      [[144945, 0.3, 0.2, 1], [379343, 4.38, 0.14, 0.5], chop(0)],
      [[360794, 0.55, 0.2, 1], [234235, 1.12, 0.1, 0.6], chop(3)],
      [[360794, 2.55, 0.2, 1, { rate: 0.9 }], [336625, 0.29, 0.13, 0.5], chop(4)],
      [[379343, 1.24, 0.16, 1, { rate: 0.9 }], [144945, 0.3, 0.16, 0.5, { rate: 1.2 }], chop(6)],
      [[164472, 0.12, 0.2, 1, { rate: 1.15 }], [234235, 3.63, 0.1, 0.6], chop(0)],
      [[403642, 0.04, 0.2, 1], [399302, 1.84, 0.1, 0.5], chop(1)],
      [[403643, 0.04, 0.22, 1], [244736, 0.1, 0.15, 0.5], chop(2)],
      [[145363, 0, 0.4, 1], chop(5)],
      [[219042, 0.36, 0.2, 1], [399302, 3.68, 0.12, 0.5], chop(3)],
    ],
  },
  snap: {
    db: -10,
    hit: true,
    takes: [
      [[164472, 0.1, 0.32, 1, { rate: 0.85 }], [234235, 1.12, 0.12, 0.8, { at: 0.03 }], chop(1)],
      [[144945, 0.3, 0.3, 1, { rate: 0.75 }], [379343, 0.05, 0.2, 0.7], chop(2)],
      [[144890, 1.06, 0.28, 1, { rate: 0.85 }], [360794, 2.55, 0.2, 0.6, { at: 0.02 }], chop(5)],
      [[379343, 0.04, 0.24, 1, { rate: 0.8 }], [234235, 3.63, 0.12, 0.8, { at: 0.05 }], chop(6)],
      [[403645, 0.03, 0.3, 1, { rate: 0.85 }], [144159, 0.16, 0.2, 0.7, { at: 0.02 }], chop(3)],
      [[403644, 0.13, 0.26, 1, { rate: 0.85 }], [145363, 0, 0.3, 0.7], chop(4)],
      [[134025, 0.55, 0.32, 1, { rate: 0.9 }], [403642, 0.04, 0.2, 0.6], chop(0)],
    ],
  },
  crunch: {
    db: -10,
    hit: true,
    takes: [
      [
        [379343, 0.02, 0.26, 1, { rate: 0.75 }],
        [160828, 6.85, 0.4, 0.8, { at: 0.04 }],
        [249811, 0.9, 0.5, 0.5, { at: 0.08 }],
        chop(1),
      ],
      [
        [371564, 0.1, 0.3, 1, { rate: 0.7 }],
        [181271, 0.98, 0.4, 0.9],
        [234237, 5.6, 0.45, 0.5, { at: 0.06 }],
        chop(2),
      ],
      [
        [360794, 7.36, 0.24, 0.9, { rate: 0.8 }],
        [160828, 1.25, 0.6, 0.9, { at: 0.03 }],
        [249811, 1.15, 0.4, 0.5, { at: 0.1 }],
        chop(5),
      ],
      [
        [181271, 2.45, 0.3, 1, { rate: 0.8 }],
        [398764, 0.85, 0.55, 0.6, { at: 0.03 }],
        [379343, 1.24, 0.12, 0.8],
        chop(6),
      ],
      [[144159, 0.16, 0.36, 1, { rate: 0.8 }], [337731, 0.5, 0.5, 0.6, { at: 0.04 }], chop(0)],
      [[379342, 0.02, 0.5, 1, { rate: 0.85 }], [147341, 2.33, 0.1, 0.7], chop(3)],
      [[403646, 0.05, 0.56, 1, { rate: 0.85 }], [379342, 3.5, 0.45, 0.6, { at: 0.04 }], chop(4)],
      [[169188, 0.57, 0.32, 1, { rate: 0.7 }], [219042, 1, 0.45, 0.6, { at: 0.03 }], chop(5)],
    ],
  },
  skull: {
    db: -10,
    hit: true,
    takes: [
      [
        [336619, 0.25, 0.3, 0.9, { rate: 0.7 }],
        [164472, 0.12, 0.2, 0.8, { rate: 0.7 }],
        chop(0),
        [346692, 0.5, 0.25, 0.7],
      ],
      [
        [395423, 0.05, 0.4, 0.9, { rate: 0.75 }],
        [360794, 0.55, 0.22, 0.8, { rate: 0.75 }],
        chop(4),
        [346694, 0.55, 0.25, 0.7],
      ],
      [
        [336624, 1.65, 0.35, 0.8, { rate: 0.7 }],
        [144945, 0.3, 0.16, 0.9, { rate: 0.65 }],
        chop(6),
        [346692, 0.5, 0.25, 0.7],
      ],
      [
        [336625, 0.3, 0.3, 0.9, { rate: 0.65 }],
        [379343, 0.04, 0.2, 0.9, { rate: 0.7 }],
        chop(3),
        [346694, 0.55, 0.25, 0.7],
      ],
      [
        [244736, 0.09, 0.4, 0.9, { rate: 0.65 }],
        [403644, 0.13, 0.2, 0.8, { rate: 0.7 }],
        chop(1),
        [346692, 0.5, 0.25, 0.7],
      ],
      [
        [134025, 0.55, 0.35, 0.9, { rate: 0.75 }],
        [147341, 5.32, 0.12, 0.8, { rate: 0.6 }],
        chop(2),
        [346694, 0.55, 0.25, 0.7],
      ],
    ],
  },
  spine: {
    db: -10,
    hit: true,
    takes: [
      [
        [144945, 0.3, 0.16, 0.6],
        [379343, 1.24, 0.14, 0.7, { at: 0.16 }],
        [360794, 0.55, 0.18, 0.8, { at: 0.3 }],
        [234235, 1.12, 0.1, 0.5, { at: 0.41, rate: 0.7 }],
        [164472, 0.12, 0.24, 1, { at: 0.5, rate: 0.8 }],
        [160828, 6.85, 0.4, 0.4, { at: 0.36 }],
        [101733, 1.24, 0.3, 0.6, { at: 0.5, low: 900 }],
      ],
      [
        [360794, 2.55, 0.16, 0.6],
        [379343, 4.38, 0.12, 0.7, { at: 0.13 }],
        [144945, 0.3, 0.16, 0.8, { at: 0.25 }],
        [336625, 0.3, 0.12, 0.7, { at: 0.36 }],
        [379343, 0.04, 0.24, 1, { at: 0.46, rate: 0.75 }],
        [249811, 0.9, 0.5, 0.4, { at: 0.2 }],
        [101733, 2.76, 0.3, 0.6, { at: 0.46, low: 900 }],
      ],
      [
        [379343, 1.24, 0.12, 0.6],
        [234235, 3.63, 0.1, 0.5, { at: 0.12, rate: 0.7 }],
        [360794, 5.5, 0.16, 0.8, { at: 0.26 }],
        [379343, 4.38, 0.12, 0.8, { at: 0.38 }],
        [144890, 1.06, 0.26, 1, { at: 0.52, rate: 0.8 }],
        [160828, 1.25, 0.5, 0.4, { at: 0.25 }],
        [101733, 3.36, 0.3, 0.6, { at: 0.52, low: 900 }],
      ],
      [
        [403642, 0.04, 0.14, 0.6],
        [399302, 1.84, 0.1, 0.6, { at: 0.12 }],
        [403645, 0.03, 0.16, 0.8, { at: 0.24 }],
        [145363, 0, 0.2, 0.7, { at: 0.36 }],
        [144159, 0.16, 0.3, 1, { at: 0.48, rate: 0.8 }],
        [202102, 1.08, 0.6, 0.35, { at: 0.1 }],
        [101733, 1.24, 0.3, 0.6, { at: 0.5, low: 900 }],
      ],
      [
        [403643, 0.04, 0.14, 0.6],
        [219042, 0.36, 0.12, 0.7, { at: 0.13 }],
        [147341, 2.33, 0.1, 0.8, { at: 0.25 }],
        [379342, 10.02, 0.14, 0.8, { at: 0.37 }],
        [134025, 0.55, 0.3, 1, { at: 0.49, rate: 0.8 }],
        [202102, 3.2, 0.6, 0.35, { at: 0.1 }],
        [101733, 2.76, 0.3, 0.6, { at: 0.5, low: 900 }],
      ],
    ],
  },
  grind: {
    db: -13,
    takes: [
      [
        [249811, 0.8, 0.62, 1, { rate: 0.9 }],
        [160828, 7.6, 0.6, 0.6],
      ],
      [
        [160828, 10.9, 0.62, 1],
        [249811, 0.85, 0.6, 0.6, { rate: 0.8 }],
      ],
      [
        [398764, 0.55, 0.62, 0.8, { rate: 0.8 }],
        [160828, 11.2, 0.62, 0.8],
      ],
      [
        [160828, 1.9, 0.62, 1],
        [181271, 0.96, 0.4, 0.6, { rate: 0.7, at: 0.1 }],
      ],
      [
        [379342, 1.2, 0.62, 1, { rate: 0.9 }],
        [202102, 1.3, 0.6, 0.4],
      ],
      [
        [219042, 1.4, 0.62, 1, { rate: 0.8 }],
        [337731, 1.2, 0.6, 0.6, { rate: 0.8 }],
      ],
    ],
  },
  wet: {
    db: -8,
    takes: [
      [[148972, 0.18, 0.26, 0.9], [234237, 0.5, 0.34, 0.8], fall(0, 0.4)],
      [
        [234237, 5.6, 0.34, 1],
        [361030, 0, 0.2, 0.4],
      ],
      [[178021, 5.9, 0.34, 0.9], [162888, 1.0, 0.34, 0.8], fall(1, 0.4)],
      [
        [234237, 7.2, 0.34, 1],
        [162888, 8.0, 0.34, 0.7],
      ],
      [
        [360942, 0, 0.3, 0.6],
        [162893, 4.2, 0.34, 0.8],
      ],
      [
        [365844, 13.1, 0.35, 1],
        [233168, 4.8, 0.34, 0.8],
      ],
      [
        [365844, 8.2, 0.36, 1],
        [402402, 0, 0.24, 0.4],
      ],
      [[337731, 1.4, 0.34, 0.7, { low: 5000 }], [365844, 13.62, 0.3, 0.9], fall(0, 0.4)],
      [
        [233168, 1, 0.34, 0.9],
        [365844, 10.69, 0.22, 0.7],
      ],
    ],
  },
  squish: {
    db: -8,
    takes: [
      [
        [234237, 0.4, 0.4, 1, { rate: 0.85 }],
        [162888, 0.75, 0.4, 0.7],
      ],
      [
        [413645, 2.3, 0.4, 0.9, { rate: 0.85 }],
        [234237, 6.0, 0.4, 0.8],
        [162893, 7.75, 0.4, 0.6],
      ],
      [
        [148972, 0.17, 0.28, 0.7, { rate: 0.7 }],
        [162888, 7.95, 0.4, 0.9],
      ],
      [
        [234237, 7.0, 0.4, 1, { rate: 0.8 }],
        [162893, 4.1, 0.4, 0.7],
      ],
      [
        [162888, 1.15, 0.4, 0.9, { rate: 0.85 }],
        [234237, 5.6, 0.36, 0.8, { rate: 0.85 }],
      ],
      [
        [365844, 11.07, 0.4, 1, { rate: 0.85 }],
        [411743, 0.3, 0.3, 0.5],
      ],
      [
        [365844, 15.98, 0.42, 1, { rate: 0.85 }],
        [233168, 2.2, 0.4, 0.6],
      ],
      [
        [411743, 0.6, 0.4, 0.9, { rate: 0.8 }],
        [365844, 1.5, 0.4, 0.7],
      ],
      [
        [233168, 3.4, 0.42, 1, { rate: 0.85 }],
        [402402, 0, 0.24, 0.5],
      ],
      [
        [337731, 2.1, 0.42, 0.7, { rate: 0.8, low: 5000 }],
        [365844, 16.4, 0.4, 0.7],
        [233168, 0.9, 0.42, 0.9, { rate: 0.8 }],
      ],
    ],
  },
  slurp: {
    db: -10,
    takes: [
      [
        [413645, 2.2, 0.56, 1],
        [162893, 0.62, 0.56, 0.6],
      ],
      [
        [162893, 6.45, 0.56, 1],
        [413645, 1.7, 0.56, 0.7],
      ],
      [
        [413645, 3.5, 0.56, 1, { rate: 0.9 }],
        [234237, 0.1, 0.5, 0.6],
      ],
      [
        [162893, 4.4, 0.56, 1, { rate: 0.9 }],
        [413645, 6.5, 0.56, 0.7],
      ],
      [
        [365844, 13.1, 0.35, 0.7],
        [233168, 2, 0.6, 1],
        [365844, 1.6, 0.4, 0.5, { at: 0.2 }],
      ],
      [
        [365844, 11.4, 0.62, 1, { rate: 0.95 }],
        [233168, 0.3, 0.5, 0.5],
      ],
      [
        [233168, 4.2, 0.6, 1],
        [365844, 15.1, 0.6, 0.8],
      ],
    ],
  },
  chew: {
    db: -11,
    takes: [
      [
        [234237, 8.4, 0.72, 1],
        [181271, 0.96, 0.36, 0.5],
      ],
      [
        [234237, 10.0, 0.72, 1],
        [181271, 2.42, 0.3, 0.5, { at: 0.35 }],
      ],
      [
        [413645, 4.6, 0.72, 1],
        [234237, 16.4, 0.6, 0.6],
      ],
      [
        [233168, 0.5, 0.72, 1],
        [379342, 8.26, 0.4, 0.5],
      ],
      [
        [337731, 0.5, 0.72, 0.8, { low: 6000 }],
        [233168, 2.9, 0.7, 0.6],
      ],
      [
        [379342, 6.43, 0.53, 0.9],
        [365844, 16, 0.7, 0.8],
      ],
    ],
  },
  stab: {
    db: -8,
    hit: true,
    takes: [
      [
        [269483, 0.13, 0.14, 0.7],
        fall(0, 0.9),
        [148972, 0.18, 0.24, 0.9, { at: 0.02 }],
        [234237, 0.5, 0.24, 0.7, { at: 0.02 }],
      ],
      [[35214, 2.52, 0.26, 0.9], fall(1, 0.9), [234237, 5.6, 0.22, 0.9, { at: 0.02 }]],
      [[269483, 0.13, 0.14, 0.6, { rate: 0.85 }], fall(1, 0.9), [162888, 1.0, 0.24, 0.9, { at: 0.02 }]],
      [
        [35214, 0.98, 0.26, 0.9],
        fall(0, 0.9),
        [360942, 0, 0.22, 0.5, { at: 0.02 }],
        [162888, 8.0, 0.24, 0.7, { at: 0.02 }],
      ],
      [[259559, 1.05, 0.1, 0.6], fall(0, 0.9), [365844, 8.2, 0.24, 0.9, { at: 0.02 }]],
      [[411743, 0.28, 0.26, 1], fall(1, 0.9)],
    ],
  },
  cleave: {
    db: -9,
    hit: true,
    takes: [
      [
        [269483, 0.13, 0.15, 0.8],
        [101733, 0.72, 0.3, 1],
        [361030, 0, 0.4, 0.6, { at: 0.03 }],
      ],
      [
        [360794, 0.55, 0.24, 0.7, { rate: 0.8 }],
        [101733, 1.24, 0.34, 1],
        [234237, 5.6, 0.45, 0.5, { at: 0.04 }],
      ],
      [
        [269483, 0.13, 0.15, 0.7, { rate: 0.8 }],
        [101733, 2.76, 0.3, 1],
        [360942, 0, 0.4, 0.6, { at: 0.03 }],
      ],
      [
        [360794, 5.5, 0.2, 0.7, { rate: 0.8 }],
        [101733, 3.36, 0.3, 1],
        [148972, 0.18, 0.28, 0.8, { at: 0.03, rate: 0.8 }],
      ],
      [
        [269484, 0.44, 0.15, 0.8],
        [101733, 1.75, 0.3, 1],
        [402402, 0, 0.24, 0.6, { at: 0.03 }],
      ],
      [
        [259559, 2.55, 0.15, 0.5],
        [101733, 2.18, 0.3, 1],
        [411743, 0.5, 0.45, 0.6, { at: 0.03 }],
      ],
    ],
  },
  splat: {
    db: -9,
    takes: [
      [[361030, 0, 0.75, 1, { rate: 0.85 }], fall(0, 0.8), [162888, 0.75, 0.9, 0.5, { at: 0.1 }]],
      [[360942, 0, 0.75, 1, { rate: 0.8 }], fall(1, 0.8), [162888, 7.85, 0.85, 0.5, { at: 0.1 }]],
      [
        [148972, 0.18, 0.28, 1, { rate: 0.6 }],
        fall(0, 0.8),
        [411034, 0, 0.7, 0.4],
        [162893, 7.35, 0.9, 0.5, { at: 0.08 }],
      ],
      [
        [402402, 0, 0.5, 1, { rate: 0.7 }],
        fall(1, 0.8),
        [174637, 1.76, 0.6, 0.4, { at: 0.05 }],
        [365844, 11.1, 0.8, 0.5, { at: 0.1 }],
      ],
      [[195952, 0, 0.4, 1, { rate: 0.7 }], fall(0, 0.8), [174637, 3.7, 0.8, 0.4, { at: 0.06 }]],
      [[411743, 0.28, 0.8, 0.9, { rate: 0.9 }], fall(1, 0.8), [361030, 0, 0.5, 0.6, { rate: 0.7 }]],
    ],
  },
  gush: {
    db: -8,
    takes: [
      [
        [162888, 0.7, 1.1, 1],
        [360942, 0, 0.6, 0.4],
        [234237, 0.2, 1, 0.4],
      ],
      [
        [162888, 4.6, 1.1, 1],
        [361030, 0, 0.6, 0.4],
        [162893, 7.4, 1, 0.5],
      ],
      [
        [162893, 2.6, 1.1, 1],
        [148972, 0.17, 0.3, 0.6, { rate: 0.7 }],
        [234237, 8.8, 1, 0.4],
      ],
      [
        [174637, 3.6, 1, 0.8, { low: 5000 }],
        [365844, 11.07, 1.1, 0.7],
        [233168, 0.2, 1.1, 0.9],
      ],
      [
        [174637, 1.76, 0.7, 0.7, { low: 5000 }],
        [233168, 3, 1, 0.6],
        [365844, 15.9, 1.1, 0.9],
      ],
    ],
  },
  rip: {
    db: -10,
    takes: [
      [
        [221678, 1.1, 0.52, 0.8, { rate: 0.85 }],
        [234237, 5.5, 0.6, 0.9],
      ],
      [
        [221679, 0.07, 0.54, 0.8, { rate: 0.85 }],
        [328816, 5.95, 0.6, 0.9],
      ],
      [
        [221680, 0.05, 0.55, 0.8, { rate: 0.85 }],
        [234237, 8.8, 0.6, 0.9],
      ],
      [
        [221678, 3.24, 0.52, 0.8, { rate: 0.8 }],
        [234237, 2.8, 0.6, 0.9],
      ],
      [
        [256307, 0.37, 0.42, 0.9, { rate: 0.8 }],
        [365844, 8.2, 0.5, 0.8],
      ],
      [
        [256307, 0.5, 0.3, 0.7, { rate: 0.6 }],
        [337731, 1, 0.6, 0.6, { low: 6000 }],
        [233168, 1.6, 0.5, 0.6],
      ],
    ],
  },
  gulp: {
    db: -7,
    takes: [
      [[418853, 0.92, 0.36, 1]],
      [[418853, 1.88, 0.32, 1]],
      [[418853, 6.64, 0.48, 1]],
      [
        [418853, 0.1, 0.18, 1],
        [418853, 4.77, 0.3, 0.7, { at: 0.1 }],
      ],
    ],
  },
  // hands and feet
  slap: {
    db: -11,
    hit: true,
    takes: [
      [[33941, 0.38, 0.18, 1]],
      [[33941, 1.78, 0.18, 1]],
      [[33941, 2.71, 0.18, 1]],
      [[33941, 5.32, 0.18, 1]],
      [[33941, 7.88, 0.18, 1]],
    ],
  },
  boot: {
    db: -11,
    hit: true,
    takes: [
      [
        [273399, 1.84, 0.18, 1],
        [272556, 3.65, 0.18, 0.35],
      ],
      [
        [273399, 2.56, 0.18, 1],
        [272556, 2.23, 0.18, 0.35],
      ],
      [
        [273399, 3.29, 0.18, 1],
        [272556, 1.57, 0.18, 0.35],
      ],
      [
        [273399, 4.75, 0.18, 1],
        [272556, 4.47, 0.18, 0.35],
      ],
      [
        [273399, 5.48, 0.18, 1],
        [272556, 4.1, 0.18, 0.35],
      ],
    ],
  },
  pad: {
    db: -11,
    hit: true,
    takes: [
      [[51145, 0.02, 0.18, 1]],
      [[51145, 0.55, 0.18, 1]],
      [[51145, 1.44, 0.18, 1]],
      [[51145, 1.88, 0.18, 1]],
      [[51145, 2.37, 0.18, 1]],
    ],
  },
  sock: {
    db: -11,
    hit: true,
    takes: [
      [[148796, 0.59, 0.18, 1]],
      [[148796, 1.79, 0.18, 1]],
      [[148796, 2.38, 0.18, 1]],
      [[148796, 3.59, 0.18, 1]],
      [[148796, 6.1, 0.18, 1]],
    ],
  },
  jingle: {
    db: -14,
    takes: [
      [[127551, 0.47, 0.32, 1]],
      [[127551, 0.86, 0.32, 1]],
      [[127551, 1.25, 0.32, 1]],
      [[127551, 1.62, 0.34, 1]],
    ],
  },
  swish: {
    db: -11,
    takes: [
      [[59990, 0, 0.24, 1, { high: 300 }]],
      [[59992, 0.017, 0.24, 1, { high: 300 }]],
      [[60004, 0, 0.24, 1, { high: 300 }]],
      [[60005, 0, 0.24, 1, { high: 300 }]],
      [[60013, 0, 0.24, 1, { high: 300 }]],
    ],
  },
  crowd: { db: -11, takes: [[[346689, 9.5, 1.6, 1]], [[346685, 5, 1.6, 1]], [[346684, 1.6, 1.6, 1]]] },
};
/** A man's cries, for everybody who has none of their own. `db` is for the loudest fifth of a second here, and quiet
 *  beginnings and ends are turned up, or they would be lost under everything that is going on. Four fighters
 *  divide the takes between them where there are eight or more: the first, fifth and ninth are one fighter's. */
const MAN = {
  effort: {
    db: -10.5,
    takes: [
      [[218895, 2.62, 0.28, 1]],
      [[218895, 5.76, 0.32, 1]],
      [[427972, 13, 0.2, 1]],
      [[427972, 2, 0.24, 1]],
      [[427972, 0.58, 0.3, 1]],
      [[218895, 8.31, 0.36, 1]],
      [[427972, 9.2, 0.34, 1]],
      [[218895, 6.94, 0.3, 1]],
    ],
  },
  grunt: {
    db: -10,
    takes: [
      [[218894, 0, 0.38, 1]],
      [[218894, 2.32, 0.27, 1]],
      [[218894, 8.03, 0.22, 1]],
      [[218895, 9.73, 0.32, 1]],
      [[218895, 12.5, 0.27, 1]],
      [[399626, 0.55, 0.3, 1]],
      [[218894, 4.06, 0.37, 1]],
      [[171942, 3.87, 0.33, 1]],
    ],
  },
  yell: {
    db: -9,
    takes: [
      [[320247, 0.24, 0.62, 1]],
      [[256603, 0.3, 0.6, 1]],
      [[336537, 1.14, 0.62, 1]],
      [[68136, 0.07, 0.5, 1]],
      [[391362, 0.08, 0.75, 1]],
      [[256603, 3.62, 0.56, 1]],
      [[395736, 1.7, 0.7, 1]],
      [[427972, 6.81, 0.38, 1]],
      [[166157, 0.65, 0.7, 1]],
      [[218894, 10.54, 0.62, 1]],
      [[391362, 1.38, 0.86, 1]],
      [[149825, 0.3, 0.66, 1]],
    ],
  },
  scream: {
    db: -7,
    takes: [
      [[104029, 0.12, 1.15, 1]],
      [[249791, 0.41, 1.17, 1]],
      [[169628, 0.1, 1.1, 1]],
      [[257691, 0.62, 1.15, 1]],
      [[395736, 0.66, 1.2, 1]],
      [[104033, 0.46, 1.2, 1]],
      [[149825, 0.3, 1.2, 1]],
      [[391362, 2.65, 1.05, 1]],
      [[166157, 0.65, 1.25, 1]],
      [[134021, 0.04, 1.2, 1]],
      [[169628, 5.4, 1.1, 1]],
      [[104032, 0.22, 1.2, 1]],
    ],
  },
  death: {
    db: -7,
    takes: [
      [[396799, 0, 1.9, 1]],
      [[345450, 0.06, 1.55, 1]],
      [[104035, 1.9, 1.9, 1]],
      [
        [257691, 0.62, 1.75, 1, { rate: 0.94 }],
        [190580, 0.04, 0.55, 0.35, { at: 1.3 }],
      ],
      [
        [149825, 0.3, 1.95, 1],
        [190580, 0.04, 0.55, 0.3, { at: 1.4 }],
      ],
      [[166157, 1.4, 1.95, 1]],
      [[395736, 0.66, 1.8, 1, { rate: 0.93 }]],
      [[104033, 3.1, 1.95, 1]],
    ],
  },
  gasp: {
    db: -11,
    takes: [
      [[344407, 0.16, 0.3, 1]],
      [[318077, 0.4, 0.55, 1]],
      [[65620, 0.32, 0.8, 1]],
      [[171942, 6.36, 0.33, 1]],
      [[171942, 9.17, 0.4, 1]],
    ],
  },
  // 'no', mostly
  plea: {
    db: -10,
    takes: [
      [[336538, 7.14, 0.62, 1]],
      [[336538, 9.52, 1.3, 1]],
      [[345463, 0.05, 1.35, 1]],
      [[172080, 0.33, 1.4, 1]],
    ],
  },
  whimper: {
    db: -11,
    takes: [
      [[154427, 2.2, 0.4, 1]],
      [[154427, 6.74, 0.6, 1]],
      [[336538, 13.26, 0.48, 1]],
      [[336538, 4.5, 0.6, 1]],
      [[154427, 1.03, 0.52, 1]],
      [[154428, 5.27, 0.75, 1]],
    ],
  },
  choke: {
    db: -10,
    takes: [
      [[317440, 0.86, 1.2, 1]],
      [[317440, 4.7, 1.3, 1]],
      [[317439, 0.37, 0.75, 1]],
      [[318079, 2.14, 0.7, 1]],
      [[318079, 4.06, 0.9, 1]],
    ],
  },
  gurgle: {
    db: -9,
    takes: [
      [
        [190580, 0.03, 0.55, 1],
        [317440, 0.86, 0.4, 0.5, { at: 0.4 }],
        [162888, 6, 0.9, 0.45],
      ],
      [
        [190580, 0.03, 0.55, 1, { rate: 0.8 }],
        [154443, 0.02, 0.8, 0.6],
        [209576, 0.08, 0.9, 0.4],
      ],
      [
        [154443, 0.02, 0.8, 0.9, { rate: 0.85 }],
        [162893, 9.2, 1, 0.6],
        [190580, 0.03, 0.5, 0.6, { at: 0.25, rate: 0.9 }],
      ],
      [
        [317440, 1.56, 0.5, 0.9, { rate: 0.8 }],
        [167454, 0.1, 0.9, 0.7],
        [190580, 0.03, 0.55, 0.5, { at: 0.3 }],
      ],
    ],
  },
  // through a pillow, a sack or somebody's stomach
  muffled: {
    db: -9,
    takes: [
      [[104029, 0.12, 1.1, 1, { low: 520 }]],
      [[249791, 0.41, 1.1, 1, { low: 520 }]],
      [[169628, 2.5, 1, 1, { low: 520 }]],
      [[257691, 0.62, 1.1, 1, { low: 520 }]],
      [[149825, 0.3, 1.1, 1, { low: 560 }]],
      [[395736, 0.9, 1, 1, { low: 640 }]],
    ],
  },
  shriek: {
    db: -7,
    takes: [
      [[104031, 0.3, 1.9, 1]],
      [[104030, 0.95, 1.9, 1]],
      [[104028, 0.08, 1.65, 1]],
      [[169628, 2.6, 1.8, 1, { rate: 1.12 }]],
      [[104033, 1.5, 1.9, 1, { rate: 1.05 }]],
      [[391362, 2.65, 1.05, 1, { rate: 1.15 }]],
      [[134021, 0.6, 1.95, 1, { rate: 1.1 }]],
      [[395736, 0.66, 1.9, 1, { rate: 1.12 }]],
    ],
  },
  laugh: {
    db: -10,
    takes: [
      [[317479, 2.26, 1.4, 1]],
      [[336535, 1.5, 1.55, 1]],
      [[154504, 0.06, 0.95, 1]],
      [[148915, 0.14, 1.6, 1]],
      [[154508, 0.16, 1.6, 1]],
      [[119459, 0.22, 1.65, 1]],
      [[154507, 0.08, 1.1, 1]],
      [[154580, 0.13, 1.1, 1]],
    ],
  },
  burp: { db: -8, takes: [[[399750, 0.05, 1.2, 1]], [[399752, 0.03, 1.2, 1]], [[399760, 1, 1.3, 1]]] },
  moo: {
    db: -9,
    takes: [
      [[365134, 1.35, 0.7, 1]],
      [[365134, 16.75, 1.3, 1]],
      [[233127, 0.93, 1.3, 1]],
      [[233129, 0.26, 1.35, 1]],
    ],
  },
};
/** Vesna's. What is missing here is still generated. */
const WOMAN = {
  grunt: { db: -10, takes: [[[242622, 0.07, 0.28, 1]], [[242623, 0.05, 0.27, 1]]] },
  yell: { db: -8, takes: [[[384213, 0.67, 0.5, 1]], [[391358, 1.55, 0.62, 1]], [[384213, 5.0, 0.75, 1]]] },
  scream: {
    db: -7,
    takes: [
      [[391358, 0.09, 0.98, 1]],
      [[391358, 2.58, 0.9, 1]],
      [[208893, 1.18, 0.92, 1]],
      [[384213, 1.91, 1.1, 1]],
      [[220312, 0.1, 1.2, 1]],
    ],
  },
  shriek: {
    db: -7,
    takes: [[[208893, 4.47, 1.45, 1]], [[384213, 1.91, 1.45, 1]], [[241515, 0.28, 1.5, 1]]],
  },
  death: { db: -7, takes: [[[384213, 3.93, 1.85, 1]], [[208893, 4.47, 1.45, 1, { rate: 0.9 }]]] },
  gasp: { db: -10, takes: [[[318078, 0.4, 0.55, 1]], [[343878, 0.02, 0.55, 1]]] },
};
/** The boss is a pig, and pigs are very loud. */
const PIG = {
  effort: {
    db: -11,
    takes: [[[233147, 0.32, 0.22, 1, { rate: 0.85 }]], [[233171, 0.27, 0.36, 1, { rate: 0.9 }]]],
  },
  grunt: {
    db: -8.5,
    takes: [
      [[233173, 0.77, 0.36, 1, { rate: 0.95 }]],
      [[233171, 0.6, 0.4, 1, { rate: 0.95 }]],
      [[233147, 0.32, 0.24, 1, { rate: 0.75 }]],
    ],
  },
  yell: {
    db: -8,
    takes: [
      [[365141, 0.03, 0.68, 1]],
      [[233154, 16.42, 0.56, 1, { rate: 0.9 }]],
      [[233178, 0.47, 0.6, 1, { rate: 0.9 }]],
    ],
  },
  scream: {
    db: -7,
    takes: [
      [[233152, 0.36, 1.15, 1]],
      [[233178, 2.13, 1.03, 1, { rate: 0.9 }]],
      [[233155, 0.45, 1.2, 1]],
      [[233154, 5.2, 1.1, 1, { rate: 0.9 }]],
    ],
  },
  shriek: {
    db: -7,
    takes: [
      [[233155, 1.0, 1.9, 1, { rate: 1.05 }]],
      [
        [233152, 0.36, 1.6, 1],
        [365141, 0.03, 0.68, 0.6, { at: 0.8 }],
      ],
      [[233178, 0.45, 1.35, 1]],
    ],
  },
  death: {
    db: -7,
    takes: [
      [
        [233152, 0.36, 1.6, 1, { rate: 0.85 }],
        [190580, 0.04, 0.55, 0.35, { at: 1.2 }],
      ],
      [
        [233155, 0.45, 1.6, 1, { rate: 0.85 }],
        [233173, 0.77, 0.6, 0.6, { at: 1.3 }],
      ],
    ],
  },
  // a man and a pig, laughing at the same thing
  laugh: {
    db: -8,
    takes: [
      [
        [336535, 1.5, 1.35, 1, { rate: 0.72 }],
        [233147, 0.32, 0.24, 0.9, { at: 0.55, rate: 0.85 }],
        [233147, 0.32, 0.24, 0.9, { at: 1.25, rate: 0.78 }],
      ],
      [
        [317479, 2.26, 1.35, 1, { rate: 0.72 }],
        [233171, 0.27, 0.4, 0.8, { at: 0.9 }],
        [233147, 0.32, 0.24, 0.9, { at: 1.4, rate: 0.8 }],
      ],
    ],
  },
};
/** Gozan's: a man slowed down until he is far too big, with something behind him that is not a man at all. */
const BEAST = {
  yell: {
    db: -8,
    takes: [
      [
        [320247, 0.24, 0.62, 1, { rate: 0.74 }],
        [157890, 0.25, 0.8, 0.6],
      ],
      [
        [166157, 0.65, 0.65, 1, { rate: 0.8 }],
        [429124, 0.21, 0.85, 0.7],
      ],
      [
        [326743, 0.4, 0.69, 1],
        [256603, 0.3, 0.6, 0.7, { rate: 0.76 }],
      ],
    ],
  },
  scream: {
    db: -7,
    takes: [
      [
        [249791, 0.41, 1.1, 1, { rate: 0.74 }],
        [157890, 0.23, 1.13, 0.7],
      ],
      [
        [104029, 0.12, 1.15, 1, { rate: 0.7 }],
        [429124, 0.21, 0.98, 0.8, { at: 0.05 }],
      ],
      [
        [395736, 0.66, 1.1, 1, { rate: 0.68 }],
        [326743, 0.4, 0.69, 0.8],
      ],
      [
        [149825, 0.3, 1.1, 1, { rate: 0.74 }],
        [157890, 4.0, 0.99, 0.7, { at: 0.1 }],
      ],
    ],
  },
  shriek: {
    db: -7,
    takes: [
      [
        [104031, 0.3, 1.4, 1, { rate: 0.75 }],
        [429124, 0.21, 0.98, 0.7, { at: 0.2 }],
      ],
      [
        [169628, 2.6, 1.4, 1, { rate: 0.76 }],
        [326743, 0.4, 0.69, 0.8, { at: 0.1 }],
      ],
      [
        [104033, 1.5, 1.4, 1, { rate: 0.74 }],
        [157890, 0.23, 1.13, 0.7, { at: 0.2 }],
      ],
    ],
  },
  death: {
    db: -7,
    takes: [
      [
        [396799, 0, 1.45, 1, { rate: 0.75 }],
        [157890, 2.31, 0.9, 0.7, { at: 0.7 }],
      ],
      [
        [104035, 1.9, 1.45, 1, { rate: 0.75 }],
        [326743, 3.42, 0.69, 0.8, { at: 0.9 }],
      ],
    ],
  },
  laugh: {
    db: -10,
    takes: [
      [[336535, 1.5, 1.4, 1, { rate: 0.74 }]],
      [
        [148915, 3.22, 1.4, 1, { rate: 0.75 }],
        [157890, 2.31, 0.9, 0.4],
      ],
    ],
  },
};
/** Folly's: never quite sure whether it hurts or whether it is funny. */
const FOOL = {
  yell: {
    db: -8.5,
    takes: [
      [
        [68136, 0.07, 0.5, 1, { rate: 1.15 }],
        [405602, 2.76, 0.18, 0.7, { at: 0.35, rate: 1.1 }],
      ],
      [
        [343955, 0.03, 0.75, 1, { rate: 1.2 }],
        [405602, 3.04, 0.2, 0.6, { at: 0.45, rate: 1.1 }],
      ],
      [[405602, 0.39, 0.8, 1, { rate: 1.3 }]],
    ],
  },
  scream: {
    db: -7.5,
    takes: [
      [
        [134021, 0.04, 1.4, 1, { rate: 1.3 }],
        [405602, 0.39, 1.2, 0.6, { at: 0.1, rate: 1.25 }],
      ],
      [
        [343955, 0.03, 1.35, 1, { rate: 1.3 }],
        [405602, 1.5, 1.1, 0.6, { at: 0.2, rate: 1.2 }],
      ],
      [
        [104032, 0.22, 1.5, 1, { rate: 1.25 }],
        [405602, 0.6, 1.2, 0.5, { at: 0.2, rate: 1.4 }],
      ],
    ],
  },
  shriek: {
    db: -7.5,
    takes: [
      [
        [104028, 0.08, 1.5, 1, { rate: 1.25 }],
        [405602, 0.39, 1.2, 0.5, { at: 0.3, rate: 1.5 }],
      ],
      [
        [104030, 0.95, 2, 1, { rate: 1.28 }],
        [405602, 1.2, 1.2, 0.5, { at: 0.4, rate: 1.45 }],
      ],
    ],
  },
  death: {
    db: -7.5,
    takes: [
      [
        [104035, 1.9, 1.7, 1, { rate: 1.2 }],
        [405602, 1.5, 1.1, 0.8, { at: 0.9 }],
      ],
      [
        [134021, 0.04, 1.6, 1, { rate: 1.15 }],
        [405602, 0.39, 1, 0.8, { at: 0.9, rate: 0.9 }],
      ],
    ],
  },
  laugh: {
    db: -10,
    takes: [
      [[405602, 0.39, 1.5, 1, { rate: 1.1 }]],
      [[405602, 1.3, 1.95, 1, { rate: 1.18 }]],
      [[154508, 0.16, 1.6, 1, { rate: 1.3 }]],
    ],
  },
};
/** Nibbles's: small, sharp, and closer to a rat than anybody would like. */
const VERMIN = {
  grunt: {
    db: -10,
    takes: [
      [
        [218894, 2.32, 0.27, 1, { rate: 1.4 }],
        [143125, 6.92, 0.13, 0.7],
      ],
      [
        [399626, 0.55, 0.3, 1, { rate: 1.3 }],
        [143125, 9.36, 0.18, 0.7],
      ],
    ],
  },
  yell: {
    db: -8.5,
    takes: [
      [
        [336537, 1.14, 0.7, 1, { rate: 1.4 }],
        [143125, 7.86, 0.18, 0.7, { at: 0.25 }],
      ],
      [
        [68136, 0.07, 0.5, 1, { rate: 1.35 }],
        [397651, 0.31, 0.3, 0.3, { at: 0.05 }],
      ],
      [
        [391362, 1.38, 0.86, 1, { rate: 1.4 }],
        [143125, 9.81, 0.16, 0.7, { at: 0.35 }],
      ],
    ],
  },
  scream: {
    db: -7.5,
    takes: [
      [
        [104029, 0.12, 1.6, 1, { rate: 1.45 }],
        [143125, 7.38, 0.16, 0.6, { at: 0.5 }],
      ],
      [
        [169628, 0.1, 1.6, 1, { rate: 1.45 }],
        [397651, 0.31, 0.65, 0.25],
      ],
      [
        [391362, 2.65, 1.05, 1, { rate: 1.3 }],
        [143125, 9.36, 0.18, 0.7, { at: 0.55 }],
      ],
    ],
  },
  shriek: {
    db: -7.5,
    takes: [
      [
        [104031, 0.3, 2.6, 1, { rate: 1.5 }],
        [143125, 7.86, 0.18, 0.5, { at: 1.3 }],
      ],
      [
        [169628, 2.6, 2.4, 1, { rate: 1.5 }],
        [397651, 0.31, 0.65, 0.25, { at: 0.6 }],
      ],
    ],
  },
  death: {
    db: -7.5,
    takes: [
      [
        [345450, 0.06, 1.55, 1, { rate: 1.35 }],
        [143125, 9.81, 0.16, 0.7, { at: 1.05, rate: 0.8 }],
      ],
      [
        [396799, 0, 1.95, 1, { rate: 1.4 }],
        [143125, 7.38, 0.16, 0.7, { at: 1.3, rate: 0.75 }],
      ],
    ],
  },
  laugh: {
    db: -10,
    takes: [
      [[154580, 0.13, 1.1, 1, { rate: 1.4 }]],
      [[336535, 1.5, 1.8, 1, { rate: 1.45 }]],
      [[148915, 0.14, 2, 1, { rate: 1.45 }]],
    ],
  },
};
/** Sounds that lose nothing without their highest notes. */
const DULL = new Set([
  'chew',
  'squish',
  'gush',
  'gulp',
  'crowd',
  'slurp',
  'grind',
  'slap',
  'boot',
  'pad',
  'sock',
  'swish',
]);
const CRIES = { man: MAN, woman: WOMAN, pig: PIG, beast: BEAST, fool: FOOL, vermin: VERMIN };

const info = Object.fromEntries(
  ['dev', 'eval'].flatMap((part) =>
    Object.entries(JSON.parse(readFileSync(join(RAW, `${part}_clips_info_FSD50K.json`), 'utf8'))).map(
      ([id, v]) => [id, { ...v, part }],
    ),
  ),
);
const clips = new Map(),
  used = new Map();

async function clip(id) {
  if (clips.has(id)) return clips.get(id);
  const v = info[id];
  if (!v?.license.includes('publicdomain/zero')) throw new Error(`${id} is not CC0`);
  const f = join(RAW, `${id}.wav`);
  if (!existsSync(f)) {
    const r = await fetch(`${DATA}/${v.part}/${id}.wav`);
    if (!r.ok) throw new Error(`${id}: ${r.status}`);
    writeFileSync(f, Buffer.from(await r.arrayBuffer()));
  }
  const b = readFileSync(f);
  // FSD50K is all 16-bit mono at 44.1 kHz
  let at = 12;
  while (b.toString('latin1', at, at + 4) !== 'data') at += 8 + b.readUInt32LE(at + 4);
  const x = new Float32Array(Math.floor(b.readUInt32LE(at + 4) / 2));
  for (let i = 0; i < x.length; i++) x[i] = b.readInt16LE(at + 8 + i * 2) / 32768;
  clips.set(id, x);
  return x;
}

const peak = (x) => x.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
/** The loudest `s` seconds, in dB. */
function loud(x, s = 0.05) {
  const n = Math.min(x.length, Math.round(RATE * s));
  let e = 0,
    top = 0;
  x.forEach((v, i) => {
    e += v * v - (i >= n ? x[i - n] ** 2 : 0);
    top = Math.max(top, e);
  });
  return 10 * Math.log10(top / n + 1e-12);
}
/** Two passes of a second-order filter, which leaves nearly nothing on the wrong side. */
function filter(x, hz, high) {
  const w = (2 * Math.PI * hz) / RATE,
    c = Math.cos(w),
    a = Math.sin(w) / 1.414,
    a0 = 1 + a,
    b0 = (high ? 1 + c : 1 - c) / 2 / a0,
    b1 = (high ? -(1 + c) : 1 - c) / a0,
    a1 = (-2 * c) / a0,
    a2 = (1 - a) / a0;
  for (let pass = 0; pass < 2; pass++) {
    let x1 = 0,
      x2 = 0,
      y1 = 0,
      y2 = 0;
    for (let i = 0; i < x.length; i++) {
      const y = b0 * (x[i] + x2) + b1 * x1 - a1 * y1 - a2 * y2;
      x2 = x1;
      x1 = x[i];
      y2 = y1;
      x[i] = y1 = y;
    }
  }
  return x;
}
/** Clips with a rumble or a hum in them, and what to take away below. */
const HIGH = { 160828: 200, 190580: 220, 154443: 150, 162888: 150, 162893: 150 };
/** One layer: cut, slowed down or sped up, filtered, faded, and as loud as it can be. */
async function layer([id, from, len, vol, o = {}], hit) {
  const src = await clip(id),
    rate = o.rate ?? 1;
  let a = Math.round(from * RATE);
  const n = Math.min(Math.round(len * RATE), src.length - a);
  if (n <= 0) throw new Error(`${id} ends before ${from}`);
  if (hit) {
    // from the moment it hits
    const top = peak(src.subarray(a, a + n)),
      on = src.subarray(a, a + n).findIndex((v) => Math.abs(v) > top * 0.35);
    a = Math.max(0, a + on - Math.round(RATE * 0.002));
  }
  const m = Math.floor(Math.min(n, src.length - a) / rate),
    x = new Float32Array(m);
  for (let i = 0; i < m; i++) {
    const p = a + i * rate,
      k = Math.floor(p);
    x[i] = (src[k] ?? 0) + ((src[k + 1] ?? 0) - (src[k] ?? 0)) * (p - k);
  }
  filter(x, o.high ?? HIGH[id] ?? 35, true);
  if (o.low) filter(x, o.low, false);
  const inn = RATE * (hit ? 0.0015 : 0.008),
    out = Math.min(m * 0.35, RATE * 0.12);
  for (let i = 0; i < m; i++) x[i] *= Math.min(1, i / inn) * Math.min(1, (m - 1 - i) / out);
  const k = vol / peak(x);
  used.set(id, info[id]);
  return { at: Math.round((o.at ?? 0) * RATE), x: x.map((v) => v * k) };
}
/** A cry with its quiet beginning cut off and its quiet parts brought halfway up to the loud ones. */
function even(x) {
  const top = 10 ** (loud(x, 0.2) / 20),
    level = new Float32Array(x.length),
    a = 1 - Math.exp(-1 / (RATE * 0.03));
  for (const back of [false, true])
    for (let i = 0, e = 0; i < x.length; i++) {
      const j = back ? x.length - 1 - i : i;
      e += a * (x[j] ** 2 - e);
      level[j] = Math.max(level[j], Math.sqrt(e));
    }
  const from = Math.max(
      0,
      level.findIndex((v) => v > top * 0.2),
    ),
    inn = RATE * 0.008,
    y = x.map((v, i) => v * Math.min(2.8, Math.sqrt(top / Math.max(level[i], top * 0.05)))).slice(from);
  return y.map((v, i) => v * Math.min(1, i / inn, (y.length - 1 - i) / (RATE * 0.04)));
}
async function take(layers, { db, hit }, cry) {
  const ls = [];
  for (const l of layers) ls.push(await layer(l, hit));
  let sum = new Float32Array(Math.max(...ls.map((l) => l.at + l.x.length)));
  for (const l of ls) l.x.forEach((v, i) => (sum[l.at + i] += v));
  if (cry) sum = even(sum);
  const over = cry ? 0.2 : 0.05;
  // turned up until it is loud enough, with the peaks rounded off rather than cut. Some never get there
  const top = peak(sum);
  let best = sum;
  for (let drive = 0.9; drive < 5; drive *= 1.06) {
    best = sum.map((v) => 0.9 * Math.tanh((v / top) * drive));
    const k = 0.9 / peak(best);
    best = best.map((v) => v * k);
    if (loud(best, over) >= db) break;
  }
  const down = 10 ** (Math.min(0, db - loud(best, over)) / 20);
  return best.map((v) => v * down);
}
function wav(x) {
  const b = Buffer.alloc(44 + x.length * 2);
  b.write('RIFF', 0);
  b.writeUInt32LE(36 + x.length * 2, 4);
  b.write('WAVEfmt ', 8);
  b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20);
  b.writeUInt16LE(1, 22);
  b.writeUInt32LE(RATE, 24);
  b.writeUInt32LE(RATE * 2, 28);
  b.writeUInt16LE(2, 32);
  b.writeUInt16LE(16, 34);
  b.write('data', 36);
  b.writeUInt32LE(x.length * 2, 40);
  x.forEach((v, i) => b.writeInt16LE(Math.round(v * 32767), 44 + i * 2));
  return b;
}

mkdirSync(OUT, { recursive: true });
for (const f of readdirSync(OUT)) if (f.endsWith('.flac')) rmSync(join(OUT, f));
const counts = {};
for (const [set, sounds] of Object.entries({ foley: FOLEY, ...CRIES })) {
  counts[set] = {};
  for (const [s, spec] of Object.entries(sounds)) {
    counts[set][s] = spec.takes.length;
    const got = [];
    for (const [i, t] of spec.takes.entries()) {
      const x = await take(t, spec, set !== 'foley'),
        name = `${set === 'foley' ? '' : set + '-'}${s}-${i + 1}`,
        tmp = join(RAW, 'cut.wav');
      writeFileSync(tmp, wav(x));
      // lossless, so that hits keep their first milliseconds, and every browser can read it
      // nobody screams above 15 kHz, and nothing gushes there. Leaving that out saves a third
      const how = set !== 'foley' || DULL.has(s) ? 'flac@32000' : 'flac';
      execFileSync('afconvert', ['-f', 'flac', '-d', how, tmp, join(OUT, `${name}.flac`)]);
      got.push(`${(x.length / RATE).toFixed(2)}s ${loud(x, set === 'foley' ? 0.05 : 0.2).toFixed(1)}`);
    }
    console.log(set, s, spec.db, '|', got.join(', '));
  }
}
const rows = [...used]
  .sort(([a], [b]) => a - b)
  .map(([id, v]) => {
    const say = (t) => t.replace(/[|\r\n]/g, ' ').trim();
    return `| [${say(v.title)}](https://freesound.org/s/${id}/) | ${say(v.uploader)} | CC0 1.0 |`;
  });
writeFileSync(
  join(OUT, 'SOURCES.md'),
  `# Where the recordings come from

Every sound in this folder was cut from the ${rows.length} clips below. Each one was put in the public domain by whoever
uploaded it to Freesound, under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/): anybody may
copy, change and pass them on, without asking or giving credit. They are credited here anyway.

The clips came by way of [FSD50K](https://zenodo.org/records/4060432) (Fonseca, Favory, Pons, Font and Serra),
a collection of Freesound clips that lists the licence of each. The collection as a whole is under
[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

\`scripts/cut-recordings.mjs\` says which part of which clip went into which sound. It writes this list too, and
refuses clips under any other licence. The clips were cut, layered, filtered, and changed in pitch and volume.

Not used, whatever their licence: recordings of people who were really hurt, of children, or of anybody named.

| Clip | By | Licence |
| --- | --- | --- |
${rows.join('\n')}
`,
);
console.log(JSON.stringify(counts), rows.length, 'clips');
