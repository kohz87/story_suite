// What may stand in the pulse's place: a word of the people you know, when one is due (never on a skipped reply, and never two within four replies, except that
// news of someone waits only two after a sign or a quiet moment: the moment someone is back is short). The choice is made from the state alone, never from the
// roll's draws, so a swipe shows the same one. Also whether the Director asks this reply for something.
//
// The kinds take turns: after one, the next in SOURCES is looked for first, round to the one told (news of someone first; signs next; then the beats of
// background lives). A quiet moment (lives/breather.js) is looked for before all of them, right after a run of tension, and keeps the four replies' wait.

import { slotValue } from '../../../../core/slot.js';
import { beatView } from '../../../director/lives/beat-read.js';
import { breatherLine, tenseBefore } from '../../../director/lives/breather.js';
import { comesBack } from '../../../director/lives/consequence.js';
import { fromBefore } from '../../../director/lives/from-before.js';
import { changeOfHeart } from '../../../director/lives/heart.js';
import { personNews } from '../../../director/lives/word.js';
import { smallSign } from '../../../director/ready/signs.js';
import { BRIEF_CHARS } from './lines.js';

/** The kinds a word is kept under in the pulse's results, with the words the pulse's history and the receipts show for them. */
export const WORD_KINDS = Object.freeze({
    PERSON_NEWS: 'News of someone you know', SMALL_SIGN: 'A small sign',
    CONSEQUENCE: 'Something you did comes back', RETURN: 'Someone from before', HEART: 'A change of heart', BREATHER: 'A quiet moment',
});
const APART = 4;
const AFTER_SIGN = 2;
const SHORT = new Set(['SMALL_SIGN', 'BREATHER']);   // (after these, news of someone may come two replies on)
const TURNS = Object.freeze(['PERSON_NEWS', 'SMALL_SIGN', 'CONSEQUENCE', 'RETURN', 'HEART']);

// Who may have a word, in TURNS' order: `(tools) => { kind, line, mark() } | null`. `mark` writes that it was told. `tools.beats()`: beatView(), read once.
const SOURCES = Object.freeze([
    tools => personNews({ ...tools, kind: 'PERSON_NEWS', max: BRIEF_CHARS }), tools => smallSign({ ...tools, kind: 'SMALL_SIGN' }),
    tools => comesBack(tools.beats(), 'CONSEQUENCE', BRIEF_CHARS), tools => fromBefore(tools.beats(), 'RETURN'), tools => changeOfHeart(tools.beats(), 'HEART', BRIEF_CHARS),
]);
// The quiet moment: no mark (the pulse's results keep it).
const quietMoment = (tools, before) => (tools.payload?.lives === 1 && tenseBefore(before, isWord, tools.read?.('ready')) ? { kind: 'BREATHER', line: breatherLine(), mark: () => {} } : null);

export const isWord = entry => Object.hasOwn(WORD_KINDS, entry?.kind);

/** Whether the Director asks the reply `{ at, sid }` for a secret or for news: the slot this very reply's ask wrote (`sid` null in the preview before it). */
export function askedFor(ready, { at, sid }) {
    const now = slotValue(ready?.now);
    return now !== null && now.at === at && (now.sid ?? null) === sid && typeof now.row === 'string';
}

// The tools with the questions they ask answered once for the reply (people.list is asked by more than one source), and the beats' reading.
function shared(tools) {
    const answers = new Map();
    const query = tools.query ? (name, args) => { const key = `${name}|${JSON.stringify(args ?? {})}`; if (!answers.has(key)) answers.set(key, tools.query(name, args)); return answers.get(key); } : tools.query;
    const read = name => { try { return tools.ctx?.read?.(name) ?? undefined; } catch { return undefined; } };
    let view;
    const out = { ...tools, query, read, beats: () => (view === undefined ? (view = beatView(out)) : view) };
    return out;
}

/** The word for this reply, marked as told: `{ kind, text: '', told: the line's text }`, or null. `before`: the pulse's earlier results; `tools`: what the sources read. */
export function wordEntry(before, tools, sources = SOURCES) {
    const near = before.slice(-APART).findLast(isWord);
    const soon = before.slice(-AFTER_SIGN).some(isWord);
    const ask = shared(tools);
    const told = word => { word.mark(); return { kind: word.kind, text: '', told: word.line }; };   // (its words are told in the receipt alone)
    const quiet = !near && quietMoment(ask, before);
    if (quiet) return told(quiet);
    if (near && (!SHORT.has(near.kind) || soon)) return null;
    // (after one kind, the next is looked for first, so none crowds the others out)
    const last = TURNS.indexOf(before.findLast(isWord)?.kind);
    const order = last >= 0 && last < sources.length ? [...sources.slice(last + 1), ...sources.slice(0, last + 1)] : sources;
    // (two replies after a sign or a quiet moment, only news of someone may come)
    for (const source of near ? sources.slice(0, 1) : order) {
        const word = source(ask);
        if (word) return told(word);
    }
    return null;
}
