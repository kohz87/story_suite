// Story Suite v2: the card's own fields ("+ Add your own field"): a name and what the narrator should keep, stored in `cardFields.custom`. Each one's
// narrator line is a wording block of module `card` (card-blocks.js), so it is edited and reset like the others.

import { CUSTOM_MAX, CUSTOM_NAME_MAX, CUSTOM_KEEP_MAX } from './card-custom-limits.js';

const customOf = raw => (raw && Array.isArray(raw.custom) ? raw.custom.filter(item => item && typeof item.id === 'string' && typeof item.name === 'string') : []);

/** The custom fields as stored: [{ id, name, keep }]. */
export function readCustomFields(raw) {
    return customOf(raw).map(item => ({ id: item.id, name: item.name, keep: typeof item.keep === 'string' ? item.keep : '' }));
}

// What is wrong with a field's name and keep text among `list` (the other fields), in words the page shows; '' when nothing is.
function problemOf(title, text, list) {
    if (!title) return 'Give the field a name.';
    if (title.length > CUSTOM_NAME_MAX) return `The name is at most ${CUSTOM_NAME_MAX} characters.`;
    if (!text) return 'Say what the narrator should keep for this field.';
    if (text.length > CUSTOM_KEEP_MAX) return `What to keep is at most ${CUSTOM_KEEP_MAX} characters.`;
    if (list.some(item => item.name.toLowerCase() === title.toLowerCase())) return 'A field with that name is already on the card.';
    return '';
}

const withCustom = (raw, custom) => ({ ...(raw && typeof raw === 'object' ? raw : {}), custom });

/**
 * Adds a field: `{ name, keep }`. → { setting } with the new setting, or { error } (in words the page shows): a name and a keep text are required, the
 * name is unique (ignoring case), and there is room for CUSTOM_MAX fields.
 */
export function addCustomField(raw, { name, keep } = {}) {
    const title = String(name ?? '').trim();
    const text = String(keep ?? '').trim();
    const list = readCustomFields(raw);
    const error = problemOf(title, text, list) || (list.length >= CUSTOM_MAX ? `The card takes at most ${CUSTOM_MAX} of your own fields.` : '');
    if (error) return { error };
    const top = list.reduce((most, item) => Math.max(most, Number(item.id.replace(/^custom-/, '')) || 0), 0);
    return { setting: withCustom(raw, [...list, { id: `custom-${top + 1}`, name: title, keep: text }]) };
}

/** Changes the field `id` to `{ name, keep }`. → { setting } or { error }, with the same rules as adding one. */
export function updateCustomField(raw, id, { name, keep } = {}) {
    const title = String(name ?? '').trim();
    const text = String(keep ?? '').trim();
    const list = readCustomFields(raw);
    if (!list.some(item => item.id === id)) return { error: 'That field is not on the card.' };
    const error = problemOf(title, text, list.filter(item => item.id !== id));
    return error ? { error } : { setting: withCustom(raw, list.map(item => (item.id === id ? { id, name: title, keep: text } : item))) };
}

/** The setting without the field `id`, its switch and its place in the order (a later field may get the same id); other stored parts are kept. */
export function removeCustomField(raw, id) {
    const next = withCustom(raw, readCustomFields(raw).filter(item => item.id !== id));
    if (next.checked) next.checked = Object.fromEntries(Object.entries(next.checked).filter(([key]) => key !== id));
    if (Array.isArray(next.order)) next.order = next.order.filter(key => key !== id);
    return next;
}
