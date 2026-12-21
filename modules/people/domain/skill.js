// A companion's skills are their dossier's abilities (rank, practice and strain cost on the row: core-record-parts/built-in-fields.js).
//   people.skill { id, name, former? }: one person's ability as a skill row ({ name, rank, progress, cost }), or null (checks reads it for a roll). `former: true` (rule mark abilityRenamed)
//   also finds it by a name it had before the reader renamed or merged it, as a training or practice line does.
//   people.practice { id, skill, check, band, dc }: the practice of one check's skill, as skills.practice does for the reader, made in the check's
//   own transaction. Only the checks module may ask; one check teaches once; a person or an ability that is not there teaches nothing.
//   people.use and people.train: practice from a line naming them (./skill-lines.js).
// `id` is the dossier's own id (npc_…).
// The dossier row is the base. What practice added is kept apart (./skill-grow.js). The rank a roll and a view read is the base plus those points.

import { practiceGain } from '../../skills/gain.js';
import { checkNumbers } from '../../skills/numbers.js';
import { abilityAt, effective, growAbility, usedKey } from './skill-grow.js';
import { mayGrow } from '../../skills/used-claim.js';
import { peopleSkillLines } from './skill-lines.js';
import { abilityMeant, oncePractised } from './ability-meant.js';

const isObject = value => Boolean(value) && typeof value === 'object' && !Array.isArray(value);

/** The dossier's abilities with rank and progress as a roll reads them (base plus counted practice): [{ name, rank, progress, cost? }] (`cost`: the Strain tag, left out when free), kept apart from the editable rows. */
export function skillRowsOf(slice, id, record) {
    return (Array.isArray(record?.abilities) ? record.abilities : []).filter(row => isObject(row) && typeof row.name === 'string').map(row => ({ name: row.name, ...effective(slice, id, row), ...(typeof row.cost === 'string' && row.cost && row.cost !== 'free' ? { cost: row.cost } : {}) }));
}

/** The people domain's skill command and query, for the domain named `domain`. */
export function peopleSkill(domain) {
    return {
        commands: {
            'people.practice': {
                internal: false,
                handler(ctx, payload) {
                    if (ctx.caller !== 'checks') return ctx.fail('REFUSED', 'Practice comes from a check.');
                    if (!isObject(payload) || typeof payload.check !== 'string' || typeof payload.band !== 'string' || !Number.isSafeInteger(payload.dc)) return ctx.fail('INVALID', 'people.practice takes { id, skill, check, band, dc }.');
                    const record = ctx.read(domain)?.npcs?.[payload.id];
                    const at = abilityAt(record, payload.skill);
                    if (at < 0 || !ctx.claim(`people:practice:${payload.check}`)) return { summary: '', narrate: false };
                    const pass = payload.skillsPass === true;
                    const row = record.abilities[at];
                    // (a practice line of the same reply then adds nothing more for this ability)
                    if (pass && ctx.reply?.sid) mayGrow(ctx, usedKey(ctx.reply.sid, payload.id, row));
                    // (`rankTasks`: the check's rule mark; `unrolled`: a pass without a roll, a trivial success)
                    const ranked = payload.rankTasks === true;
                    const numbers = checkNumbers(ctx, pass, ranked);
                    const step = growAbility(ctx, domain, payload.id, row, practiceGain({ band: payload.band, dc: payload.dc, unrolled: payload.unrolled === true }, numbers, pass, ranked), numbers);
                    if (!step.gained) return { summary: '', narrate: false };
                    const result = { gained: step.gained, rank: step.rank, progress: step.progress, rankUp: step.rankUp };
                    return { summary: `${record.name}: ${row.name} +${step.gained}${step.rankUp ? ` (reaches ${step.rankUp})` : ''}.`, narrate: false, data: { v2: { key: `people.practice:${payload.check}`, result } } };
                },
            },
            ...peopleSkillLines(domain),
        },
        queries: {
            'people.skill': (state, args) => {
                const record = state?.domains?.[domain]?.npcs?.[args?.id];
                let at = abilityAt(record, args?.name);
                if (at < 0 && args?.former === true && record) at = abilityMeant(record.abilities, args.name, oncePractised(state?.domains?.[domain], args.id, args.name));
                const row = record?.abilities?.[at];
                return row ? { name: row.name, ...effective(state?.domains?.[domain], args.id, row), cost: row.cost ?? 'free' } : null;
            },
        },
    };
}
