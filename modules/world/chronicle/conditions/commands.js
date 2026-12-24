// `chronicle.condition.set` and `chronicle.condition.clear`: the writes to `chronicle.conditions` (cause system or story; never a click). Behind the feature `story-director.world-events`.

import { slotValue } from '../../../../core/slot.js';
import { cleanName, cleanSummary } from '../domain-parts/names.js';
import { revOf } from '../domain-parts/lookup.js';
import { isRecord } from '../domain-parts/shared-basics.js';
import { LASTING_BY } from '../domain-parts/limits-lasting.js';
import { clockOf } from '../capture/text.js';
import { declaredConditions } from './declared.js';
import { fadeMinutes } from './fade.js';
import { tempoOf } from '../world-daily/tempo.js';
import { conditionKey, pointerOf } from './key.js';
import { hostGeo, knownRef } from './known-refs.js';
import { markLedger } from './ledger.js';
import { setRefusal } from './refusal.js';
import { SCOPES } from './limits.js';
import { WORLD_EVENTS_FEATURE } from './feature.js';
import { readWorld } from '../world-daily/read-world.js';
import { fadedWords } from '../world-daily/summary.js';
import { buildGeo } from '../../daily/geo.js';
import { refLabel } from '../../daily/region-label.js';

const BY = /^(?:narrator|director|code)$/;
const DAY = 1440;

/**
 * The end of a condition set again (spec §2 Holders): the longer remaining time is kept ("until cleared" is longest), and the
 * daily step's event holds (`holds`, `open`) stay. A condition set for the first time ends `minutes` from now (null: never).
 */
function lifetime(old, minutes, now) {
    const end = minutes === null ? null : now + minutes;
    if (!old) return { fadesAt: end };
    if (old.holds?.length) return { fadesAt: end === null ? old.fadesAt : old.fadesAt === null ? end : Math.max(old.fadesAt, end), holds: old.holds, ...(old.open || end === null ? { open: true } : {}) };
    if (old.fadesAt === null || end === null) return { fadesAt: null };
    return { fadesAt: old.fadesAt > now ? Math.max(old.fadesAt, end) : end };
}

// Who wrote it: `event:<id>`, "narrator", "director" or "code".
function readBy(ctx, payload, type) {
    if (typeof payload.by !== 'string' || !(BY.test(payload.by) || LASTING_BY.test(payload.by))) {
        return ctx.fail('INVALID', `${type} needs by: "event:<id>", "narrator", "director" or "code".`);
    }
    return payload.by;
}

function declaredOf(ctx, name) {
    const declared = declaredConditions((query, args) => ctx.query(query, args)).find(entry => entry.name === name);
    if (!declared) ctx.fail('REFUSED', `"${name}" is not one of this world's conditions.`);
    return declared;
}

// The cards name a condition and where it holds in words; `data.key` keeps them as stored.
const wordsGeo = ctx => buildGeo(readWorld((type, args) => ctx.query(type, args)));
const plainName = name => name.replace(/[-_]+/g, ' ');
const said = (ctx, name, ref) => fadedWords(name, ref, wordsGeo(ctx));

/**
 * `chronicle.condition.set { name, scope?, ref, fades?, why, by, told? }` (`told`: refusal.js): the condition is active on `ref`. `fades` is how long it lasts
 * ("10 days", "1 season", "until cleared", null = until cleared; whole days, at least one); left out, the pack's own. `ref` is read as
 * the condition's declared scope (an id, a name or an alias; spec §2 Clearing scope: a place ref on a region condition is refused).
 * Refused with a note when the name is not declared by the pack, the scope is not the declared one, the ref is not a place, route,
 * region or realm of that scope, or setRefusal says so (no date, cleared there today, a full cap, a placeStatus where a protected
 * person lives). Setting one that is active again keeps when it began and the longer end. The `set:` anchors go to the ledger.
 */
function condition(ctx, payload) {
    if (ctx.cause === 'ui') return ctx.fail('REFUSED', 'Conditions are set by the story, not by a click.');
    if (!isRecord(payload)) return ctx.fail('INVALID', 'chronicle.condition.set takes { name, scope?, ref, fades?, why, by }.');
    const by = readBy(ctx, payload, 'chronicle.condition.set');
    const name = typeof payload.name === 'string' ? payload.name.trim() : '';
    const declared = declaredOf(ctx, name);
    if (payload.scope !== undefined && !SCOPES.includes(payload.scope)) return ctx.fail('INVALID', `scope is one of ${SCOPES.join(', ')}.`);
    if (payload.scope !== undefined && payload.scope !== declared.scope) return ctx.fail('REFUSED', `"${name}" is a ${declared.scope} condition, not a ${payload.scope} one.`);
    const query = (type, args) => ctx.query(type, args);
    const geo = hostGeo(query, ctx.carrier);
    const ref = knownRef(query, declared.scope, cleanName(payload.ref), geo);
    if (!ref) return ctx.fail('REFUSED', `"${cleanName(payload.ref)}" is not a ${declared.scope} of this world (a ${declared.scope} condition takes a ${declared.scope}).`);
    const fades = payload.fades === undefined ? declared.fades : payload.fades;
    const minutes = fadeMinutes(fades, tempoOf(typeof ctx.settings === 'function' ? ctx.settings() : ctx.settings));
    if (minutes === undefined) return ctx.fail('INVALID', `fades must be a duration like "10 days" or "1 season", or "until cleared".`);
    const now = clockOf(ctx);
    if (now === null) return ctx.fail('NOT_YET', 'The story has no date yet; a condition waits for one.');
    const chronicle = ctx.draft('chronicle');
    const refusal = setRefusal({ query, chronicle, geo, declared, ref, now, by, told: payload.told === true });
    if (refusal) return ctx.fail('REFUSED', `${refusal[0].toUpperCase()}${refusal.slice(1)}.`);
    const table = chronicle.conditions ?? {};
    const key = conditionKey(name, ref);
    // An entry past its end that settle has not removed yet is gone: setting it again starts it anew (a `set:` anchor, a new `since`).
    const held = table[key];
    const old = held && (held.holds?.length > 0 || !(Number.isInteger(held.fadesAt) && held.fadesAt <= now)) ? held : undefined;
    const why = cleanSummary(typeof payload.why === 'string' ? payload.why : '').slice(0, 200);
    chronicle.conditions = table;
    // Set again over one an earlier reply made: when that reply is deleted only this change is passed over, not the rest of the line (SPEC §2.2 rule d).
    if (held && typeof ctx.ifThere === 'function') ctx.ifThere('chronicle', pointerOf(key));
    chronicle.conditions[key] = { name, scope: declared.scope, ref, since: old?.since ?? now, ...lifetime(old, minutes, now), why, by, rev: revOf(ctx) };
    if (!old) markLedger(chronicle, { day: Math.floor(now / DAY), anchors: [`set:${name}`, `set:${key}`] });
    return { summary: `${old ? 'Still' : 'Now'}: ${said(ctx, name, ref)}${why ? ` (${why})` : ''}.`, narrate: false, data: { key, created: !old } };
}

/**
 * `chronicle.condition.clear { name, ref, why, by }`: the condition ends on `ref`, read as its declared scope (spec §2 Clearing scope:
 * a clear acts at the scope it is held, so a region condition cleared on its region is gone for every place in it). It is not set
 * there again today (the ledger's tomb), and the `cleared:` anchors go to the ledger. One that is not active is left as it is (a
 * note, not a failure); a name the pack does not declare, or a ref of another scope, is refused.
 */
function clear(ctx, payload) {
    if (ctx.cause === 'ui') return ctx.fail('REFUSED', 'Conditions are ended by the story, not by a click.');
    if (!isRecord(payload)) return ctx.fail('INVALID', 'chronicle.condition.clear takes { name, ref, why, by }.');
    readBy(ctx, payload, 'chronicle.condition.clear');
    const name = typeof payload.name === 'string' ? payload.name.trim() : '';
    const declared = declaredOf(ctx, name);
    const given = cleanName(payload.ref);
    const chronicle = ctx.draft('chronicle');
    const table = chronicle.conditions ?? {};
    // A ref read as the scope; an entry kept under a name the map no longer has is still found by its own name.
    const query = (type, args) => ctx.query(type, args);
    const ref = knownRef(query, declared.scope, given, hostGeo(query, ctx.carrier)) ?? Object.values(table).find(entry => entry.name === name && entry.ref.toLowerCase() === given.toLowerCase())?.ref;
    if (!ref) return ctx.fail('REFUSED', `"${given}" is not a ${declared.scope} of this world (a ${declared.scope} condition is cleared on a ${declared.scope}).`);
    const found = table[conditionKey(name, ref)];
    if (!found) {
        // Not active: nothing to end, but the day's tomb still holds (spec §2: a clear at a ref is not undone by a set there the same day), as the daily step's clear does.
        const at = clockOf(ctx);
        // A start condition whose first reply was deleted is out of the table until the next world step puts it back (daily/start-world.js): the `cleared:` anchors end it for good.
        const gone = conditionKey(name, ref);
        const began = slotValue(chronicle.daily)?.began?.[gone];
        const waits = at !== null && began !== undefined && (began.fadesAt === null || began.fadesAt > at);
        if (at !== null) markLedger(chronicle, { day: Math.floor(at / DAY), anchors: waits ? [`cleared:${name}`, `cleared:${gone}`] : [], tombKeys: [gone] });
        return { summary: `${plainName(name)} is not active on ${refLabel(wordsGeo(ctx), ref)}.`, narrate: false, data: { key: null } };
    }
    const key = conditionKey(found.name, found.ref);
    // An older reply's condition may be gone when this replays after a delete: the removal is marked ctx.ifThere (SPEC §2.2).
    if (typeof ctx.ifThere === 'function') ctx.ifThere('chronicle', pointerOf(key));
    delete chronicle.conditions[key];
    const now = clockOf(ctx);
    if (now !== null) markLedger(chronicle, { day: Math.floor(now / DAY), anchors: [`cleared:${name}`, `cleared:${key}`], tombKeys: [key] });
    return { summary: `Ended: ${said(ctx, found.name, found.ref)}.`, narrate: false, data: { key } };
}

/** The commands, each tagged with the feature (Story Block refuses it while it is off). */
export const conditionCommands = {
    'chronicle.condition.set': Object.assign(condition, { feature: WORLD_EVENTS_FEATURE }),
    'chronicle.condition.clear': Object.assign(clear, { feature: WORLD_EVENTS_FEATURE }),
};
