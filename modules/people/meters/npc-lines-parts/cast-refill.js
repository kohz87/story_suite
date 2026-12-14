// A pack person replay remade without a profile (the reply that made their dossier was deleted, ../../domain/dossier-holder.js) gets it back from their pack
// entry in a reply's own step, `npc.refill`: the first captured reply that has them met or present, or whose own line names them. It fills only what is empty,
// by the first meeting's rule (./cast-first.js packRecord), and the pack's starting meters only where a meter never moved. The step is stored on the reply: a
// swipe or a delete takes it back, a Re-read runs it again, a reload replays it (and passes it over whole when the person no longer waits). Without the pack's entry (pack removed or off) nothing is sent.
import { NPC_DOMAIN, isObject, slug } from '../npc-meters-config.js';
import { BUILT_IN_METERS } from '../npc-meters-config-parts/built-in-meters.js';
import { CAST_QUERY } from '../npc-meters-slice.js';
import { readEvent } from '../npc-meters-pacing-parts/event-read.js';
import { seedNotes } from '../../notes/npc-notes-kinds.js';
import { normalizeCast } from '../../dossier/cast-dossier.js';
import { isRemadeCast, refillFields } from '../../dossier/cast-dossier-parts/refill.js';
import { packRecord } from './cast-first.js';

export const REFILL_COMMAND = 'npc.refill';
const builtIn = new Set(BUILT_IN_METERS.map(meter => meter.id));

// The pack person a remade dossier is, with their entry, when the reply sees them: met, in its scene, or (`named`) named by its own line. Else null.
function seen(query, record, named) {
    let answer = null;
    let inScene = null;
    let here = '';
    try {
        answer = query(CAST_QUERY, { present: true, ...(named ? { named: record.name } : {}) });
        inScene = new Set((query(CAST_QUERY, { present: true }) ?? []).map(raw => raw?.key));
        here = query('scene.place', {})?.name ?? '';
    } catch { /* no cast to ask */ }
    const raw = (Array.isArray(answer) ? answer : []).find(one => one?.key === record.castFrom.key);
    if (!raw) return null;
    // (the entry is kept for a met person only, so one not met yet is read as met here, as ./cast-first.js does)
    const met = raw.met || { on: null, where: String((inScene?.has(raw.key) ? here : raw.where) ?? '') };
    const person = normalizeCast([{ ...raw, met }])[0];
    return person?.alive && person.entry ? person : null;
}

const waiting = record => isRemadeCast(record) && record.lifeState !== 'deceased';

// Whether a meter never moved: not there, or still the number replay remade it with, and no kept event or part-point of it says otherwise.
function unmoved(bond, def) {
    const value = bond?.meters?.[def.id];
    const touched = Boolean(bond?.progress?.[def.id]) || (bond?.turn?.story ?? []).includes(def.id);
    const event = readEvent(bond?.lastEvent);
    const logged = [...(event?.events ?? []), ...(event?.prev ?? [])].some(row => row.mv?.[def.id]);
    return !touched && !logged && (value === undefined || value === def.start || (builtIn.has(def.id) && value === 0));
}

/**
 * `tools`: { baseline() → the base relationship values, bond(ctx, slice, who, person, npcRoom) (makes a missing meter entry as the meeting does), defs(ctx) → the meters }.
 * → { afterCapture(view, info) → [commands], command(ctx, payload) (the `npc.refill` handler, to be folded onto the bonds) }.
 */
export function createCastRefill({ baseline, bond, defs }) {
    function afterCapture(view, info = {}) {
        const records = Object.entries(view?.state?.domains?.people?.npcs ?? {}).filter(([, record]) => waiting(record));
        if (!records.length) return [];
        const named = new Set((info.receipts ?? []).filter(receipt => String(receipt?.type).startsWith('capture.') && receipt.module === 'npc-state-delta').map(receipt => receipt.data?.key));
        return records.filter(([id, record]) => seen((name, args) => view.query(name, args), record, named.has(id)))
            .map(([id]) => ({ type: REFILL_COMMAND, payload: { id, ...(named.has(id) ? { named: true } : {}), ...(info.rules?.includes('ageAnchor') ? { ageAnchor: true } : {}), ...(info.rules?.includes('packForms') ? { packForms: true } : {}), ...(info.rules?.includes('npcRoom') ? { npcRoom: true } : {}) } }));
    }
    function command(ctx, payload = {}) {
        if (ctx.cause !== 'system') ctx.fail('REFUSED', 'A pack profile is filled by the reply\'s own step.');
        const record = ctx.read('people')?.npcs?.[payload.id];
        const person = record && waiting(record) ? seen((name, args) => ctx.query(name, args), record, payload.named === true) : null;
        if (!person) return { summary: '', data: {}, narrate: false };
        const at = ctx.reply?.index;
        const packed = packRecord(ctx, person, { id: payload.id, name: record.name, base: baseline(), stamp: Number.isInteger(at) ? at + 1 : 1, aged: payload.ageAnchor === true, packForms: payload.packForms === true });
        const fields = refillFields(record, packed);
        // The whole fill, its meters too, is only for a person still waiting for it (SPEC §2.2 rule k): replayed after an earlier reply filled
        // them (or made them anyone else, or let them die), it is passed over.
        for (const part of ['castFrom', 'lifeState']) ctx.whileSame('people', `/npcs/${payload.id}/${part}`);

        const slice = ctx.draft(NPC_DOMAIN);
        const meters = defs(ctx);
        const stored = isObject(slice.npcs) && Object.hasOwn(slice.npcs, payload.id) ? slice.npcs[payload.id] : null;
        const start = {};
        for (const [name, value] of Object.entries(person.entry.meters.values)) {
            const def = meters.find(one => one.id === slug(name) || slug(one.label) === slug(name));
            if (!def || !unmoved(stored, def)) continue;
            if (stored) stored.meters = { ...stored.meters, [def.id]: Math.max(def.min, Math.min(def.max, value)) };
            if (builtIn.has(def.id) && !record.relationship?.[def.id] && packed.relationship[def.id]) start[def.id] = packed.relationship[def.id];
        }
        if (Object.keys(start).length) fields.relationship = start;
        ctx.call('people.fill', { id: payload.id, fields });
        if (!stored) bond(ctx, slice, { key: payload.id, name: record.name }, person, payload.npcRoom === true);
        else for (const [leaf, text] of Object.entries(seedNotes(person.entry))) if (!stored[leaf]) stored[leaf] = text;
        // (the summary starts with the name: it is how a later delete finds whom this block writes under, ../../domain/dossier-holder.js)
        return { summary: `${record.name}: profile filled from the pack.`, data: { key: payload.id }, narrate: false };
    }
    return { afterCapture, command };
}
