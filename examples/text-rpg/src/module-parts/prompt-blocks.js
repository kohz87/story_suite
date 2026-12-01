// The Text RPG narrator rules as a prompt block (Settings: Prompts and card). The `rules` setting is where the reader's own text used to be kept.

import { MODULE_ID } from './constants.js';
import { STATIC_TEXT } from './static-text.js';

export const RULES_BLOCK = Object.freeze({
    id: 'text-rpg.rules', module: 'text-rpg', title: 'Narrator rules', kind: 'wording', text: STATIC_TEXT,
    legacy: { module: MODULE_ID, field: 'rules' },
});
