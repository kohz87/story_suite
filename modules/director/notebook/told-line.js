// `~ told nb_… | quote: "…"`: the narrator told the made-up secret the reply was asked for. Read only in a reply that was asked for that very secret, and
// kept only when the quote stands in the reply's own text (eight letters or more, or two spoken pieces across a dialogue tag: quote.js; never the reader's message). The mark is the line's own change, so a swipe,
// an edit or a Re-read decides it again; ready/settle.js reads the receipt for the row. It reads no switch: a Re-read with the switch off keeps the telling.

import { readReady } from '../ready/domain.js';
import { readNotebook } from './domain.js';
import { quoteStands } from './quote.js';
import { isMade } from './read.js';

/** The line's applier. The grammar line is in the request itself, so the kind has none of its own in the prompt. */
export function toldLine(ctx, line) {
    const read = name => { try { return ctx.read(name) ?? null; } catch { return null; } };
    const { now, rows } = readReady(read('ready'));
    const row = now && now.sid && now.sid === ctx.reply?.sid ? rows.find(item => item.id === now.row) : null;
    if (!isMade(row?.note)) return ctx.fail('REFUSED', '~ told: no made-up secret was asked for in this reply.');
    if (String(line?.name ?? '').trim().toLowerCase() !== row.note) return ctx.fail('REFUSED', '~ told: that is not the secret that was asked for.');
    const { made, marks } = readNotebook(read('notebook'));
    if (made[row.note]?.person !== row.person) return ctx.fail('REFUSED', '~ told: that secret is not in the notebook.');
    const quote = Object.entries(line?.labels ?? {}).find(([label]) => label.trim().toLowerCase() === 'quote')?.[1];
    if (!quoteStands(quote, ctx.chat?.reply ?? '', 'told', { long: ctx.carrier?.rules?.includes('longTag') === true })) return ctx.fail('REFUSED', '~ told: no quote found in this reply; the secret stays untold.');
    if (marks[row.note]?.s !== 'told') {
        const draft = ctx.draft('notebook');
        for (const name of ['made', 'edits', 'marks', 'clues', 'seen']) draft[name] ??= {};
        draft.marks[row.note] = { s: 'told', by: 'story', turn: now.turn };
    }
    return { summary: '', narrate: false, data: { told: row.note, row: row.id } };
}
