// Story Director v2, journal: who was there for each earlier-day line, read from the day digests (pure, derived on read, never stored).
//
// `journal.witnesses` → `{ on, days: [{ date, lines: [{ text, who }] }] }`; with `{ name }`, `{ on, name, lines: [{ date, text }] }`: the lines that person was
// present for, newest day first (for the dossier's Past). Off with the switch (default off): `{ on: false, days: [], lines: [] }`. The names are the ones
// knownDay leaves ({{user}} must not know a hidden person), so a hidden person is never a witness.

import { journalView } from './view.js';
import { isRecord, list } from './shared-helpers.js';

/** The feature switch (default off): with it off the Journal and the dossiers are as they were. */
export const WITNESSES = 'story-director.witnesses';

const MAX_LINES = 8;
// The reader's own Bag reorganising is an event of their day, never something another person shared.
const BAG_ADMIN = /^(?:You reorganise the Bag|Nothing in the Bag changes)\b/;
// Nor is a map line ("A trail joins Thousand Sails and Cinder-Balk Woods (2 h). Cinder-Balk Woods is on the map."; owner, 3 Dec).
// (a route's kind is a lower-case word, "trail", where a person's name is not)
const MAP_LINE = /(?:^(?:A|The) \p{Ll}[\p{Ll}' -]{0,29} joins .+ and .+?\.|is on the map\.)$/u;
const LINE_CHARS = 140;
const keyOf = value => String(value ?? '').trim().toLocaleLowerCase();
const cut = text => (text.length > LINE_CHARS ? `${text.slice(0, LINE_CHARS - 1).trimEnd()}…` : text);

/** Whether the switch is on (`tools.feature`); a host without features has it off. */
export function witnessesOn(tools) {
    try { return typeof tools?.feature === 'function' && tools.feature(WITNESSES) === true; } catch { return false; }
}

export function witnessView(state, args, tools) {
    const off = { on: false, days: [], lines: [] };
    if (!witnessesOn(tools)) return off;
    const journal = journalView(state, {}, tools);
    // The day's events only (the Journal's Events rows, as the narrator reads them): the Bag, presence, a look fixed or a person stored are not
    // something a person was there for. A day without event rows (an older entry) falls back to its happened lines.
    const rowsOf = day => (Array.isArray(day.eventLines)
        ? day.eventLines.map((text, index) => ({ text: String(text), who: list(day.eventWho?.[index]).map(String) }))
        : list(day.happened).map((text, index) => ({ text: String(text), who: list(day.happenedWho?.[index]).map(String) })));
    const days = (Array.isArray(journal.days) ? journal.days : []).filter(isRecord).map(day => ({
        date: String(day.date ?? ''),
        lines: rowsOf(day).filter(line => !BAG_ADMIN.test(line.text) && !MAP_LINE.test(line.text.trim())),
    })).filter(day => day.date && day.lines.length);
    const name = keyOf(args?.name);
    if (!name) return { on: true, days, lines: [] };
    const lines = days.flatMap(day => day.lines.filter(line => line.who.some(who => keyOf(who) === name)).map(line => ({ date: day.date, text: cut(line.text) })));
    return { on: true, name, days: [], lines: lines.slice(0, MAX_LINES) };
}
