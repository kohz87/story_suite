// The job: checking a lore entry's figure fields: `portrait` (a picture file beside the pack, named as a cast portrait is) and `names` (the full
// names the figure is known by, which NPC State matches a met person's dossier against). Each needs the other; a name belongs to one entry and is
// no cast person's name or alias.

import { PORTRAIT_NAME } from '../../limits.js';

const MOST_NAMES = 6;
const NAME_MAX = 60;
// A name as a comparison key (letters and digits only, lower case): the reading NPC State's name match uses.
const nameKey = value => String(value).normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
// A full name: two or more words, or one hyphenated word ("Meadowsweet-at-Dusk"); never a lone first name.
const fullName = value => /\s/.test(value.trim()) || /^[^\s-]+(?:-[^\s-]+)+$/.test(value.trim());

/**
 * Checks `record.portrait` and `record.names` through `say(field, message, code?)`. `taken` maps the name keys of the entries already kept to their
 * titles; `castNames` (from castNameKeys) the cast's names and aliases to the person's name. Returns the entry's name keys (empty when it has none
 * or one is wrong), for the caller to add to `taken` once the entry is kept.
 */
export function checkFigure(record, say, taken, castNames = new Map()) {
    const hasPortrait = record.portrait !== undefined;
    const hasNames = record.names !== undefined;
    if (hasPortrait && !(typeof record.portrait === 'string' && PORTRAIT_NAME.test(record.portrait))) say('portrait', 'portrait must be the name of an image file beside the pack, like "ottilde.webp".');
    else if (hasPortrait && !hasNames) say('names', 'a lore entry with a portrait needs "names": the full names its figure is known by.');
    if (!hasNames) return [];
    if (!hasPortrait) say('portrait', '"names" belongs to a lore entry with a "portrait" (a named figure with a picture).');
    if (!Array.isArray(record.names) || !record.names.length || record.names.length > MOST_NAMES) { say('names', `names must be a list of 1 to ${MOST_NAMES} full names.`); return []; }
    const keys = [];
    for (const name of record.names) {
        if (typeof name !== 'string' || !name.trim() || name.trim().length > NAME_MAX) { say('names', `each name must be text of 1 to ${NAME_MAX} characters.`); return []; }
        const shown = name.trim().slice(0, NAME_MAX);
        if (!fullName(name)) { say('names', `"${shown}" is one word; a figure's name is a full name of two or more words, or one hyphenated word.`); return []; }
        const key = nameKey(name);
        if (keys.includes(key)) { say('names', `"${shown}" is listed twice.`, 'DUPLICATE'); return []; }
        if (castNames.has(key)) { say('names', `"${shown}" is a name of the cast person "${castNames.get(key)}"; a lore figure's names are its own (that person's picture comes from the cast).`, 'DUPLICATE'); return []; }
        if (taken.has(key)) { say('names', `"${shown}" is also a name of the lore entry "${taken.get(key)}"; a figure's name belongs to one entry.`, 'DUPLICATE'); return []; }
        keys.push(key);
    }
    return keys;
}

/** The cast's names and aliases as name keys, each to the person's name: what checkFigure refuses as a figure's name. */
export function castNameKeys(cast) {
    const out = new Map();
    for (const person of Array.isArray(cast) ? cast : []) {
        for (const name of [person?.name, ...(Array.isArray(person?.aliases) ? person.aliases : [])]) if (typeof name === 'string' && nameKey(name)) out.set(nameKey(name), String(person.name ?? name));
    }
    return out;
}
