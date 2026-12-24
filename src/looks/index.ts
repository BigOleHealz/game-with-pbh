import type { CharId } from '../moves.ts';
import type { Look } from '../rig.ts';
import { gozan } from './gozan.ts';
import type { ModelId } from './models.ts';
import { swine } from './swine.ts';
import { vesna } from './vesna.ts';

/** Fighters drawn in code. The build fails if someone on the roster has neither this nor a model. */
const drawn: Record<Exclude<CharId, ModelId>, Look> = { vesna, gozan, swine };
/** How each fighter is drawn. src/boot.ts adds the models before the game starts, and drops anyone without one. */
export const LOOKS = { ...drawn } as Record<CharId, Look>;
