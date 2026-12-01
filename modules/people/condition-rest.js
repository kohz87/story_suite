// The companions' healing commands: `people.heal` (a line's healing of wound steps), `people.rest` (a night's sleep to Fresh, or a short rest one
// step), and `people.timeHeal` (healing by time: the steps the reader's skills.timeHeal healed by). Factories by domain; caller skills.

import { isRecord } from '../skills/shape.js';
import { addWounds, restCond } from '../skills/condition-change.js';
import { stepPerson } from './condition-step.js';
import { freshenPerson, readPersonCondition, writePersonCondition } from './condition-people.js';

const isKey = value => typeof value === 'string' && value.length > 0 && value.length <= 80;
const quiet = key => ({ summary: '', narrate: false, data: { v2: { key, result: null } } });

/** `people.heal` for a domain: { id, steps, key }. */
export function healPerson(domain) {
    return (ctx, payload) => {
        if (ctx.caller !== 'skills') ctx.fail('REFUSED', 'Healing comes from a line.');
        if (!isRecord(payload) || !isKey(payload.id) || !isKey(payload.key) || !Number.isSafeInteger(payload.steps) || payload.steps < 1 || payload.steps > 5) {
            ctx.fail('INVALID', 'people.heal takes { id, steps, key }.');
        }
        const record = ctx.read(domain)?.npcs?.[payload.id];
        if (!record) ctx.fail('NOT_FOUND', 'No such person.');
        if (!ctx.claim(`people:heal:${payload.key}`)) return quiet(`people.heal:${payload.key}`);
        const prev = readPersonCondition(ctx.read(domain), payload.id);
        const { cond, applied } = addWounds(prev, -payload.steps);
        writePersonCondition(ctx, domain, payload.id, prev, cond);
        stepPerson(ctx, domain, payload.id, 'wounds', -payload.steps);
        return { summary: applied < 0 ? `${record.name} heals ${-applied} wound step${applied === -1 ? '' : 's'}.` : '', narrate: applied < 0, data: { v2: { key: `people.heal:${payload.key}`, result: { applied: -applied } } } };
    };
}

/** `people.rest` for a domain: { id, kind: 'night' | 'short', key }. A night is a set (as the reader's is); a short rest is one counted step. */
export function restPerson(domain) {
    return (ctx, payload) => {
        if (ctx.caller !== 'skills') ctx.fail('REFUSED', 'Rest comes from a line.');
        if (!isRecord(payload) || !isKey(payload.id) || !isKey(payload.key) || !['night', 'short'].includes(payload.kind)) ctx.fail('INVALID', 'people.rest takes { id, kind, key }.');
        const record = ctx.read(domain)?.npcs?.[payload.id];
        if (!record) ctx.fail('NOT_FOUND', 'No such person.');
        if (!ctx.claim(`people:rest:${payload.key}`)) return quiet(`people.rest:${payload.key}`);
        const prev = readPersonCondition(ctx.read(domain), payload.id);
        const cond = restCond(prev, payload.kind);
        if (payload.kind === 'night') freshenPerson(ctx, domain, payload.id);
        else {
            writePersonCondition(ctx, domain, payload.id, prev, cond);
            stepPerson(ctx, domain, payload.id, 'strain', -1);
        }
        return { summary: '', narrate: false, data: { v2: { key: `people.rest:${payload.key}`, result: { strain: cond.strain } } } };
    };
}

/** `people.timeHeal` for a domain: { steps }. Every person with wounds heals that many steps. */
export function timePerson(domain) {
    return (ctx, payload) => {
        if (ctx.caller !== 'skills') ctx.fail('REFUSED', 'Healing by time comes from the skills clock.');
        if (!isRecord(payload) || !Number.isSafeInteger(payload.steps) || payload.steps < 0) ctx.fail('INVALID', 'people.timeHeal takes { steps }.');
        for (const id of Object.keys(ctx.read(domain)?.condition?.wounds ?? {})) {
            const prev = readPersonCondition(ctx.read(domain), id);
            if (prev.wounds === 0 || payload.steps === 0) continue;
            writePersonCondition(ctx, domain, id, prev, addWounds(prev, -payload.steps).cond);
            stepPerson(ctx, domain, id, 'wounds', -payload.steps);
        }
        return quiet('people.timeHeal');
    };
}
