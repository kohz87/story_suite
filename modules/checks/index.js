// The checks module (core, always on, RPG or not): one d20 for a check against a difficulty, with the actor's standalone bonuses and NPC State's
// social modifier. Its numbers are settings (Check numbers), its wording is the narrator's teaching (prompt-blocks.js), and its results are
// recorded per reply. Skills (modules/skills, a switch of its own) add the rank and gear bonus and grow from use (skill-use.js). Public face: the part and the `? check` kind.

import { blockText } from '../../core/prompt-blocks/block-text.js';
import { CHECKS_PROMPT_BLOCKS } from './prompt-blocks.js';
import { NUMBER_DEFAULTS, NUMBER_SCHEMA } from './numbers.js';
import { commands } from './commands.js';
import { kind as checkKind } from './capture.js';
import { initialChecks } from './state.js';
import { validateChecks } from './validate.js';
import { queries } from './queries.js';
import { TOPIC_NAMES } from './topics.js';

export { checkKind };

const TEACH_IDS = ['checks.teach.when', 'checks.teach.difficulty', 'checks.teach.roll', 'checks.teach.tell'];

export const part = {
    promptBlocks: CHECKS_PROMPT_BLOCKS,
    domains: {
        checks: { initial: initialChecks, validate: slice => validateChecks(slice, TOPIC_NAMES) },
    },
    context: {
        static: () => TEACH_IDS.map(id => blockText(CHECKS_PROMPT_BLOCKS, id)).join('\n'),
        tail: () => ({ lines: [], optional: [] }),
        budget: 1,
    },
    commands,
    queries,
    kinds: { check: checkKind },
    settings: {
        section: 'Check numbers',
        defaults: { social: true, ...NUMBER_DEFAULTS },
        schema: {
            social: { type: 'bool', label: 'Add how a person feels about you (NPC State)' },
            ...NUMBER_SCHEMA,
        },
    },
};
