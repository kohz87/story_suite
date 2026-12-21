// What became of the secret or the news a reply was asked for: the only writer of a row's `out`. Worked out afresh from the reply's own receipts each time its lines
// are read (live, a Continue, a Re-read), so a miss becomes told when the telling comes later in the same reply.
//
// told: a line of the story opened that secret (a made-up one: its `~ told` line), or told that news (also when a `~ held` line stands beside it); held:<reason>: the `~ held` line; missed: neither, and only when
// the reply has a receipt of a story line (a reply cut off before its change lines is no miss). Any other pack secret the story opened gets a row of its own.

import { normalizeSecrets } from '../../people/meters/npc-meters-secrets-parts/notes.js';
import { ASK, addRow, dayOf } from './ask-command.js';
import { LIMITS, readReady } from './domain.js';
import { isMade } from '../notebook/read.js';

export const SETTLE = 'director.ready.settle';
const listOf = value => (Array.isArray(value) ? value : []);

// The pack secrets the story's lines opened in this reply: [{ person, note }].
function opened(receipts, people) {
    const out = [];
    for (const { data } of receipts) {
        if (typeof data?.key !== 'string') continue;
        const gated = new Set(listOf(data.unlocked).length ? normalizeSecrets(people?.npcs?.[data.key]?.secrets).filter(note => note.gate).map(note => note.id) : []);
        for (const note of listOf(data.unlocked)) if (gated.has(note) && !out.some(item => item.note === note && item.person === data.key)) out.push({ person: data.key, note });
    }
    return out;
}

/** What the reply's receipts make of `slice`: `{ out, told }`, or null when nothing changes or the reply was not written with the switch on. */
export function settled(receipts, slice, people) {
    const asked = receipts.find(receipt => receipt?.type === ASK);
    const { now, rows } = readReady(slice);
    if (!asked || !now || now.turn !== asked.data?.turn) return null;
    const story = receipts.filter(receipt => receipt?.cause === 'story');
    const tellings = opened(story, people);
    const row = rows.find(item => item.id === now.row) ?? null;
    const same = item => row !== null && item.person === row.person && item.note === row.note;
    const said = key => story.some(receipt => receipt.data?.row === row.id && receipt.data?.[key] === (key === 'news' ? row.event : row.note));
    const done = row?.event ? said('news') : isMade(row?.note) ? said('told') : tellings.some(same);
    const held = story.findLast(receipt => row !== null && receipt.data?.row === row.id && typeof receipt.data?.held === 'string')?.data.held;
    const out = row === null ? null : done ? 'told' : held ? `held:${held}` : story.length ? 'missed' : null;
    const told = tellings.filter(item => !same(item) && !rows.some(old => old.turn === now.turn && old.person === item.person && old.note === item.note));
    return out === (row?.out ?? null) && !told.length ? null : { out, told };
}

/** After a reply: sends the step only when something changes. It runs for every reply that was asked, whatever the switch says now. */
export function settleHook(view, info) {
    const slice = view?.state?.domains?.ready;
    if (!slice?.now) return undefined;   // (never on: the reply's receipts, a walk over the chat's, are not even asked for)
    const payload = settled(listOf(info?.receipts), slice, view?.state?.domains?.people);
    return payload ? { commands: [{ type: SETTLE, payload }] } : undefined;
}

/** The step. The domain's validator refuses an `out` that is not one of the known ones. */
export function settleCommand(ctx, payload = {}) {
    if (ctx.cause !== 'system') return ctx.fail('REFUSED', 'What became of a secret is settled only by code after a reply.');
    const draft = ctx.draft('ready');
    const { now } = readReady(draft);
    if (!now || now.sid !== ctx.reply?.sid) return ctx.fail('REFUSED', `${SETTLE}: this reply was not asked.`);
    if (now.row && draft.rows?.[now.row]) draft.rows[now.row].out = payload.out ?? null;
    for (const item of listOf(payload.told).slice(0, LIMITS.rows)) addRow(ctx, draft, { person: item.person, note: item.note, day: dayOf(now.clock), turn: now.turn, out: 'told', own: true });
    return { summary: '', narrate: false, data: {} };
}
