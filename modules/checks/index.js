// The checks module (core, always on, RPG or not): one d20 for a check against a difficulty, with the actor's standalone bonuses and NPC State's
// social modifier. Its numbers are settings (Check numbers), its wording is the narrator's teaching (prompt-text.js), and its results are
// recorded per reply. Skills (modules/skills, a switch of its own) add the rank and gear bonus and grow from use (skill-use.js). Public face: the part and the `? check` kind.

import { CHECK_TEACHING } from './prompt-text.js';
import { NUMBER_DEFAULTS, NUMBER_SCHEMA } from './numbers.js';
import { commands } from './commands.js';
import { kind as checkKind } from './capture.js';
import { initialChecks } from './state.js';
import { validateChecks } from './validate.js';
import { queries } from './queries.js';
import { TOPIC_NAMES } from './topics.js';

export { checkKind };

export const part = {
    domains: {
        checks: { initial: initialChecks, validate: slice => validateChecks(slice, TOPIC_NAMES) },
    },
    context: {
        static: () => CHECK_TEACHING,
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
