// The `? check` change line: the one line kind a story writes to ask for a check. Its shape is fixed (prompt-text.js): the skill or stat, what
// is tried, the difficulty (dc), and optionally who (an actor) and vs (a person NPC State knows). The line is one `checks.roll` in the same
// transaction; the model's own result is never read, a line that cannot be rolled fails whole, and the same line on the same reply cannot roll twice.
// The check kind is always taught (with or without skills, RPG or not). Public face: the kind and its apply.

import { CHECK_GRAMMAR } from './prompt-text.js';
import { policyOf } from './state.js';
import { dcOf } from './difficulty.js';
import { numbersOf } from './numbers-read.js';
import { ask } from './ask.js';

const keyOf = text => String(text ?? '').normalize('NFKC').replace(/\s+/gu, ' ').trim().toLowerCase();

/** Applies one `? check` line: validates it, then makes one `checks.roll` for it. */
export function applyCheck(ctx, line) {
    const labels = {};
    for (const [key, value] of Object.entries(line?.labels ?? {})) labels[keyOf(key)] = String(value ?? '').trim();
    const skill = String(line?.name ?? '').replace(/\s+/gu, ' ').trim().slice(0, 80);
    const statWord = labels.stat ? labels.stat.toUpperCase() : '';
    if (!skill && !statWord) ctx.fail('INVALID', 'A check needs a skill or a stat.');
    const numbers = numbersOf(ctx.settings());
    const dc = labels.dc === undefined || labels.dc === '' ? undefined : dcOf(labels.dc, numbers);
    if (dc === null) ctx.fail('INVALID', 'The difficulty is easy, fair, normal, hard, very hard, near impossible or a number from 1 to 40.');
    if (!ctx.source?.evidence) ctx.fail('REFUSED', 'A check is rolled on a reply, and there is none yet: send a message first.');
    const payload = { skill: skill || statWord, evidence: ctx.source.evidence };
    if (statWord) payload.stat = statWord;
    if (dc !== undefined) payload.dc = dc;
    if (labels.who) {
        const actors = Object.values(policyOf(ctx.read('checks')).actors);
        const found = actors.find(actor => keyOf(actor.name) === keyOf(labels.who));
        if (!found) ctx.fail('NOT_FOUND', `No actor called ${labels.who.slice(0, 40)}.`);
        payload.actor = found.id;
    }
    if (labels.vs) {
        const identity = ask(ctx, 'npc.identity', { name: labels.vs });
        if (identity.ok && identity.value?.id) payload.targetNpc = identity.value.id;
        else if (identity.ok) ctx.fail('NOT_FOUND', `Nobody is known as ${labels.vs.slice(0, 40)}.`);
    }
    return { ...ctx.call('checks.roll', payload), narrate: true };
}

export const kind = { grammar: CHECK_GRAMMAR, heads: ['? check'], apply: applyCheck };
