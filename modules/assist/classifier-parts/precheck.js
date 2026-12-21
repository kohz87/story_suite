// The `assist.precheck` command: its claim test and the handler that commits the check.

import { CHECK_KIND, claimKey } from './names.js';
import { checkLine } from './check-line.js';
import { precheckChain } from './precheck-chain.js';

/** Whether `state` already holds this message's pre-roll claim. */
export function claimed(state, key) {
    const claims = state?.meta?.claims;
    return Boolean(claims) && Object.hasOwn(claims, claimKey(key)) && claims[claimKey(key)] === true;
}

const KEY = /^\d{1,7}-[0-9a-z]{1,7}$/;

/**
 * `assist.precheck { key, line, rankFromTwo?, skillsPass?, normalWord?, rollTeaches?, rankTasks? }`, or `{ key, lines, rollChain: true, … }` for a list of tries
 * (precheck-chain.js): the command the classifier's answer is committed through (see
 * ../classifier.js; the rule names: the check reads today's numbers and rules, checks/roll-command.js). Synchronous and pure apart from ctx, like every handler (SPEC §3.2).
 */
export function precheck(ctx, payload = {}) {
    const key = String(payload?.key ?? '');
    if (!KEY.test(key)) ctx.fail('INVALID', 'A pre-rolled check needs the key of the message it was made for.');
    if (payload?.rollChain !== undefined && payload.rollChain !== true) ctx.fail('INVALID', 'rollChain is true or left out.');
    const chain = payload?.rollChain === true;
    if (!chain && payload?.lines !== undefined) ctx.fail('INVALID', 'A list of tries needs rollChain.');
    const line = chain ? null : checkLine(payload?.line);
    if (!chain && !line) ctx.fail('INVALID', 'A pre-rolled check needs one check line with a skill.');
    if (!ctx.claim(claimKey(key))) ctx.fail('CLAIMED', 'This message has already been turned into a check.');
    if (payload?.rankFromTwo !== undefined && payload.rankFromTwo !== true) ctx.fail('INVALID', 'rankFromTwo is true or left out.');
    if (payload?.skillsPass !== undefined && payload.skillsPass !== true) ctx.fail('INVALID', 'skillsPass is true or left out.');
    if (payload?.normalWord !== undefined && payload.normalWord !== true) ctx.fail('INVALID', 'normalWord is true or left out.');
    if (payload?.rollTeaches !== undefined && payload.rollTeaches !== true) ctx.fail('INVALID', 'rollTeaches is true or left out.');
    if (payload?.rankTasks !== undefined && payload.rankTasks !== true) ctx.fail('INVALID', 'rankTasks is true or left out.');
    const rules = Object.fromEntries(['rankFromTwo', 'skillsPass', 'normalWord', 'rollTeaches', 'rankTasks'].filter(name => payload?.[name] === true).map(name => [name, true]));
    if (chain) return precheckChain(ctx, key, payload.lines, rules);
    const made = ctx.call(`capture.${CHECK_KIND}`, { ...line, index: 0, word: CHECK_KIND, ...rules }) ?? {};
    const result = made.data?.v2?.result ?? made.data ?? {};
    const band = typeof result.band === 'string' ? result.band : null;
    return {
        summary: String(made.summary ?? '').trim() || `A ${line.name} check is made.`,
        narrate: true,
        replan: true,
        data: {
            key,
            skill: line.name,
            dc: line.labels.dc ?? null,
            check: typeof result.check === 'string' ? result.check : null,
            rolled: band !== null,
            band,
            ...(typeof made.data?.aside === 'string' ? { aside: made.data.aside } : {}),
        },
    };
}
