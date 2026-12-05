// `assist.precheck` with a list of tries (rule mark rollChain): each line is one `capture.check` in the order the message tells them, in
// the one transaction and under the one claim. A line whose `who:` names nobody known is not rolled and the others still are; the rolls
// that are made are numbered from 1, on their rows, under [Happened] (`data.numbered`) and for `- check <number> — not reached`.
// Public face: precheckChain.

import { findRoller } from '../../checks/capture.js';
import { clip } from '../common.js';
import { CHECK_KIND } from './names.js';
import { checkLine } from './check-line.js';

const MOST = 5;

/** → the receipt of the whole list: `data.rolls` ([{ n, check, skill, dc, band, summary, aside? }]), `data.numbered` (their summaries), `data.skipped`. */
export function precheckChain(ctx, key, given, rules) {
    if (!Array.isArray(given) || !given.length || given.length > MOST) ctx.fail('INVALID', `A pre-roll holds 1 to ${MOST} check lines.`);
    const lines = given.map(checkLine);
    if (lines.some(line => !line)) ctx.fail('INVALID', 'A pre-rolled check needs check lines with a skill.');
    const rolls = [];
    const skipped = [];
    for (const [index, line] of lines.entries()) {
        const who = line.labels.who;
        // (asked before the call: a refused call would take the whole transaction with it)
        if (who && !findRoller(ctx, who)) { skipped.push(`${line.name} (${clip(who, 40)})`); continue; }
        const n = rolls.length + 1;
        const made = ctx.call(`capture.${CHECK_KIND}`, { ...line, index, word: CHECK_KIND, ...rules, rollChain: true, chain: n }) ?? {};
        const result = made.data?.v2?.result ?? {};
        rolls.push({
            n,
            check: typeof result.check === 'string' ? result.check : null,
            skill: line.name,
            dc: line.labels.dc ?? null,
            band: typeof result.band === 'string' ? result.band : null,
            summary: String(made.summary ?? '').trim() || `A ${line.name} check is made.`,
            ...(typeof made.data?.aside === 'string' ? { aside: made.data.aside } : {}),
        });
    }
    const unknown = skipped.length ? `Not rolled, nobody by that name is known: ${skipped.join(', ')}.` : '';
    if (!rolls.length) ctx.fail('NOT_FOUND', unknown);
    return {
        summary: rolls.map(roll => roll.summary).join('\n'),
        narrate: true,
        replan: true,
        ...(unknown ? { problem: unknown } : {}),
        data: { key, rolls, numbered: rolls.map(roll => roll.summary), ...(skipped.length ? { skipped } : {}) },
    };
}
