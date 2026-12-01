// Story Suite v2: What the play card shows: the eight built-in fields as a checklist, stored under the host setting `cardFields`
// ({ checked: { [field id]: boolean }, custom: [...], order: [field id] }) that the card reads
// (card-order.js gives the whole list in the reader's order). Pure: the caller stores what these return.

export const CARD_KEY = 'cardFields';

/** The card's built-in fields in the order the checklist shows them; `on` is the default. */
export const CARD_FIELDS = Object.freeze([
    { id: 'time', label: 'Date and time', on: true },
    { id: 'place', label: 'Place', on: true },
    { id: 'weather', label: 'Weather', on: true },
    { id: 'purse', label: 'Purse', on: true },
    { id: 'here', label: 'Who is here', on: true },
    { id: 'condition', label: 'Condition', on: true },
    { id: 'outfit', label: 'Outfit', on: false },
    { id: 'position', label: 'Position', on: false },
]);

const checkedOf = raw => (raw && typeof raw.checked === 'object' && raw.checked !== null && !Array.isArray(raw.checked) ? raw.checked : {});

/** The checklist as the card shows it: [{ id, label, on }] in CARD_FIELDS order, with the stored choice where there is one. A stored value that is not a
 * boolean is the default. */
export function readCardFields(raw) {
    const checked = checkedOf(raw);
    return CARD_FIELDS.map(field => ({ id: field.id, label: field.label, on: typeof checked[field.id] === 'boolean' ? checked[field.id] : field.on }));
}

/** The setting with one field (built-in, or one of the reader's own) switched on or off. An unknown id throws. Other stored parts are kept. */
export function setCardField(raw, id, on) {
    const own = Array.isArray(raw?.custom) && raw.custom.some(item => item?.id === id);
    if (!own && !CARD_FIELDS.some(field => field.id === id)) throw new Error(`Unknown card field ${id}`);
    return { ...(raw && typeof raw === 'object' ? raw : {}), checked: { ...checkedOf(raw), [id]: Boolean(on) } };
}
