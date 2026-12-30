// Builds and edits one NPC's record: who a change is about, a new entry, problems, meter changes, stages, notes and impact tiers.
import { RELATIONSHIP_KEYS, applyRelationshipDelta, normalizeRelationshipCaps } from '../../core/core-mechanics.js';
import { gateStop } from '../npc-meters-pacing.js';
import { CUSTOM_RANGE, MAX_PROBLEMS, MAX_UNLOCKED, NAME_MAX, clamp, clean, intOr, isInt, isObject, npcKey, peopleRoom, slug } from '../npc-meters-config.js';
import { makeNpcId } from '../../core/core-identity.js';

const PEOPLE_ID = /^npc_[\p{L}\p{N}_-]{1,100}$/u;
import { meterValue, settle } from '../npc-meters-slice.js';
import { ownersOf } from './owners.js';

/** The record helpers of one npc part, built on its hook readers. */
export function createNpcRecords({ resolve, setupFor, rulesFor, rungsFor }) {
    // The person a label names. A stored id is that dossier. A stored dossier's name is that dossier (dead and archived too): the live lookup (`resolve`,
    // which skips the dead) counts only when it answers someone of that name, never a person who merely has it as an alias.
    function personOf(npcs, asked, owners) {
        const live = resolve(asked);
        const held = owners.record(asked);
        if (held) return live?.id === asked ? live : held;
        if (live && npcKey(live.name) === npcKey(asked)) return live;
        const namesakes = owners.named(asked);
        return namesakes.find(item => Object.hasOwn(npcs, item.id)) ?? namesakes[0] ?? live;
    }

    // Who a change is about: the entry key, the name it shows, the dossier's labels and numbers. `owners`: ownersOf(the stored dossiers of the state
    // the caller works on); every caller passes it.
    function identify(npcs, label, owners = ownersOf(null)) {
        const asked = clean(label, NAME_MAX);
        if (!asked) return null;
        const dossier = personOf(npcs, asked, owners);
        // An npc_ id that is nobody's (a dossier deleted or merged while a command waited) names no one: never an entry called by the id.
        if (!dossier && PEOPLE_ID.test(asked) && !Object.hasOwn(npcs, asked)) return null;
        const name = clean(dossier?.name ?? asked, NAME_MAX);
        // The key is the person's npc_ id: the dossier's own when there is one (an entry already under it first, then an older one found by name), else an
        // entry found by name, else a new id made as Delta makes dossier ids (so the dossier Delta makes later for that name has the same id).
        const id = typeof dossier?.id === 'string' && PEOPLE_ID.test(dossier.id) ? dossier.id : null;
        const person = { id, name, aliases: (Array.isArray(dossier?.aliases) ? dossier.aliases : []).map(item => clean(item, NAME_MAX)) };
        const labels = owners.labels(person, [asked]);
        const key = owners.entryKey(npcs, person, [asked]) ?? id ?? makeNpcId(name, [...Object.keys(npcs), ...owners.ids()]);
        if (!key || !PEOPLE_ID.test(key)) return null;
        return { key, name, labels, seed: isObject(dossier?.relationship) ? dossier.relationship : null, owners };
    }

    // `identify` for a command or change line: the owners are the dossiers of the reply's own state.
    const identifyIn = (ctx, npcs, label) => identify(npcs, label, ownersOf(ctx.read('people')?.npcs));

    function ensure(ctx, npcs, who, defs, seed, marked) {
        if (Object.hasOwn(npcs, who.key)) return false;
        const room = peopleRoom(ctx, marked);
        if (Object.keys(npcs).length >= room) ctx.fail('REFUSED', `NPC State keeps meters for up to ${room} people; ${who.name} was not added.`);
        const meters = {};
        for (const def of defs) {
            const given = intOr(seed?.[def.id], null);
            meters[def.id] = given === null ? def.start : clamp(given, def.min, def.max);
        }
        // `milestones` is made with the entry, so a later reply's milestone is an add under an object
        // the entry's first reply made (a middle delete never leaves it without its parent).
        npcs[who.key] = { name: who.name, meters, stages: {}, unlocked: [], milestones: {} };
        return true;
    }

    function note(slice, rev, problems) {
        if (!problems.length) return;
        if (!Array.isArray(slice.problems)) slice.problems = [];
        for (const text of problems) slice.problems.push({ rev: isInt(rev) ? rev : 0, text });
        if (slice.problems.length > MAX_PROBLEMS) slice.problems.splice(0, slice.problems.length - MAX_PROBLEMS);
    }

    // Meter changes from a record of numbers ({ trust: 3 }); unknown names become problems.
    function changesFrom(meters, defs, mode, problems) {
        const byId = new Map(defs.flatMap(def => [[def.id, def], [slug(def.label), def]]));
        const changes = [];
        for (const [name, raw] of Object.entries(isObject(meters) ? meters : {})) {
            const def = byId.get(slug(name));
            if (!def) { problems.push(`"${name}" is not a meter (meters: ${defs.map(item => item.id).join(', ')}).`); continue; }
            const value = Number(raw);
            if (!Number.isFinite(value) || Math.abs(value) > CUSTOM_RANGE.max * 2) { problems.push(`${def.label} was given ${JSON.stringify(raw)}, which is not a whole number.`); continue; }
            changes.push({ meter: def.id, mode, value: Math.round(value) });
        }
        return changes;
    }

    // Stages, ladder and notes of one record, with this NPC's own setup. `asked`: owners.asking() for the record's entry.
    // No meter opens a note of a dead or archived person (`asked.gone`: settled with no note rules); a story event or the reader's hand still can.
    const settleRecord = (record, asked, settings, defs, tick = false) => {
        const setup = setupFor(asked.name, asked.labels);
        return settle(record, {
            defs, stages: settings.stages, rules: asked.gone ? [] : rulesFor(asked.name, asked.labels), name: record.name,
            rungs: rungsFor(settings, setup), conflictAt: settings.conflictAt, demoteAfter: settings.demoteAfter, tick,
        });
    };

    // Opens and shuts notes of one record. `notes`: { open: [id], close: [id], story: bool }. A story event may
    // only open a note that has an event (`when`); the reader's hand may open or shut any of its notes. A shut
    // note is kept in `held`, so a meter does not open it again; opening it takes it out of `held`.
    function openCloseNotes(record, rules, notes) {
        const known = new Map(rules.filter(rule => rule && typeof rule.id === 'string').map(rule => [rule.id, rule]));
        const ids = list => [...new Set(Array.isArray(list) ? list.filter(id => typeof id === 'string' && known.has(id)) : [])];
        const held = new Set(Array.isArray(record.held) ? record.held : []);
        const before = JSON.stringify([record.unlocked, [...held]]);
        const opened = [];
        if (!notes.story) {
            for (const id of ids(notes.close)) {
                const at = record.unlocked.indexOf(id);
                if (at >= 0) record.unlocked.splice(at, 1);
                if (held.size < MAX_UNLOCKED) held.add(id);
            }
        }
        for (const id of ids(notes.open)) {
            if (record.unlocked.includes(id) || record.unlocked.length >= MAX_UNLOCKED) continue;
            if (notes.story && (!(known.get(id).when || (notes.gated && known.get(id).gate)) || held.has(id))) continue;
            record.unlocked.push(id);
            held.delete(id);
            opened.push({ id, text: `${record.name}: a hidden note opened (${notes.story ? 'the story' : 'by hand'})` });
        }
        if (held.size) record.held = [...held];
        else delete record.held;
        return { opened, changed: JSON.stringify([record.unlocked, [...held]]) !== before };
    }

    // A story line's moves through the impact tiers. The built-in meters move as Delta's scanner moves them
    // (applyRelationshipDelta: the tier's cap, the resistance of a deep value, the milestone gates), one meter at a
    // time, so a line that names two meters moves each; a move too small to show a whole point is kept on the record
    // as `progress` and adds up on the next line. A custom meter's step is held to the tier's cap. `=N` is a move
    // toward N. The per-reply cap and the meter's range still apply after (moveMeters).
    // `share` below 1: that part of the move only (the day's allowance is used up); `shares`: { meter: part } of a repeated approach (the smaller of the two counts).
    // → the changes as { meter, mode: 'add', value, ask } (`ask`: the value the line asked for), with `part` (the part-points now kept) when nothing of the move was lost to a tier's cap or a gate;
    // for the reply's card, a built-in meter's `kept` (the part-points now waiting that way) and `gate` (the milestone gate that stopped it, gateStop).
    function tiered(record, changes, defs, { tier, caps, share = 1, shares = {}, gateBands = false }) {
        const byId = new Map(defs.map(def => [def.id, def]));
        const limits = normalizeRelationshipCaps(caps);
        const live = Object.fromEntries(RELATIONSHIP_KEYS.map(id => [id, meterValue(record, byId.get(id))]));
        const part = isObject(record.progress) ? { ...record.progress } : {};
        const out = [];
        for (const change of changes) {
            const def = byId.get(change.meter);
            if (!def) continue;
            const before = RELATIONSHIP_KEYS.includes(def.id) ? live[def.id] : meterValue(record, def);
            const asked = change.mode === 'add' ? before + change.value : change.value;
            const delta = asked - before;
            let step, whole = false, shown = {};
            if (RELATIONSHIP_KEYS.includes(def.id)) {
                const prior = Number(part[def.id]) || 0;
                const update = applyRelationshipDelta(live, { [def.id]: delta }, tier, limits, { [def.id]: prior }, [], Math.min(share, shares[def.id] ?? 1), gateBands);
                step = update.appliedDelta[def.id];
                live[def.id] = update.relationship[def.id];
                part[def.id] = update.relationshipProgress[def.id];
                const lost = Math.abs(prior + update.evidenceDelta[def.id] - step - part[def.id]) >= 0.0001;
                whole = Math.abs(delta) <= limits[tier] && !lost;
                const gate = lost ? gateStop(live[def.id], delta, tier) : null;
                shown = { kept: Math.max(0, Math.round(part[def.id] * Math.sign(delta) * 100) / 100), ...(gate ? { gate } : {}) };
            } else {
                const cap = limits[tier];
                step = share === 1 ? Math.max(-cap, Math.min(cap, delta)) : 0;   // (a custom meter keeps no part-points)
            }
            out.push({ meter: def.id, mode: 'add', value: step, ask: asked, ...(whole ? { part: part[def.id] } : {}), ...shown });
        }
        const kept = Object.fromEntries(Object.entries(part).filter(([, value]) => value));
        if (Object.keys(kept).length) record.progress = kept;
        else delete record.progress;
        return out;
    }

    return { identify, identifyIn, ensure, note, changesFrom, settleRecord, openCloseNotes, tiered };
}
