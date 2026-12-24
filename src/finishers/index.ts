// How every fighter's finishers look. What they do to people is in the same files, and part of the fighter's data.
import type { CharId } from '../moves.ts';
import type { Cut } from '../ultimates/show.ts';
import { cuts as dusty } from './dusty.ts';
import { cuts as gozan } from './gozan.ts';
import { cuts as vesna } from './vesna.ts';
import type { Attacks, Poses } from './kit.ts';

export type Cuts = (attacks: Attacks, poses: Poses) => Record<'first' | 'second' | 'secret', Cut>;
export const CUTS: Record<CharId, Cuts> = { vesna, gozan, dusty, ace: gozan, stache: gozan, snooze: gozan };
