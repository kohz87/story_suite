// `quest.replyLines`: the quests and leads one reply's own lines opened, moved or closed, as its change lines, and the ones it refused. Only quests and hooks: what the story keeps from the reader (clocks, beats, agendas, secrets) is never named.

import { problemList } from '../domain-parts/problems.js';
import { refusedLine } from './reply-refused.js';

const TYPES = new Set(['capture.quest', 'capture.hook']);
const SHOWN = new Set(['quest', 'hook']);
const WORD = Object.freeze({ quest: 'Quest', hook: 'Lead' });
const ENDS = Object.freeze({ done: 'done', failed: 'failed', declined: 'declined', superseded: 'replaced' });
const opOf = receipt => /^Director: ([+~!-]) /u.exec(String(receipt.summary ?? ''))?.[1] ?? '~';

// One thread's line from the state asked on, `isNew` when a line of this reply added it.
function threadLine(thread, isNew) {
    const word = WORD[thread.kind];
    if (thread.status !== 'active') {
        const how = ENDS[thread.ended?.outcome] ?? 'closed';
        return { glyph: 'quest-done', line: `${word} ${how}: ${thread.key}`, detail: null };
    }
    const opened = thread.offer === true && thread.kind === 'quest' ? 'Quest offered' : `New ${word.toLowerCase()}`;
    return { glyph: 'quest', line: `${isNew ? opened : `${word} updated`}: ${thread.key}`, detail: String(thread.fields?.step ?? '').trim().slice(0, 240) || null };
}

/** `quest.replyLines({ index })` → [{ glyph: 'quest' | 'quest-done' | 'warn', line, detail, applied, receipts }], one a thread, in the order the reply named them. */
export function replyQuestLines(state, args, tools) {
    let entries = [];
    try { entries = tools?.receipts?.() ?? []; } catch { entries = []; }
    const director = state?.domains?.director;
    const problems = problemList(director);
    const threads = new Map();
    const refused = [];
    for (const { index, receipt } of entries) {
        if (index !== args?.index || !TYPES.has(receipt?.type) || receipt.cause === 'ui') continue;
        const miss = refusedLine(receipt, problems);
        if (miss) { refused.push(miss); continue; }
        const id = receipt.data?.thread;
        if (!SHOWN.has(director?.threads?.[id]?.kind)) continue;
        const kept = threads.get(id) ?? { isNew: false, receipts: [] };
        kept.isNew ||= opOf(receipt) === '+';
        kept.receipts.push(receipt.id);
        threads.set(id, kept);
    }
    return [...[...threads].map(([id, { isNew, receipts }]) => ({ ...threadLine(director.threads[id], isNew), applied: true, receipts })), ...refused];
}
