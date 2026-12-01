// A companion's skills are their dossier's abilities (rank, practice and strain cost on the row: core-record-parts/built-in-fields.js).
//   people.skill { id, name }: one person's ability as a skill row ({ name, rank, progress, cost }), or null (checks reads it for a roll).
//   people.practice { id, skill, check, band, dc }: the practice of one check's skill, as skills.practice does for the reader, made in the check's
//   own transaction. Only the checks module may ask; one check teaches once; a person or an ability that is not there teaches nothing.
// `id` is the dossier's own id (npc_…).
// The dossier row is the base. What practice added is kept apart, as points counted by `skillGain["<id> <ability>"]` (a count a replay adds and takes
// away), so deleting a reply takes back only its own practice. The rank a roll and a view read is the base plus those points.

import { numbersOf } from '../../checks/numbers-read.js';
import { practiceGain } from '../../skills/gain.js';
import { progressStep } from '../../skills/progress.js';
import { pointsOf, rowOfPoints } from './skill-points.js';

const isObject = value => Boolean(value) && typeof value === 'object' && !Array.isArray(value);
const same = (a, b) => String(a ?? '').trim().toLowerCase() === String(b ?? '').trim().toLowerCase();
const gainKey = (id, row) => `${id} ${String(row?.name ?? '').trim().toLowerCase()}`;
const gainOf = (slice, id, row) => (Number.isSafeInteger(slice?.skillGain?.[gainKey(id, row)]) ? slice.skillGain[gainKey(id, row)] : 0);
/** The row a roll reads: the dossier's row plus the points practice added. */
const effective = (slice, id, row) => rowOfPoints(pointsOf(row) + gainOf(slice, id, row));
const indexOf = (record, name) => (Array.isArray(record?.abilities) ? record.abilities.findIndex(row => same(row?.name, name)) : -1);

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
                    const at = indexOf(record, payload.skill);
                    if (at < 0 || !ctx.claim(`people:practice:${payload.check}`)) return { summary: '', narrate: false };
                    const numbers = numbersOf(ctx.settings('checks'));
                    const row = record.abilities[at];
                    const step = progressStep(effective(ctx.read(domain), payload.id, row), practiceGain({ band: payload.band, dc: payload.dc }, numbers), numbers);
                    if (!step.gained) return { summary: '', narrate: false };
                    const key = gainKey(payload.id, row);
                    const draft = ctx.draft(domain);
                    draft.skillGain ??= {};
                    draft.skillGain[key] = gainOf(ctx.read(domain), payload.id, row) + step.gained;
                    return { summary: `${record.name}: ${row.name} +${step.gained}${step.rankUp ? ` (reaches ${step.rankUp})` : ''}.`, narrate: false };
                },
            },
        },
        queries: {
            'people.skill': (state, args) => {
                const record = state?.domains?.[domain]?.npcs?.[args?.id];
                const row = record?.abilities?.[indexOf(record, args?.name)];
                return row ? { name: row.name, ...effective(state?.domains?.[domain], args.id, row), cost: row.cost ?? 'free' } : null;
            },
        },
    };
}
