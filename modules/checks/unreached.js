// `- check <number> — not reached` (rule mark rollChain): the story stopped before a try the pre-roll had rolled and numbered, so that
// roll's row is marked `reached: false` and what it did beyond the row (practice, Strain, a wound) is taken back in the same
// transaction. The syntax is told only on the pre-roll's own tail line (assist/classifier-parts/create.js). Written bare, outside the
// block, only a numbered line is taken (the kind's head "- check #"), so a story's "- check the straps" stays story.
// Public face: the line reader and the `checks.unreached` command.

import { draftChecks } from './draft.js';
import { rowsFor } from './results.js';

const LINE = /^#?\s*(\d{1,2})(?![\p{L}\p{N}])\s*[.:,]?\s*(.*)$/su;
const NOT_REACHED = /^[—–-]?\s*not\s+reached\b/iu;

/**
 * Reads a check line as a "not reached" one: null for any other line (it is read as before), else the command's payload. Refused
 * (ctx.fail) in a reply without rollChain, or when the line says something else than "not reached".
 */
export function unreachedLine(ctx, line) {
    if (line?.op !== '-') return null;
    const found = LINE.exec(String(line.name ?? '').trim());
    if (!found) return null;
    const words = [found[2], String(line.text ?? '')].join(' ').trim();
    const said = NOT_REACHED.test(words);
    const marked = ctx.carrier?.rules?.includes('rollChain') === true;
    // (in a reply without the mark, any other `- check 2 …` line is read as it was before this one existed)
    if (!marked && !said) return null;
    if (!marked) ctx.fail('REFUSED', 'This reply has no numbered rolls.');
    if (!said) ctx.fail('INVALID', 'Write "- check <number> — not reached".');
    return { number: Number(found[1]) };
}

/** `checks.unreached({ number })`: marks roll `number` of the pre-roll on this reply as not reached and takes back what it did. */
export function checksUnreached(ctx, payload) {
    if (ctx.cause === 'ui' || (ctx.caller && ctx.caller !== 'checks' && ctx.caller !== 'story-block')) ctx.fail('REFUSED', 'A roll is left unreached by the story\'s capture.');
    const number = payload?.number;
    const evidence = ctx.source?.evidence;
    const found = evidence ? Object.values(ctx.read('checks')?.log ?? {}).find(row => row?.evidence === evidence && row.chain === number) : null;
    if (!found) ctx.fail('NOT_FOUND', `There is no roll ${number} for this reply's message.`);
    if (found.reached === false) ctx.fail('REFUSED', `Roll ${number} is already marked as not reached.`);
    const log = draftChecks(ctx).log;
    const { undo, practice, ...row } = log[found.id];
    log[found.id] = { ...row, reached: false };
    if (undo) {
        const { person, ...back } = undo;
        if (person) ctx.call('people.unroll', { id: person, check: found.id, ...back });
        // (rule mark rollTeaches: a skill a roll of this reply added goes too, once no reached roll has practised it)
        else ctx.call('skills.unroll', { check: found.id, ...back, ...(back.skill && rowsFor(log, evidence).some(item => item.learned === back.skill) ? { learned: true } : {}) });
    }
    // (no summary: a roll taken back is bookkeeping, never one of the day's facts)
    return { summary: '', narrate: false, data: { number, check: found.id } };
}
