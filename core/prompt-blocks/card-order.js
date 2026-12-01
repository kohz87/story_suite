// Story Suite v2: the card's whole field list in the reader's order: the built-in fields and their own, each on or off. Moving one stores `cardFields.order`.

import { readCardFields } from './card-fields.js';
import { readCustomFields } from './card-custom.js';

/** → [{ id, label, on, own, keep }] in the stored order; a field the order does not name follows, built-ins before the reader's own (which start on). */
export function readCardList(raw) {
    const own = readCustomFields(raw).map(item => ({ id: item.id, label: item.name, on: raw?.checked?.[item.id] !== false, own: true, keep: item.keep }));
    const all = [...readCardFields(raw).map(field => ({ ...field, own: false, keep: '' })), ...own];
    const order = Array.isArray(raw?.order) ? raw.order : [];
    const place = field => { const at = order.indexOf(field.id); return at < 0 ? order.length + all.indexOf(field) : at; };
    return [...all].sort((a, b) => place(a) - place(b));
}

/** The setting with field `id` moved to position `to` (kept inside the list); an unknown id changes nothing. */
export function moveCardField(raw, id, to) {
    const ids = readCardList(raw).map(field => field.id);
    const from = ids.indexOf(id);
    if (from < 0 || !Number.isInteger(to)) return raw;
    ids.splice(from, 1);
    ids.splice(Math.max(0, Math.min(ids.length, to)), 0, id);
    return { ...(raw && typeof raw === 'object' ? raw : {}), order: ids };
}
