// The notebook's commands. Each comes as the reader's action or as Story Director's own step after a reply (cause 'ui'), and is stored on the newest reply,
// so a swipe of that reply takes it back and a Re-read, a delete and a rebuild read the op, never a model. Each is refused while Let people tell their
// secrets is off. A receipt carries ids alone: a secret's words are in the op and the domain, never in a summary.
//
// director.notebook.made { sid, person, text, clues }: the secret the story made up for someone with none (the notebook call, after the reply `sid`).
// director.notebook.mark { key, person, s }: a made-up secret marked told or set aside ('told' | 'aside'; null takes the mark back). A pack secret is
//   marked through NPC State (npc.open), which keeps them.
// director.notebook.edit { key, person, text }: the reader's own words for a secret of that person, pack or made up ('' goes back to the first words).

import { slotValue } from '../../../core/slot.js';
import { normalizeSecrets } from '../../people/meters/npc-meters-secrets-parts/notes.js';
import { canTell, secretText } from '../ready/read.js';
import { LIMITS, madeId, readNotebook } from './domain.js';
import { isMade } from './read.js';

export const MADE = 'director.notebook.made';
export const MARK = 'director.notebook.mark';
export const EDIT = 'director.notebook.edit';

const SAYS = ['told', 'aside'];
const idOk = value => typeof value === 'string' && value !== '' && value.length <= LIMITS.id;
const flat = value => (typeof value === 'string' ? value.replace(/\s+/g, ' ').trim() : null);
const within = (text, [least, most]) => typeof text === 'string' && text.length >= least && text.length <= most;
const done = data => ({ summary: '', narrate: false, data });

// What a command reads: a domain as stored, or undefined.
const reader = ctx => name => { try { return ctx.read(name) ?? undefined; } catch { return undefined; } };
// The notebook to write, its tables there (the first write of a deferred domain).
function tables(ctx) {
    const draft = ctx.draft('notebook');
    for (const name of ['made', 'edits', 'marks', 'clues', 'seen']) draft[name] ??= {};
    return draft;
}
// Story Director's count of replies written with a switch on, as the last reply left it.
const turnOf = read => slotValue(read('ready')?.now)?.turn ?? 0;
const off = (ctx, type) => (ctx.settings?.()?.on === true ? null : ctx.fail('REFUSED', `${type}: Let people tell their secrets is off.`));

function madeCommand(ctx, payload = {}) {
    const refused = off(ctx, MADE);
    if (refused) return refused;
    // (STALE, not REFUSED: a newer reply came while the model thought, which is no fault of the answer's; the call lets the person rest without counting it)
    if (!idOk(payload.sid) || ctx.reply?.sid !== payload.sid) return ctx.fail('STALE', `${MADE}: the reply it was made after is no longer the newest.`);
    const read = reader(ctx);
    const people = read('people');
    const npc = idOk(payload.person) ? people?.npcs?.[payload.person] : null;
    if (!npc || !canTell({ domains: { people } }, payload.person)) return ctx.fail('REFUSED', `${MADE}: it names nobody who could tell it.`);
    if (npc.castFrom || normalizeSecrets(npc.secrets).length) return ctx.fail('REFUSED', `${MADE}: that person has secrets of their own.`);
    const text = flat(payload.text);
    if (!within(text, LIMITS.text)) return ctx.fail('INVALID', `${MADE}: the secret is ${LIMITS.text[0]} to ${LIMITS.text[1]} characters.`);
    const clues = (Array.isArray(payload.clues) ? payload.clues : []).map(flat).filter(clue => within(clue, LIMITS.clue)).slice(0, LIMITS.clueCount);
    const { made } = readNotebook(read('notebook'));
    if (Object.values(made).some(row => row?.person === payload.person)) return ctx.fail('REFUSED', `${MADE}: that person has a made-up secret already.`);
    if (Object.keys(made).length >= LIMITS.made) return ctx.fail('REFUSED', `${MADE}: the notebook holds ${LIMITS.made} made-up secrets already.`);
    const key = madeId(payload.person, text);
    const draft = tables(ctx);
    // (a mark or an edit left by a secret of the same words, whose reply was deleted, is not this one's)
    for (const name of ['marks', 'edits']) if (Object.hasOwn(draft[name], key)) { ctx.ifThere('notebook', `/${name}/${key}`); delete draft[name][key]; }
    draft.made[key] = { person: payload.person, text, clues, turn: turnOf(read) };
    return done({ made: key });
}

function markCommand(ctx, payload = {}) {
    const refused = off(ctx, MARK);
    if (refused) return refused;
    const s = payload.s ?? null;
    if (s !== null && !SAYS.includes(s)) return ctx.fail('INVALID', `${MARK}: s is told, aside or null.`);
    const read = reader(ctx);
    const { made, marks } = readNotebook(read('notebook'));
    if (!isMade(payload.key) || !Object.hasOwn(made, payload.key) || made[payload.key]?.person !== payload.person) {
        return ctx.fail('REFUSED', `${MARK}: it names no made-up secret of that person (a pack secret is marked in NPC State).`);
    }
    if ((marks[payload.key]?.s ?? null) === s) return ctx.fail('REFUSED', `${MARK}: nothing to change.`);
    const draft = tables(ctx);
    if (s === null) { ctx.ifThere('notebook', `/marks/${payload.key}`); delete draft.marks[payload.key]; }
    else draft.marks[payload.key] = { s, by: 'reader', turn: turnOf(read) };
    return done({ mark: payload.key, s });
}

function editCommand(ctx, payload = {}) {
    const refused = off(ctx, EDIT);
    if (refused) return refused;
    const read = reader(ctx);
    const book = read('notebook');
    const { edits } = readNotebook(book);
    const key = idOk(payload.key) ? payload.key : '';
    // (its first words: the made-up text or the pack's, without the edit)
    const first = key && idOk(payload.person) ? secretText({ domains: { people: read('people'), notebook: { ...book, edits: {} } } }, payload.person, key) : '';
    if (!first) return ctx.fail('REFUSED', `${EDIT}: it names no secret of that person.`);
    const text = flat(payload.text);
    if (text === null) return ctx.fail('INVALID', `${EDIT}: text is a text ('' for the first words).`);
    const back = text === '' || text === first;
    if (!back && !within(text, LIMITS.text)) return ctx.fail('INVALID', `${EDIT}: a secret is ${LIMITS.text[0]} to ${LIMITS.text[1]} characters.`);
    if (back ? !Object.hasOwn(edits, key) : edits[key] === text) return ctx.fail('REFUSED', `${EDIT}: nothing to change.`);
    if (!back && !Object.hasOwn(edits, key) && Object.keys(edits).length >= LIMITS.edits) return ctx.fail('REFUSED', `${EDIT}: the notebook holds ${LIMITS.edits} edits already.`);
    const draft = tables(ctx);
    if (back) { ctx.ifThere('notebook', `/edits/${key}`); delete draft.edits[key]; }
    else draft.edits[key] = text;
    return done({ edit: key });
}

/** The commands as the part declares them. */
export const commands = { [MADE]: madeCommand, [MARK]: markCommand, [EDIT]: editCommand };
