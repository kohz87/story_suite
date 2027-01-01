// The job: what a greeting's start line gives the reader's character beside its fields: the skills they start with and the things they carry, one `skill:` or
// `item:` field each. What an entry may hold, reading one, and writing a greeting's. The pack checker, the writer and the reader of the line all ask here. Pure.

import { RANK_NAMES, rankIndexOf } from '../../modules/skills/ranks.js';

/** The two lists (`skills`, `items`): the field's `word`, the most entries, and the most characters of a name and of a description. */
export const START_GIVEN = Object.freeze({
    skills: Object.freeze({ word: 'skill', count: 6, name: 40, desc: 120, keys: Object.freeze(['name', 'rank', 'desc']) }),
    items: Object.freeze({ word: 'item', count: 12, name: 60, desc: 120, qty: 999, keys: Object.freeze(['name', 'qty', 'equipped', 'desc']) }),
});
// What would end the field, the line or the comment, be a macro or be no plain text; a name also ends at its count, brackets or colon.
const PLAIN = /^[^|<>{}\p{Cc}\p{Zl}\p{Zp}]*$/u;
const NAME = /^[^:()]+$/u;
const COUNTED = /\sx\d+$/iu;
// `Name x2 (Adept): words`.
const ENTRY = /^([^:()]+?)(?:\s+x(\d+))?(?:\s*\(([^()]*)\))?(?:\s*:\s*(.*))?$/iu;

const words = (value, most) => typeof value === 'string' && /[\p{L}\p{N}]/u.test(value) && [...value.trim()].length <= most && PLAIN.test(value);
const nameKey = entry => String(entry?.name ?? '').trim().toLowerCase();

// Why one entry of `list` cannot be written, or ''.
function entryProblem(list, entry) {
    const { keys, name, desc, qty } = START_GIVEN[list];
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) return `must be { ${keys.map(key => `"${key}"`).join(', ')} } (only the name is needed).`;
    const extra = Object.keys(entry).find(key => !keys.includes(key));
    if (extra) return `does not take "${extra}" (${keys.join(', ')}).`;
    if (!words(entry.name, name) || !NAME.test(entry.name) || COUNTED.test(entry.name.trim())) return `needs a name of 1 to ${name} plain characters, without a colon, brackets or a count.`;
    if (entry.desc !== undefined && !words(entry.desc, desc)) return `may have a desc of 1 to ${desc} plain characters, without |, <, >, { or }.`;
    if (entry.rank !== undefined && rankIndexOf(entry.rank) === null) return `has a rank that is none of ${RANK_NAMES.join(', ')}.`;
    if (entry.qty !== undefined && !(Number.isInteger(entry.qty) && entry.qty >= 1 && entry.qty <= qty)) return `may have a qty from 1 to ${qty}.`;
    if (entry.equipped !== undefined && typeof entry.equipped !== 'boolean') return 'may have equipped: true or false.';
    return '';
}

/** What is wrong with `value` as the list `list` (`skills` or `items`): `{ at (the entry's position, or null for the list), message }`, or null. */
export function startGivenProblem(list, value) {
    const { count, word } = START_GIVEN[list];
    if (!Array.isArray(value) || value.length < 1 || value.length > count) return { at: null, message: `must be a list of 1 to ${count} (leave it out for none).` };
    for (const [at, entry] of value.entries()) {
        const message = entryProblem(list, entry) || (value.findIndex(other => nameKey(other) === nameKey(entry)) < at ? `is the same ${word} as an earlier one.` : '');
        if (message) return { at, message };
    }
    return null;
}

/** One written field, `skill` or `item` in any letter case: `{ list, entry }`, `{ list, problem }` (words that follow the field's name), or null when it is neither. */
export function readStartGiven(word, text) {
    const list = Object.keys(START_GIVEN).find(key => START_GIVEN[key].word === word.toLowerCase());
    if (!list) return null;
    const found = ENTRY.exec(text);
    if (!found) return { list, problem: list === 'skills' ? 'is written "Name (Rank): what it does".' : 'is written "Name x2 (equipped): what it is".' };
    const [, name, qty, mark, desc] = found;
    const entry = { name: name.trim() };
    if (qty !== undefined) entry.qty = Number(qty);
    if (mark !== undefined) {
        if (list === 'skills') entry.rank = RANK_NAMES[rankIndexOf(mark)] ?? mark;
        else if (mark.trim().toLowerCase() === 'equipped') entry.equipped = true;
        else return { list, problem: `has "(${mark})"; only (equipped) can stand there.` };
    }
    if (desc) entry.desc = desc.trim();
    const problem = entryProblem(list, entry);
    return problem ? { list, problem } : { list, entry };
}

const written = { skills: entry => (entry.rank === undefined ? '' : ` (${RANK_NAMES[rankIndexOf(entry.rank)]})`), items: entry => `${entry.qty > 1 ? ` x${entry.qty}` : ''}${entry.equipped ? ' (equipped)' : ''}` };

/** The `skills` and `items` of a greeting as they stand in its line (`''` for none), or null when one cannot be written. */
export function writeStartGiven(greeting) {
    let out = '';
    for (const [list, { word }] of Object.entries(START_GIVEN)) {
        if (greeting[list] === undefined) continue;
        if (startGivenProblem(list, greeting[list])) return null;
        for (const entry of greeting[list]) out += ` | ${word}: ${entry.name.trim()}${written[list](entry)}${entry.desc === undefined ? '' : `: ${entry.desc.trim()}`}`;
    }
    return out;
}
