// Story Suite v2: the card's own fields ("+ Add your own field"): a name and what the narrator should keep, stored in `cardFields.custom`. Each one's
// narrator line is a wording block of module `card` (card-blocks.js), so it is edited and reset like the others.

import { CUSTOM_MAX, CUSTOM_NAME_MAX, CUSTOM_KEEP_MAX } from './card-custom-limits.js';

const customOf = raw => (raw && Array.isArray(raw.custom) ? raw.custom.filter(item => item && typeof item.id === 'string' && typeof item.name === 'string') : []);

/** The custom fields as stored: [{ id, name, keep }]. */
export function readCustomFields(raw) {
    return customOf(raw).map(item => ({ id: item.id, name: item.name, keep: typeof item.keep === 'string' ? item.keep : '' }));
}

/**
 * Adds a field: `{ name, keep }`. → { setting } with the new setting, or { error } (in words the page shows): a name and a keep text are required, the
 * name is unique (ignoring case), and there is room for CUSTOM_MAX fields.
 */
export function addCustomField(raw, { name, keep } = {}) {
    const title = String(name ?? '').trim();
    const text = String(keep ?? '').trim();
    const list = readCustomFields(raw);
    if (!title) return { error: 'Give the field a name.' };
    if (title.length > CUSTOM_NAME_MAX) return { error: `The name is at most ${CUSTOM_NAME_MAX} characters.` };
    if (!text) return { error: 'Say what the narrator should keep for this field.' };
    if (text.length > CUSTOM_KEEP_MAX) return { error: `What to keep is at most ${CUSTOM_KEEP_MAX} characters.` };
    if (list.some(item => item.name.toLowerCase() === title.toLowerCase())) return { error: 'A field with that name is already on the card.' };
    if (list.length >= CUSTOM_MAX) return { error: `The card takes at most ${CUSTOM_MAX} of your own fields.` };
    const top = list.reduce((most, item) => Math.max(most, Number(item.id.replace(/^custom-/, '')) || 0), 0);
    const custom = [...list, { id: `custom-${top + 1}`, name: title, keep: text }];
    return { setting: { ...(raw && typeof raw === 'object' ? raw : {}), custom } };
}

/** The setting without the field `id` (other stored parts are kept). */
export function removeCustomField(raw, id) {
    return { ...(raw && typeof raw === 'object' ? raw : {}), custom: readCustomFields(raw).filter(item => item.id !== id) };
}
