// A companion's skills are their dossier's abilities (rank, practice and strain cost on the row: core-record-parts/built-in-fields.js).
//   people.skill { id, name }: one person's ability as a skill row ({ name, rank, progress, cost }), or null (checks reads it for a roll).
//   people.practice { id, skill, check, band, dc }: the practice of one check's skill, as skills.practice does for the reader, made in the check's
//   own transaction. Only the checks module may ask; one check teaches once; a person or an ability that is not there teaches nothing.
// `id` is the dossier's own id (npc_…).

import { numbersOf } from '../../checks/numbers-read.js';
import { practiceGain } from '../../skills/gain.js';
import { progressStep } from '../../skills/progress.js';

const isObject = value => Boolean(value) && typeof value === 'object' && !Array.isArray(value);
const same = (a, b) => String(a ?? '').trim().toLowerCase() === String(b ?? '').trim().toLowerCase();
const indexOf = (record, name) => (Array.isArray(record?.abilities) ? record.abilities.findIndex(row => same(row?.name, name)) : -1);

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
                    const at = indexOf(record, payload.skill);
                    if (at < 0 || !ctx.claim(`people:practice:${payload.check}`)) return { summary: '', narrate: false };
                    const numbers = numbersOf(ctx.settings('checks'));
                    const row = record.abilities[at];
                    const step = progressStep({ rank: row.rank ?? 0, progress: row.progress ?? 0 }, practiceGain({ band: payload.band, dc: payload.dc }, numbers), numbers);
                    if (!step.gained) return { summary: '', narrate: false };
                    const held = ctx.draft(domain).npcs[payload.id].abilities[at];
                    if (step.rank > 0) held.rank = step.rank;
                    if (step.progress > 0) held.progress = step.progress;
                    else delete held.progress;
                    return { summary: `${record.name}: ${row.name} +${step.gained}${step.rankUp ? ` (reaches ${step.rankUp})` : ''}.`, narrate: false };
                },
            },
        },
        queries: {
            'people.skill': (state, args) => {
                const record = state?.domains?.[domain]?.npcs?.[args?.id];
                const row = record?.abilities?.[indexOf(record, args?.name)];
                return row ? { name: row.name, rank: row.rank ?? 0, progress: row.progress ?? 0, cost: row.cost ?? 'free' } : null;
            },
        },
    };
}
