// `~ news ev_… | quote: "…"`: the narrator told the world event the reply was asked for. Read only in a reply that was asked for one, and kept only when the
// quote stands in the reply's own text (never the reader's message) and holds a word of the event (on a second asking any quote that stands). The mark is the line's own change, so a swipe, an edit
// or a Re-read decides it again; settle.js reads the receipt for the row.

import { readReady } from './domain.js';
import { newsWords } from './news-read.js';
import { quoteProves } from './news-words.js';
import { passedOver } from './told.js';

/** The line's applier. The grammar line is in the request itself, so the kind has none of its own in the prompt. */
export function newsLine(ctx, line) {
    const read = name => { try { return ctx.read(name) ?? null; } catch { return null; } };
    const { now, rows } = readReady(read('ready'));
    const row = now && now.sid && now.sid === ctx.reply?.sid ? rows.find(item => item.id === now.row) : null;
    if (!row?.event) return ctx.fail('REFUSED', '~ news: no news was asked for in this reply.');
    if (String(line?.name ?? '').trim().toLowerCase() !== row.event.toLowerCase()) return ctx.fail('REFUSED', '~ news: that is not the news that was asked for.');
    const quote = Object.entries(line?.labels ?? {}).find(([label]) => label.trim().toLowerCase() === 'quote')?.[1];
    const state = { domains: { chronicle: read('chronicle'), scene: read('scene') } };
    const again = rows.some(other => other.event === row.event && other.turn < row.turn && passedOver(other));
    if (!quoteProves(quote, ctx.chat?.reply ?? '', again ? null : newsWords((name, args) => ctx.query(name, args), state, row.event))) return ctx.fail('REFUSED', '~ news: no quote found in this reply that says what happened.');
    const draft = ctx.draft('ready');
    draft.news ??= {};
    draft.news[row.event] = { s: 'told', turn: now.turn };
    return { summary: '', narrate: false, data: { news: row.event, row: row.id } };
}
