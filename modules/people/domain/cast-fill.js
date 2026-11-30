// `people.fill { id, fields }`: the pack's profile for a person replay remade without it (NPC State's `npc.refill` step, meters/npc-lines-parts/cast-refill.js),
// stored on that reply. Only a module's own command may send it, only for a dossier still waiting for it, and only into fields that are empty and never written.
import { fillsOnlyEmpty, isRemadeCast } from '../dossier/cast-dossier-parts/refill.js';

const isObject = value => Boolean(value) && typeof value === 'object' && !Array.isArray(value);
const clone = value => JSON.parse(JSON.stringify(value));

/** The refill command of the people domain named `domain`; `validate(slice)` is the slice's own check. */
export function peopleFill(domain, { validate }) {
    return {
        'people.fill': {
            internal: false,
            handler(ctx, payload) {
                if (typeof ctx.caller !== 'string' || !ctx.caller || ctx.caller.startsWith('event:')) return ctx.fail('REFUSED', 'Only a module\'s own command may fill a person from their pack.');
                const { id, fields } = isObject(payload) ? payload : {};
                const draft = ctx.draft(domain);
                const record = typeof id === 'string' && Object.hasOwn(draft.npcs ?? {}, id) ? draft.npcs[id] : null;
                if (!record || !isObject(fields) || !isRemadeCast(record) || !fillsOnlyEmpty(record, fields)) return ctx.fail('REFUSED', 'This person is not waiting for their pack profile.');
                const filled = { ...record, ...clone(fields), ...(fields.relationship ? { relationship: { ...record.relationship, ...fields.relationship } } : {}) };
                const problems = validate({ ...draft, npcs: { ...draft.npcs, [id]: filled } });
                if (problems.length) return ctx.fail('INVALID', `The filled person is not sound: ${problems.join(' ')}`);
                for (const field of Object.keys(fields)) draft.npcs[id][field] = clone(filled[field]);
                return { summary: `${record.name} filled from the pack.`, data: { id }, narrate: false };
            },
        },
    };
}
