// Story Suite v2: the registry blocks for the card's own fields. Pass the result to `registry.setModuleBlocks('card', ...)` whenever the setting changes.

import { readCustomFields } from './card-custom.js';

/** The custom fields as wording blocks of module `card`: id `card.<field id>`, title "Card: <name>", default text what the narrator should keep. */
export function cardFieldBlocks(raw) {
    return readCustomFields(raw).map(item => ({ id: `card.${item.id}`, module: 'card', title: `Card: ${item.name}`, kind: 'wording', text: item.keep }));
}
