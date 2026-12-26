import type { CharId } from '../moves.ts';
import type { Look } from '../rig.ts';

/** How each fighter is drawn. src/boot.ts adds the models before the game starts, and drops anyone without one. */
export const LOOKS = {} as Record<CharId, Look>;
