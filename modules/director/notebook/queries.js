// What others may ask the notebook; each answers null while Let people tell their secrets is off. `lines` is NPC State's (its tail's secret lines), `rows`
// the Secrets section's, `told` NPC State's dossiers', `texts` and `due` the notebook call's. These answers carry a secret's text: they are for the one prompt or page that shows it, never stored.

import { isPersona, personaName } from '../../time/tracker/initiative.js';
import { normalizeSecrets } from '../../people/meters/npc-meters-secrets-parts/notes.js';
import { firstUntold } from '../../people/meters/npc-meters-secrets-parts/open-list.js';
import { canTell, openAsk, secretText } from '../ready/read.js';
import { canTalk } from '../can-talk.js';
import { readReady } from '../ready/domain.js';
import { clueTexts, cluesShow } from './clues.js';
import { LIMITS, readNotebook } from './domain.js';
import { entriesOf, isMade, madeOf, secretsOf } from './read.js';

const SEEN_DUE = 7;
const on = tools => tools?.settings?.()?.on === true;
const queryOf = tools => (name, args) => tools.query(name, args);
const ask = (tools, name, args) => { try { const out = tools.query(name, args); return Array.isArray(out) ? out : []; } catch { return []; } };
const gated = npc => normalizeSecrets(npc?.secrets).filter(note => note.gate);
const same = (asked, person, note) => asked?.person === person && asked.note === note;
// The reader's own words for pack secrets, by note id.
const packEdits = state => Object.fromEntries(Object.entries(readNotebook(state?.domains?.notebook).edits).filter(([key, text]) => !isMade(key) && typeof text === 'string' && text));

/**
 * director.notebook.lines({ at?, preview? }) → null | { asked, notTold: [{ person, note, label, text }], known: [{ person, text }], edited: { [note]: text } }.
 * `asked`: what the reply is asked for and has neither told nor held, as director.ready.now says it ({ person, note } | { event } | null; `at` and
 * `preview` as there). `notTold`: each person here with a secret not yet told, the one asked aside (for its person, their next pack one): `label` the id the
 * tail prints (a pack secret's own, `nb_…` for a made-up one). A made-up secret is listed only while the reply is asked for something, so its line always
 * stands under "Keep them back", never under a sentence that asks for a `~ reveal`. `known`: every made-up secret told, for everyone. `edited`: the reader's
 * own words for pack secrets, by note id, which the tail reads for an opened note with a gate (as secretText does: the edit first).
 */
function lines(state, args = {}, tools = null) {
    if (!on(tools)) return null;
    const row = args?.preview === true ? null : openAsk(state, { at: args?.at, sid: tools?.reply?.sid });
    const asked = row ? (row.event ? { event: row.event } : { person: row.person, note: row.note }) : null;
    const npcs = state?.domains?.people?.npcs ?? {};
    const entry = entriesOf(state?.domains?.people);
    const notTold = [];
    // (everyone, who can talk yet or not: the narrator keeps every untold secret back; only the ask waits for them to talk)
    for (const item of secretsOf(state, queryOf(tools), { clues: cluesShow(tools, state), everyone: true }).filter(each => each.present)) {
        if (item.kind === 'made') {
            if (asked && !same(asked, item.person, item.note)) notTold.push({ person: item.person, note: item.note, label: item.note, text: secretText(state, item.person, item.note) });
            continue;
        }
        const notes = gated(npcs[item.person]);
        const next = same(asked, item.person, item.note) ? firstUntold(notes, entry(item.person), item.note) : notes.find(note => note.id === item.note);
        const text = next ? secretText(state, item.person, next.id) : '';
        if (text) notTold.push({ person: item.person, note: next.id, label: next.packId ?? next.id, text });
    }
    const known = madeOf(state).filter(item => item.mark === 'told').map(item => ({ person: item.person, text: secretText(state, item.person, item.key) }));
    return { asked, notTold, known, edited: packEdits(state) };
}

/**
 * director.notebook.told() → null | { made: [{ person, key, text }], edited: { [note]: text } }: NPC State's dossiers' (npc.cast), read straight from the
 * notebook's state, no row built. `made`: each made-up secret told, in the order made, its text the reader's words when they gave some; `edited`: as lines'.
 */
function told(state, args = {}, tools = null) {
    if (!on(tools)) return null;
    const made = madeOf(state).filter(item => item.mark === 'told').map(item => ({ person: item.person, key: item.key, text: secretText(state, item.person, item.key) }));
    return { made, edited: packEdits(state) };
}

/**
 * director.notebook.texts() → null | [{ person, text }]: every made-up secret, told or not, in the order made, its text the reader's words when they gave some
 * (the made-up secret call's line of the other secrets).
 */
function texts(state, args = {}, tools = null) {
    if (!on(tools)) return null;
    return madeOf(state).map(item => ({ person: item.person, text: secretText(state, item.person, item.key) }));
}

// A pack secret's chip: told and set aside by NPC State's entry, else live for the person's next one while it is live.
const packState = (note, record, live) => (record.unlocked?.includes?.(note) ? 'told' : record.held?.includes?.(note) ? 'aside' : live ? 'live' : 'waiting');

/**
 * director.notebook.rows() → null | [{ key, person, name, target, kind: 'pack' | 'made', state: 'live' | 'waiting' | 'told' | 'aside', text, clues: [{ text, shown }], met }]:
 * every secret of the people stored (each pack secret with a gate, each made-up one), the live people first. `target`: the name npc.open takes for them (their
 * dossier id); `text` the reader's own words when they gave some; `clues` a made-up secret's, or a pack secret's sign (read live), each `shown` once told.
 * `met`: the story has met them (seen in a reply at least once, or here now); a made-up secret's person always has. The Secrets section lists the met alone.
 */
function rows(state, args = {}, tools = null) {
    if (!on(tools)) return null;
    const npcs = state?.domains?.people?.npcs ?? {};
    const entry = entriesOf(state?.domains?.people);
    const { clues } = readNotebook(state?.domains?.notebook);
    const { signs } = readReady(state?.domains?.ready);
    let rowsOfCast = null;
    const cast = () => (rowsOfCast ??= ask(tools, 'packs.content', { kind: 'cast' }));
    // (a clue is shown once marked; a pack secret's sign shown before clues is its first)
    const clueRows = (person, key) => clueTexts(state, person, key, cast).map((text, i) => ({ text, shown: Object.hasOwn(clues, `${key}#${i + 1}`) || (i === 0 && Object.hasOwn(signs, key)) }));
    const best = secretsOf(state, queryOf(tools), { clues: cluesShow(tools, state), live: tools?.settings?.()?.live });
    const live = new Set(best.filter(item => item.live).map(item => `${item.person}|${item.note}`));
    const rank = person => { const at = best.findIndex(item => item.person === person); return at < 0 ? best.length : at; };
    const out = [];
    for (const { person, name, seen, present } of ask(tools, 'npc.secrets.open', { met: true })) {
        const met = seen > 0 || present === true;
        for (const note of gated(npcs[person])) {
            out.push({ key: note.id, person, name, target: person, kind: 'pack', state: packState(note.id, entry(person), live.has(`${person}|${note.id}`)), text: secretText(state, person, note.id), clues: clueRows(person, note.id), met });
        }
    }
    for (const item of madeOf(state)) {
        out.push({
            key: item.key, person: item.person, name: best.find(each => each.person === item.person)?.name || String(npcs[item.person].name ?? ''), target: item.person, kind: 'made',
            state: item.mark ?? (live.has(`${item.person}|${item.key}`) ? 'live' : 'waiting'), text: secretText(state, item.person, item.key),
            clues: clueRows(item.person, item.key), met: true,
        });
    }
    return out.map((item, order) => ({ item, order })).sort((a, b) => rank(a.item.person) - rank(b.item.person) || a.order - b.order).map(({ item }) => item);
}

/**
 * director.notebook.due() → null | [{ person, name }]: the people the story may make a secret up for, best first: living, not archived, not {{user}}, not
 * from a pack, able to talk (../can-talk.js: no infant, no animal; once grown they are), with no secret of their own and none made up yet, here and in seven
 * replies or more, or travelling with you. [] once twelve are made.
 */
function due(state, args = {}, tools = null) {
    if (!on(tools)) return null;
    const { made } = readNotebook(state?.domains?.notebook);
    if (Object.keys(made).length >= LIMITS.made) return [];
    const npcs = state?.domains?.people?.npcs ?? {};
    const taken = new Set(Object.values(made).map(row => row?.person));
    const me = personaName();
    const seen = id => (Number.isSafeInteger(npcs[id]?.seenCount) ? npcs[id].seenCount : 0);
    return ask(tools, 'people.list', {})
        .filter(row => npcs[row?.id] && !taken.has(row.id) && row.lifeState !== 'deceased' && canTell(state, row.id) && canTalk(npcs[row.id]) && !npcs[row.id].castFrom
            && !normalizeSecrets(npcs[row.id].secrets).length && !isPersona({ name: row.name, names: [row.name, ...(row.aliases ?? [])] }, me)
            && ((row.present && seen(row.id) >= SEEN_DUE) || row.withYou === true))
        .sort((a, b) => Number(b.present) - Number(a.present) || Number(b.withYou) - Number(a.withYou) || seen(b.id) - seen(a.id) || (a.id < b.id ? -1 : 1))
        .map(row => ({ person: row.id, name: row.name }));
}

export const queries = { 'director.notebook.lines': lines, 'director.notebook.rows': rows, 'director.notebook.told': told, 'director.notebook.texts': texts, 'director.notebook.due': due };
