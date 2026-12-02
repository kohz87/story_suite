// The room a story has for blocks.
import { DM_LIMITS } from './limits.js';
import { freeze } from './shared-freeze.js';

/**
 * The room a story has for blocks: its own (`definitions`) and all active (`pins`). Bytes (`pinsBytes` 262144) cap it too: a companion's two blocks
 * are about 29 KB, so about 8 fit by size before the block counts.
 */
export const dmRoom = () => freeze({ definitions: DM_LIMITS.definitions, pins: DM_LIMITS.pins });
