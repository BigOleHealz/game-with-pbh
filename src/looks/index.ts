import type { CharId } from '../moves.ts';
import type { Look } from '../rig.ts';
import { gozan } from './gozan.ts';
import { vesna } from './vesna.ts';

/** How each fighter is drawn. The build fails if someone on the roster has no look. */
export const LOOKS: Record<CharId, Look> = { vesna, gozan };
