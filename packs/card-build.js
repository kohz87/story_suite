// The job: a SillyTavern V2 character card made from a world pack's card text (`content.start.card` and `content.start.greetings`), each
// greeting with its start line: what Studio's Export card saves and what Settings › Packs "Make a card from this pack" creates. Pure. Nothing
// else of the pack goes in: no cast, lore, secrets or stages; only the card's own text, the pack's name, description, author, id and version.
// `doc` is the pack as its file writes it (the checked pack keeps no greetings).

import { composeStartLine } from '../core/start-line.js';

const SAFE = /[^a-z0-9.-]+/gi;
const isObject = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const text = value => (typeof value === 'string' ? value : '');
const fileId = doc => String(doc?.id ?? '').replace(SAFE, '-') || 'pack';

/** The pack's places as `packs.content` gives them (what the start line's composer matches names against). */
export function placesOf(doc) {
    const places = Array.isArray(doc?.content?.places) ? doc.content.places : [];
    return places.filter(place => isObject(place) && typeof place.id === 'string' && typeof place.name === 'string')
        .map(place => ({ pack: doc.id, slug: place.id, id: `pack.${doc.id}/${place.id}`, name: place.name, aliases: Array.isArray(place.aliases) ? place.aliases.filter(word => typeof word === 'string') : [] }));
}

/** The start line the card writes above the greeting `greeting` of the world pack `doc`, or '' when none is written. */
export function greetingLine(doc, greeting) {
    if (!isObject(greeting) || (greeting.date !== undefined && !isObject(greeting.date))) return '';
    const start = isObject(doc?.content?.start) ? doc.content.start : {};
    return composeStartLine(greeting, { start: { date: isObject(start.date) ? start.date : undefined, place: start.place }, world: doc.id, places: placesOf(doc) });
}

/**
 * The card of a world pack with greetings: `{ base (the file name without its ending), json (the card as text) }`.
 * `lorebook`: false for no link; true links the book Studio's Export lorebook writes ("<pack id>-lorebook"); a string links the book of
 * that name. `name`: another name for the card than the pack's own.
 */
export function buildCard(doc, { lorebook = false, name } = {}) {
    const start = doc.content.start;
    const card = isObject(start.card) ? start.card : {};
    const [first, ...alternates] = start.greetings.map(greeting => [greetingLine(doc, greeting), greeting.text].filter(Boolean).join('\n'));
    const book = typeof lorebook === 'string' ? lorebook : lorebook ? `${fileId(doc)}-lorebook` : '';
    const notes = [
        `This card needs the Story Suite world pack "${text(doc.name)}" (${text(doc.id)}), version ${text(doc.version)}. Install the pack in Story Suite separately: the card carries its greetings, not the pack.`,
        book ? `The card is linked to the lorebook "${book}": import that lorebook too.` : '',
    ].filter(Boolean).join('\n');
    const shared = {
        name: name || (text(card.name).trim() ? card.name : text(doc.name) || text(doc.id)),
        // (a blank description stays blank: the pack's own is written for the pack's reader, and the narrator would read it)
        description: text(card.description),
        personality: '',
        scenario: '',
        first_mes: first,
        mes_example: '',
    };
    const data = {
        ...shared, creator_notes: notes, system_prompt: '', post_history_instructions: '', alternate_greetings: alternates, tags: [],
        creator: text(doc.author), character_version: text(doc.version), extensions: book ? { world: book } : {},
    };
    return { base: `${fileId(doc)}-card`, json: JSON.stringify({ spec: 'chara_card_v2', spec_version: '2.0', data, ...shared }, null, 2) };
}
