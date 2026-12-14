// Checks the shape of the people domain's slice and of the view a mirror sends: version, order equals the keys, plain JSON, no positional records,
// record keys that follow NPC State's own id rule (`npc_` + a name slug, as makeNpcId makes them), safe as JSON-pointer segments,
// portraits that are file references only ({ path, type, hash }, never image bytes) and a socialGraph whose keys are pointer-safe and whose edge ids are people ids.
// Also the keys the dossier writer does not own: `condition` (validate-condition.js), `bonds` (the meters, keyed by the same npc_ ids; their inner shape is NPC State's to check, but for the reply window, which a replay can build) and the
// scan marker `scan` ([lastSid, swipeKey, since]: the last reply NPC State read and the replies since).

import { PERSON_FIELDS } from './person-fields.js';
import { soundWindow } from '../meters/npc-meters-config-parts/reply-window.js';
import { conditionStoreProblems, skillGainProblems } from './validate-condition.js';

const isObject = value => Boolean(value) && typeof value === 'object' && !Array.isArray(value);
const LISTS = ['candidates', 'dismissed', 'userDismissedGroups'];
const MAPS = ['npcs', 'socialGraph', 'portraitAssets'];

// Delta's ids: `npc_` then letters, digits, `-` and `_` (slug, `_2` suffix, imports); never a pointer or prototype character.
const PEOPLE_ID = /^npc_[\p{L}\p{N}_-]{1,100}$/u;
const isPeopleId = id => typeof id === 'string' && PEOPLE_ID.test(id);

const SAFE_KEY = /^[^/~]+$/;
const RESERVED = new Set(['__proto__', 'constructor', 'prototype']);
const IMAGE_BYTES = /^data:[^,]{0,100};base64,/i;
const fileRef = value => isObject(value) && typeof value.path === 'string' && value.path !== '' && !IMAGE_BYTES.test(value.path) && typeof value.type === 'string' && typeof value.hash === 'string' && !('dataUrl' in value);

// The two walks below remember a frozen branch they found sound (a stored state's branches are deep-frozen, so what they hold never changes), by
// object, with its height: a replay step then looks only through the records it changed. A remembered answer is used only where the walk would
// not reach its depth cut (depth + height <= 40), so the answer is always the one the full walk gives.
const MAX_DEPTH = 40;
const imageFree = new WeakMap();
const plainSound = new WeakMap();
const leaf = ok => ({ ok, height: 0, sure: true });
const CUT = Object.freeze({ ok: false, height: 0, sure: false });
// A list's items by index, its holes passed over, as some() and every() read them.
const itemsOf = list => { const items = []; for (let i = 0; i < list.length; i++) if (i in list) items.push(list[i]); return items; };

// Whether any string in `value` is image bytes (a data URL) or any key is `dataUrl`.
const hasImageBytes = value => !imagesAbsent(value, 0).ok;
function imagesAbsent(value, depth) {
    if (depth > MAX_DEPTH) return { ok: true, height: 0, sure: false };
    if (typeof value === 'string') return leaf(!IMAGE_BYTES.test(value));
    if (!Array.isArray(value) && !isObject(value)) return leaf(true);
    const known = imageFree.get(value);
    if (known !== undefined && depth + known <= MAX_DEPTH) return { ok: true, height: known, sure: true };
    let height = 0;
    let sure = Object.isFrozen(value);
    for (const [key, item] of Array.isArray(value) ? itemsOf(value).map(item => [null, item]) : Object.entries(value)) {
        if (key === 'dataUrl' && item !== undefined && item !== '') return CUT;
        const inner = imagesAbsent(item, depth + 1);
        if (!inner.ok) return CUT;
        height = Math.max(height, inner.height + 1);
        sure &&= inner.sure;
    }
    if (sure) imageFree.set(value, height);
    return { ok: true, height, sure };
}

// The sentences about socialGraph: keys safe as pointer segments, and the ids of its edges (aId, bId) and open slots (ownerId) people ids.
function graphProblems(graph) {
    if (!isObject(graph)) return [];
    const errors = [];
    if (Object.keys(graph).some(key => !SAFE_KEY.test(key) || RESERVED.has(key))) errors.push('The people socialGraph has a key that is not safe to store.');
    const ids = [];
    for (const edge of Array.isArray(graph.edges) ? graph.edges : []) if (isObject(edge)) ids.push(edge.aId, edge.bId);
    for (const slot of Array.isArray(graph.unresolved) ? graph.unresolved : []) if (isObject(slot)) ids.push(slot.ownerId);
    if (ids.some(id => id !== undefined && id !== null && id !== '' && !isPeopleId(id))) errors.push('The people socialGraph names someone who is not an NPC id (npc_ and a name).');
    return errors;
}

// The sentences about `bonds` and `scan`.
function ownProblems(slice) {
    const errors = [];
    const bonds = slice.bonds;
    if (bonds !== undefined) {
        if (!isObject(bonds) || !isObject(bonds.npcs)) errors.push('The people bonds are not a map with npcs.');
        else {
            if (Object.keys(bonds).some(key => !SAFE_KEY.test(key) || RESERVED.has(key))) errors.push('The people bonds have a key that is not safe to store.');
            if (Object.keys(bonds.npcs).some(id => !isPeopleId(id))) errors.push('A bond is keyed by something that is not an NPC id (npc_ and a name).');
            if (Object.values(bonds.npcs).some(record => !isObject(record))) errors.push('A bond is not an object.');
            if (Object.values(bonds.npcs).some(record => record?.turn !== undefined && !soundWindow(record.turn))) errors.push('A bond has an unusable reply window.');
        }
    }
    const scan = slice.scan;   // stored as the array [lastSid, swipeKey, since]: a change of it replaces the whole marker, never one leaf (REPLAY.md "Deferred domains")
    if (scan !== undefined && (!Array.isArray(scan) || scan.length !== 3 || typeof scan[0] !== 'string' || !scan[0] || typeof scan[1] !== 'string'
        || !Number.isInteger(scan[2]) || scan[2] < 0)) errors.push('The people scan marker is not [lastSid, swipeKey, since].');
    return errors;
}

const plain = value => plainIn(value, 0).ok;
function plainIn(value, depth) {
    if (depth > MAX_DEPTH) return CUT;
    if (value === null || typeof value === 'string' || typeof value === 'boolean') return leaf(true);
    if (typeof value === 'number') return leaf(Number.isFinite(value));
    if (!Array.isArray(value) && (!isObject(value) || Object.getPrototypeOf(value) !== Object.prototype)) return CUT;
    const known = plainSound.get(value);
    if (known !== undefined && depth + known <= MAX_DEPTH) return { ok: true, height: known, sure: true };
    let height = 0;
    let sure = Object.isFrozen(value);
    for (const item of Array.isArray(value) ? itemsOf(value) : Object.values(value)) {
        const inner = plainIn(item, depth + 1);
        if (!inner.ok) return CUT;
        height = Math.max(height, inner.height + 1);
        sure &&= inner.sure;
    }
    if (sure) plainSound.set(value, height);
    return { ok: true, height, sure };
}

/** The problems with a people slice, as a list of sentences (empty when it is sound). */
export function validatePeople(slice) {
    if (!isObject(slice)) return ['The people domain is not an object.'];
    const errors = [];
    if (slice.v !== 1) errors.push('The people domain has an unknown version.');
    if (!Array.isArray(slice.order) || slice.order.some(id => !isPeopleId(id))) errors.push('The people order is not a list of NPC ids (npc_ and a name).');
    for (const key of MAPS) if (slice[key] !== undefined && !isObject(slice[key])) errors.push(`The people ${key} is not a map.`);
    for (const key of LISTS) if (slice[key] !== undefined && !Array.isArray(slice[key])) errors.push(`The people ${key} is not a list.`);
    if (slice.turn !== undefined && !Number.isInteger(slice.turn)) errors.push('The people turn is not a whole number.');
    if (slice.refreshMarks !== undefined && typeof slice.refreshMarks !== 'string') errors.push('The people refresh counts are not one string.');
    if (isObject(slice.portraitAssets) && Object.keys(slice.portraitAssets).some(id => !isPeopleId(id))) errors.push('A portrait is keyed by something that is not an NPC id.');
    if (isObject(slice.portraitAssets) && Object.values(slice.portraitAssets).some(record => !fileRef(record))) errors.push('A portrait is not a file reference ({ path, type, hash }); image bytes are never stored.');
    if (hasImageBytes(slice)) errors.push('The people domain holds image bytes (a data URL); portraits are kept as files.');
    errors.push(...graphProblems(slice.socialGraph));
    errors.push(...ownProblems(slice));
    errors.push(...conditionStoreProblems(slice.condition), ...skillGainProblems(slice.skillGain));
    if (isObject(slice.npcs) && Object.keys(slice.npcs).some(id => !isPeopleId(id))) errors.push('A people record is keyed by something that is not an NPC id (npc_ and a name).');
    if (isObject(slice.npcs) && Array.isArray(slice.order)) {
        const keys = Object.keys(slice.npcs);
        if (new Set(slice.order).size !== slice.order.length || slice.order.length !== keys.length || slice.order.some(id => !Object.hasOwn(slice.npcs, id))) {
            errors.push('The people order does not match the people records.');
        }
        if (keys.some(id => !isObject(slice.npcs[id]))) errors.push('A people record is not an object (records are keyed by id, never by position).');
        const stray = keys.flatMap(id => isObject(slice.npcs[id]) ? Object.keys(slice.npcs[id]).filter(field => !PERSON_FIELDS.has(field)).map(field => `${id}.${field}`) : []);
        if (stray.length) errors.push(`A people record has a field that is not part of a person (${stray.slice(0, 3).join(', ')}).`);
    }
    if (!plain(slice)) errors.push('The people domain holds something that is not plain JSON.');
    return errors;
}

/** Whether `value` is a sound people view (the shape `people.write` takes). */
export const isPeopleView = value => validatePeople(value).length === 0;
