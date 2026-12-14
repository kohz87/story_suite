// The `people.unroll` command: takes back what a roll the story never reached did to a companion (checks/unreached.js): the practice
// counted on their ability and its Strain and wound steps. Only the checks module may ask; once per check. A factory by domain.

import { isRecord } from '../skills/shape.js';
import { addStrain, addWounds } from '../skills/condition-change.js';
import { stepPerson } from './condition-step.js';
import { readPersonCondition, writePersonCondition } from './condition-people.js';
import { abilityAt, growAbility, usedKey } from './domain/skill-grow.js';
import { freeGrowth } from '../skills/used-claim.js';

const quiet = { summary: '', narrate: false };
const count = value => (Number.isSafeInteger(value) && value > 0 ? value : 0);

/** `people.unroll({ id, check, skill?, points?, strain?, wounds?, frees? })` as a command handler for `domain`. */
export function unrollPerson(domain) {
    return (ctx, payload) => {
        if (ctx.caller !== 'checks') ctx.fail('REFUSED', 'A roll is taken back by its check.');
        if (!isRecord(payload) || typeof payload.id !== 'string' || typeof payload.check !== 'string') ctx.fail('INVALID', 'people.unroll takes { id, check, skill?, points?, strain?, wounds? }.');
        const record = ctx.read(domain)?.npcs?.[payload.id];
        if (!record || !ctx.claim(`people:unroll:${payload.check}`)) return quiet;
        const at = abilityAt(record, payload.skill);
        if (count(payload.points) && at >= 0) {
            growAbility(ctx, domain, payload.id, record.abilities[at], -payload.points, null);
            // (`frees`: no other roll of the reply practised it, so a practice line may)
            if (payload.frees === true && ctx.reply?.sid) freeGrowth(ctx, usedKey(ctx.reply.sid, payload.id, record.abilities[at]));
        }
        const strain = count(payload.strain);
        const wounds = count(payload.wounds);
        if (strain || wounds) {
            const prev = readPersonCondition(ctx.read(domain), payload.id);
            writePersonCondition(ctx, domain, payload.id, prev, addWounds(addStrain(prev, -strain).cond, -wounds).cond);
            stepPerson(ctx, domain, payload.id, 'strain', -strain);
            stepPerson(ctx, domain, payload.id, 'wounds', -wounds);
        }
        return quiet;
    };
}
