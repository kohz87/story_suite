// The `notebook` domain (Story Director's secrets notebook, while Let people tell their secrets is on): the secrets the story made up for people who have
// none, the reader's own words for any secret, and the marks of made-up secrets told or set aside. Pack secrets are read, never copied: their text stays in
// the dossier, and told and set aside stay NPC State's (`unlocked`, `held`).
//
// notebook = { made: { [nb_id]: { person, text, clues: [text], turn } }, edits: { [key]: text }, marks: { [nb_id]: { s: 'told' | 'aside', by, turn } },
//   clues: { ['<key>#n']: turn }, seen: { ['<key>#n']: turn }, skip?: turn }
// `nb_id` is `nb_` and eight hex of sha256(person|text), so the same answer stored again is the same row. `person` a dossier id; `turn` Story Director's
// count of replies written with a switch on (ready.now); `key` a secret's id (a pack note's or an `nb_` one); `by` 'story' (a `~ told` line) or 'reader'.
// `skip` the count at the latest reply that came after a skip of a month or more of story time (../catch-up.js writes it): a made-up secret's clue wait
// that began before it is over (clues.js).
// A mark, an edit or a row of `ready` may outlive its made-up secret (the reply that made it deleted): every reader passes over one with no `made` row.
// Deferred: a chat that never had the switch on stores nothing.

import { sha256 } from '../../world/hash.js';

export const LIMITS = Object.freeze({ made: 12, edits: 60, clues: 48, seen: 48, text: [20, 300], clue: [12, 120], clueCount: 2, id: 120 });
const SAYS = Object.freeze(['told', 'aside']);
const BY = Object.freeze(['story', 'reader']);
const FIELDS = Object.freeze(['made', 'edits', 'marks', 'clues', 'seen']);

const isRecord = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const isInt = value => Number.isSafeInteger(value);
const table = value => (isRecord(value) ? value : {});
const idOk = value => typeof value === 'string' && value !== '' && value.length <= LIMITS.id;
const within = (text, [least, most]) => typeof text === 'string' && text === text.trim() && text.length >= least && text.length <= most;
const MADE_ID = /^nb_[0-9a-f]{8}$/;

/** The id of a made-up secret: `nb_` and eight hex of sha256(person|text). */
export const madeId = (person, text) => `nb_${sha256(`${person}|${text}`).slice(0, 8)}`;

/** A stored slice, each table ({} for none): `made`, `edits`, `marks`, `clues`, `seen`. */
export function readNotebook(slice) {
    return Object.fromEntries(FIELDS.map(name => [name, table(slice?.[name])]));
}

const madeOk = (id, row) => MADE_ID.test(id) && isRecord(row) && idOk(row.person) && within(row.text, LIMITS.text) && isInt(row.turn)
    && Array.isArray(row.clues) && row.clues.length <= LIMITS.clueCount && row.clues.every(clue => within(clue, LIMITS.clue)) && Object.keys(row).length === 4;
const markOk = (id, mark) => MADE_ID.test(id) && isRecord(mark) && SAYS.includes(mark.s) && BY.includes(mark.by) && isInt(mark.turn) && Object.keys(mark).length === 3;

// [] or sentences.
function validate(slice) {
    if (!isRecord(slice)) return ['notebook is not { made, edits, marks, clues, seen }.'];
    const errors = Object.keys(slice).filter(key => !FIELDS.includes(key) && key !== 'skip').map(key => `notebook has an unknown field "${key}".`);
    for (const name of FIELDS) if (slice[name] !== undefined && !isRecord(slice[name])) errors.push(`notebook.${name} is not a table.`);
    if (slice.skip !== undefined && !isInt(slice.skip)) errors.push('notebook.skip is not a turn.');
    const { made, edits, marks, clues, seen } = readNotebook(slice);
    if (Object.keys(made).length > LIMITS.made) errors.push(`notebook.made holds more than ${LIMITS.made} secrets.`);
    for (const [id, row] of Object.entries(made)) if (!madeOk(id, row)) errors.push(`notebook.made.${id} is not { person, text, clues, turn }.`);
    // (a deleted reply can bring an older edit back over the room, until the reader's next edit is refused)
    for (const [key, text] of Object.entries(edits)) if (!idOk(key) || !within(text, [1, LIMITS.text[1]])) errors.push(`notebook.edits.${key} is not a text.`);
    for (const [id, mark] of Object.entries(marks)) if (!markOk(id, mark)) errors.push(`notebook.marks.${id} is not { s, by, turn }.`);
    for (const [name, list] of [['clues', clues], ['seen', seen]]) {
        for (const [key, turn] of Object.entries(list)) if (!/^[^#]{1,120}#[12]$/.test(key) || !isInt(turn)) errors.push(`notebook.${name}.${key} is not a turn.`);
    }
    return errors.slice(0, 10);
}

/** The domain as the part declares it. */
export const notebookDomain = Object.freeze({ initial: () => ({ made: {}, edits: {}, marks: {}, clues: {}, seen: {} }), deferred: true, snapshot: 'when-present', validate });
