// The companions' blow and strain commands: `people.hit` (a line's hit on a person, armour and shield asked of Bag by the dossier's id) and
// `people.strain` (a check's try costs the person strain: by its `dc` under the rule mark skillsPass, else by the ability's cost). Both are the reader's rules (skills) for a person's record. Factories by domain.

import { isRecord } from '../skills/shape.js';
import { armourOf, runHit } from '../skills/condition-hit-run.js';
import { applyTry } from '../skills/condition-try.js';
import { checkNumbers } from '../skills/numbers.js';
import { stepPerson } from './condition-step.js';
import { readPersonCondition, writePersonCondition } from './condition-people.js';

const BANDS = ['great', 'success', 'at a cost', 'failure'];
const CHECK_ID = /^ck_[0-9a-z]{8}$/;
const isKey = value => typeof value === 'string' && value.length > 0 && value.length <= 80;
const same = (a, b) => String(a ?? '').trim().toLowerCase() === String(b ?? '').trim().toLowerCase();
const quiet = key => ({ summary: '', narrate: false, data: { v2: { key, result: null } } });

/** `people.hit` for a domain: { id (the dossier's id), steps, key, fight? } from a line (caller skills). */
export function hitPerson(domain) {
    return (ctx, payload) => {
        if (ctx.caller !== 'skills') ctx.fail('REFUSED', 'A blow comes from a line.');
        if (!isRecord(payload) || !isKey(payload.id) || !isKey(payload.key) || !Number.isSafeInteger(payload.steps) || payload.steps < 1 || payload.steps > 5) {
            ctx.fail('INVALID', 'people.hit takes { id, steps, key, fight? }.');
        }
        const record = ctx.read(domain)?.npcs?.[payload.id];
        if (!record) ctx.fail('NOT_FOUND', 'No such person.');
        if (!ctx.claim(`people:hit:${payload.key}`)) return quiet(`people.hit:${payload.key}`);
        const prev = readPersonCondition(ctx.read(domain), payload.id);
        const fight = isKey(payload.fight) ? payload.fight : String(ctx.reply?.sid ?? payload.key).slice(0, 80);
        const { cond, applied, blocked, requested } = runHit(prev, { steps: payload.steps, fight, armour: armourOf(ctx, payload.id) });
        writePersonCondition(ctx, domain, payload.id, prev, cond);
        stepPerson(ctx, domain, payload.id, 'wounds', requested);
        const summary = applied > 0 ? `${record.name} takes ${applied} wound step${applied === 1 ? '' : 's'}.` : `${record.name}'s blow is turned.`;
        return { summary, narrate: true, data: { v2: { key: `people.hit:${payload.key}`, result: { applied, blocked, wounds: cond.wounds } } } };
    };
}

/** `people.strain` for a domain: { id, skill (the ability's name), check, band, dc? (skillsPass) } from a check (caller checks). With a `dc`, `skill` may be left out (an untrained try) and a wound at Spent is told. */
export function strainPerson(domain) {
    return (ctx, payload) => {
        if (ctx.caller !== 'checks') ctx.fail('REFUSED', 'Strain comes from a check.');
        const untrained = payload?.skill === undefined && payload?.dc !== undefined;
        if (!isRecord(payload) || !isKey(payload.id) || (!untrained && !isKey(payload.skill)) || !CHECK_ID.test(payload.check ?? '') || !BANDS.includes(payload.band)) {
            ctx.fail('INVALID', 'people.strain takes { id, skill, check, band, dc? }.');
        }
        if (payload.dc !== undefined && !Number.isSafeInteger(payload.dc)) ctx.fail('INVALID', 'dc is a whole number.');
        const record = ctx.read(domain)?.npcs?.[payload.id];
        const row = untrained ? null : (Array.isArray(record?.abilities) ? record.abilities : []).find(item => same(item?.name, payload.skill));
        const cost = row?.cost ?? 'free';
        if (!record || (!untrained && (!row || (payload.dc === undefined && cost === 'free'))) || !ctx.claim(`people:strain:${payload.check}`)) return quiet(`people.strain:${payload.check}`);
        const prev = readPersonCondition(ctx.read(domain), payload.id);
        const { cond, effects } = applyTry({ cond: prev, cost, dc: payload.dc, band: payload.band, numbers: checkNumbers(ctx, payload.dc !== undefined || undefined) });
        writePersonCondition(ctx, domain, payload.id, prev, cond);
        stepPerson(ctx, domain, payload.id, 'strain', effects.strainSteps);
        stepPerson(ctx, domain, payload.id, 'wounds', effects.badWoundSteps);
        const told = payload.dc !== undefined && effects.badWoundSteps > 0 ? `${record.name} was Spent: the failure cost a wound (already counted).` : '';
        return { summary: told, narrate: Boolean(told), data: { v2: { key: `people.strain:${payload.check}`, result: { strain: cond.strain, wounds: cond.wounds, edge: effects.edge } } } };
    };
}
