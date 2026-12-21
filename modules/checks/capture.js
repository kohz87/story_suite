// The `? check` change line: the one line kind a story writes to ask for a check. Its shape is fixed (prompt-blocks.js): the skill or stat, what
// is tried, the difficulty (dc), and optionally who (an actor) and vs (a person NPC State knows). The line is one `checks.roll` in the same
// transaction; the model's own result is never read, a line that cannot be rolled fails whole, and the same line on the same reply cannot roll twice.
// `who` is the reader ("you", or the persona's name stored by Edit; with the mark checkYou, NPC State's player-name rule), a standalone actor, or a
// person NPC State knows.
// The check kind is always taught (with or without skills, RPG or not). Under the rule mark rollChain it also reads `- check <number> — not reached`
// (unreached.js), taught only on the pre-roll's own tail line. Under the rule mark rankTasks the difficulty is a task level (difficulty.js).
// Public face: the kind, its apply and the two `who:` lookups.

import { blockText } from '../../core/prompt-blocks/block-text.js';
import { CHECKS_PROMPT_BLOCKS } from './prompt-blocks.js';
import { policyOf } from './state.js';
import { dcOf } from './difficulty.js';
import { checkNumbers, passOn } from '../skills/numbers.js';
import { ask } from './ask.js';
import { unreachedLine } from './unreached.js';
import { isYouName } from '../people/you-name-rule.js';

const keyOf = text => String(text ?? '').normalize('NFKC').replace(/\s+/gu, ' ').trim().toLowerCase();

/** The payload part a `who:` stands for ({} for the reader, { actor } for a standalone actor, { who } for a person NPC State knows), or null when nobody is called that. */
export function findRoller(ctx, name) {
    const actor = Object.values(policyOf(ctx.read('checks')).actors).find(item => keyOf(item.name) === keyOf(name));
    if (actor) return { actor: actor.id };
    if (ctx.carrier?.rules?.includes('checkYou') === true) {
        // (static mark checkYou: NPC State's one rule, ../people/you-name-rule.js, as Wounds and Strain read it: the name Edit stored, else the one pinned
        // on the reply, never the live persona; the whole or first name is the reader only when no person could be meant by it)
        if (keyOf(name) === 'you' || isYouName(ctx, name)) return {};
    } else {
        const own = ask(ctx, 'skills.reader', {}).value?.name || String(ask(ctx, 'persona.name', {}).value ?? '').trim();
        if (keyOf(name) === 'you' || (own && keyOf(name) === keyOf(own))) return {};
    }
    const identity = ask(ctx, 'npc.identity', { name }).value;
    return identity?.id ? { who: identity.id } : null;
}

/** findRoller, failing the line when nobody is called that. */
export function rollerOf(ctx, name) {
    return findRoller(ctx, name) ?? ctx.fail('NOT_FOUND', `No actor or person called ${name.slice(0, 40)}.`);
}

/** Applies one `? check` line: validates it, then makes one `checks.roll` for it. A `- check <number> — not reached` line is unreached.js's. */
export function applyCheck(ctx, line) {
    const unreached = unreachedLine(ctx, line);
    if (unreached !== null) return ctx.call('checks.unreached', unreached);
    const labels = {};
    for (const [key, value] of Object.entries(line?.labels ?? {})) labels[keyOf(key)] = String(value ?? '').trim();
    const skill = String(line?.name ?? '').replace(/\s+/gu, ' ').trim().slice(0, 80);
    const statWord = labels.stat ? labels.stat.toUpperCase() : '';
    if (!skill && !statWord) ctx.fail('INVALID', 'A check needs a skill or a stat.');
    // (static mark skillsPass: the reply's own, or a pre-roll's line made under it)
    const pass = passOn(ctx) || line?.skillsPass === true;
    // (static mark rankTasks: the same; the difficulty names the rank the task takes)
    const ranked = ctx.carrier?.rules?.includes('rankTasks') === true || line?.rankTasks === true;
    const dc = labels.dc === undefined || labels.dc === '' ? undefined : dcOf(labels.dc, checkNumbers(ctx, pass, ranked), pass, ranked);
    if (dc === null && ranked) ctx.fail('INVALID', 'The difficulty is novice, apprentice, adept, expert, master, grandmaster, legend or a number from 1 to 40.');
    if (dc === null) ctx.fail('INVALID', 'The difficulty is easy, fair, normal, hard, very hard, near impossible or a number from 1 to 40.');
    if (!ctx.source?.evidence) ctx.fail('REFUSED', 'A check is rolled on a reply, and there is none yet: send a message first.');
    const payload = { skill: skill || statWord, evidence: ctx.source.evidence };
    // (what is tried: the gear a try is made for is found by its words)
    const tried = String(line?.text ?? '').replace(/\s+/gu, ' ').trim().slice(0, 200);
    if (tried) payload.tried = tried;
    if (statWord) payload.stat = statWord;
    // (static mark rankFromTwo: the reply's own, or a pre-roll's line made under it, assist/classifier-parts/precheck.js)
    if (ctx.carrier?.rules?.includes('rankFromTwo') === true || line?.rankFromTwo === true) payload.rankFromTwo = true;
    if (pass) payload.skillsPass = true;
    // (static mark normalWord: the reply's own, or a pre-roll's line made under it)
    if (ctx.carrier?.rules?.includes('normalWord') === true || line?.normalWord === true) payload.normalWord = true;
    // (static mark rollTeaches: the same; only for a skill the line names, never a bare stat)
    if (skill && (ctx.carrier?.rules?.includes('rollTeaches') === true || line?.rollTeaches === true)) payload.rollTeaches = true;
    if (ranked) payload.rankTasks = true;
    if (dc !== undefined) payload.dc = dc;
    // (a pre-rolled list numbers its rolls: precheck-chain.js)
    if (Number.isSafeInteger(line?.chain)) payload.chain = line.chain;
    if (labels.who) Object.assign(payload, rollerOf(ctx, labels.who));
    // (rankTasks: a `vs:` line, or a pre-roll's `opposed:` (someone works against the try, check-line.js), is contested whether or not NPC
    // State knows the name: it always rolls, roll-command.js)
    if (ranked && (labels.vs || labels.opposed)) payload.contested = true;
    if (labels.vs) {
        const identity = ask(ctx, 'npc.identity', { name: labels.vs });
        if (identity.ok && identity.value?.id) payload.targetNpc = identity.value.id;
        else if (identity.ok) ctx.fail('NOT_FOUND', `Nobody is known as ${labels.vs.slice(0, 40)}.`);
    }
    return { ...ctx.call('checks.roll', payload), narrate: true };
}

export const kind = { grammar: () => blockText(CHECKS_PROMPT_BLOCKS, 'checks.line.check'), heads: ['? check', '- check #'], apply: applyCheck };
