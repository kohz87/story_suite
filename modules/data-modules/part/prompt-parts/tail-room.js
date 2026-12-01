// How much of the prompt tail one module may take, in tokens.
import { DM_LIMITS as L } from '../../schema.js';

// What a module may take of the prompt's tail: 100 tokens, more for a block with a List of entries.
export const tailRoom = definition => (Object.values(definition?.state ?? {}).some(schema => schema?.type === 'entries') ? L.listTailTokens : L.tailTokens);
