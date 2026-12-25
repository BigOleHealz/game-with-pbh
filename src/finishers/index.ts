// How every fighter's finishers look. What they do to people is in the same files, and part of the fighter's data.
import type { CharId } from '../moves.ts';
import type { Cut } from '../ultimates/show.ts';
import { cuts as ace } from './ace.ts';
import { cuts as dusty } from './dusty.ts';
import { cuts as folly } from './folly.ts';
import { cuts as gozan } from './gozan.ts';
import type { Attacks, Poses } from './kit.ts';
import { cuts as nibbles } from './nibbles.ts';
import { cuts as snooze } from './snooze.ts';
import { cuts as stache } from './stache.ts';
import { cuts as swine } from './swine.ts';
import { cuts as vesna } from './vesna.ts';

export type Cuts = (attacks: Attacks, poses: Poses) => Record<'first' | 'second' | 'secret', Cut>;
export const CUTS: Record<CharId, Cuts> = { vesna, gozan, dusty, ace, stache, snooze, nibbles, folly, swine };
