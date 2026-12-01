// Story Suite v2: the text a module's static block sends, for code that builds its prompt: the reader's (or the bound host's) text for the block, else its
// own default with the `[[name]]` values filled in. Call it inside a function, never at module load (the host is bound after the modules load).

import { promptText } from './bound.js';
import { fillTokens } from './fill.js';

/** `blocks`: a list of blocks (a module's static list), `id`: one of them, `values`: its `[[name]]` values (default: the block's own). */
export function blockText(blocks, id, values) {
    const block = blocks.find(item => item.id === id);
    if (!block) throw new Error(`No prompt block ${id}`);
    const given = values ?? block.values?.() ?? {};
    return promptText(id, fillTokens(block.text, given), given);
}
