/* NPC State one-pass lines builder: the rules part (the same every reply until the reader edits a block). Sent by runtime-injection in hosted one-pass mode (N7); starts with the
   NPC CHANGES header. The paragraphs are prompt blocks (../../lines-prompt-blocks.js), read here at call time, in the order the rules are sent: goal and status, mood (only with
   `moodWord`), the memory line, where, what is not written, level (only with `levelOn`), abilities and keepsakes, new people, changed only, memories, death, other names, toward,
   and the travelling sentence last. The relationships paragraph (NSD2) is not here: see npc-meters-prompt-parts/lines-text.js. */
import { blockText } from '../../../../core/prompt-blocks/block-text.js';
import { NPC_LINES_PROMPT_BLOCKS, NPC_LINES_FLAGS } from '../../lines-prompt-blocks.js';

// `moodWord`: the held mood sentence (default off). `levelOn`: the RPG feature is on (the Level sentence is sent only then). The rest is always sent.
export function buildLinesRules(flags = {}) {
    return NPC_LINES_PROMPT_BLOCKS
        .filter(block => !NPC_LINES_FLAGS[block.id] || flags[NPC_LINES_FLAGS[block.id]])
        .map(block => blockText(NPC_LINES_PROMPT_BLOCKS, block.id))
        .join('\n');
}
