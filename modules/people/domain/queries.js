// The reader's questions about the people domain, answered from the stored slice alone (pure over the state, so a swipe, a delete, a rewind or a reload
// answers what the head holds): `people.list` (one row per stored person), `people.dossier` (one person's stored fields plus their meters),
// `people.travelling` (who is travelling with the reader, ../travel/), `people.ties` (the social graph's edges between stored people, with the story's tie lines) and `people.secretOwners` (whose dossier holds a secret of that title).
// Definitions: here = the record's `present` flag (NPC State sets it from the reply) or the same state's scene listing them (then no old place is shown); dormant = the reader's "Dormant after" (default 30) or more replies (the slice's `turn` minus the record's
// `lastSeenTurn`) unseen, never for someone present, followed, travelling with the reader, deceased or without a `lastSeenTurn` (decision 36.12; the party is excluded by the caller).
// A portrait is the file path of its file reference (the picture of the form they are in now, when that form has one), when that is a safe URL (a path on the page's own server, or https); never image bytes.

import { castLinksNamed, metCastNames } from '../dossier/cast-dossier-parts/cast-links.js';
import { formPortraitOf } from '../portrait/form-portraits.js';
import { skillRowsOf } from './skill.js';
import { edgesWithTies, tieLines } from './ties.js';
import { TRAVELLING_QUERY, travellingQuery } from '../travel/travelling-query.js';

const isObject = value => Boolean(value) && typeof value === 'object' && !Array.isArray(value);
const text = value => (typeof value === 'string' && value.trim() ? value.trim() : null);
const clone = value => JSON.parse(JSON.stringify(value));
const DORMANT_AFTER = 30;
const AXES = ['trust', 'affection', 'desire', 'tension'];
// What a dossier answer never carries (NPC State's own rule: hidden notes and never-prompt settings do not leave the dossier): the `secrets` list (titles, text and event wording of hidden notes: a locked note must stay hidden; a stored rule keeps its `at` since SOAKPEOPLE F47, see people/view-parts/volatile.js stripVolatile), and these fields.
const HIDDEN_FIELDS = ['portraitPromptPositive', 'portraitPromptNegative', 'portraitPromptReplace', 'portraitSeed', 'meterSetup', 'castFrom', 'figurePortrait', 'figurePortraitRemoved', 'formPortraits'];

// A file path that is safe as an image URL, as NPC State's safeImageUrl judges one: a path on the page's own server (relative or from the root; never `//host`,
// a bare ?query or #hash, a backslash or a control character) or https. Any other scheme is refused.
function safeUrl(value) {
    const url = text(value);
    if (!url || /[\u0000-\u001f\u007f\\]/.test(url) || /^[?#]/.test(url) || url.startsWith('//')) return null;
    if (/^[a-z][a-z0-9+.-]*:/i.test(url)) return /^https:\/\/[^/\s]+/i.test(url) ? url : null;
    return url;
}

function portraitOf(slice, id, record) {
    const ref = formPortraitOf(record) ?? (isObject(slice.portraitAssets) && isObject(slice.portraitAssets[id]) ? slice.portraitAssets[id] : (isObject(record.portrait) ? record.portrait : null));
    return ref ? safeUrl(ref.path) : null;
}

// The four meters of a person: the bonds entry's, else the record's own relationship numbers, else null.
function metersOf(bond, record) {
    const source = [bond?.meters, record.relationship].find(item => isObject(item) && AXES.some(axis => Number.isFinite(Number(item[axis]))));
    return source ? Object.fromEntries(AXES.map(axis => [axis, Number.isFinite(Number(source[axis])) ? Number(source[axis]) : 0])) : null;
}

const active = (slice, id) => isObject(slice.npcs?.[id]);
const ids = slice => (Array.isArray(slice?.order) ? slice.order.filter(id => active(slice, id)) : []);

function dormantOf(slice, record, after = DORMANT_AFTER, here = record.present === true) {
    if (here || record.followed === true || record.withYou === true || record.lifeState === 'deceased') return false;
    return Number.isInteger(record.lastSeenTurn) && Number.isInteger(slice.turn) && slice.turn - record.lastSeenTurn >= after;
}

// The reader's "Dormant after" (SOAKPEOPLE F45): `args.dormantAfter`, else NPC State's setting (npc.dormantAfter), else 30; held to the setting's 10-999.
function dormantLimit(args, tools) {
    let asked = args?.dormantAfter;
    if (asked === undefined) { try { asked = tools?.hasQuery?.('npc.dormantAfter') ? tools.query('npc.dormantAfter', {}) : undefined; } catch { asked = undefined; } }
    const value = Math.round(Number(asked));
    return Number.isFinite(value) && asked !== null && asked !== undefined ? Math.max(10, Math.min(999, value)) : DORMANT_AFTER;
}

// The names the same state's scene lists (`scene.present`), lowercased, or null when there is no scene to ask.
function sceneNames(tools) {
    try {
        const list = tools?.hasQuery?.('scene.present') ? tools.query('scene.present', {}) : null;
        return Array.isArray(list) ? new Set(list.filter(name => typeof name === 'string').map(name => name.trim().toLowerCase())) : null;
    } catch { return null; }
}
// SOAKPEOPLE F7: someone the scene lists is here (the dead never), whatever NPC State's stored flag says yet; their old "away" place is not shown while they are.
const inScene = (record, names) => Boolean(names) && record.lifeState !== 'deceased'
    && [record.name, ...(Array.isArray(record.aliases) ? record.aliases : [])].some(label => typeof label === 'string' && names.has(label.trim().toLowerCase()));

// S2PA B11: a status that still is the pack's own words (`castFrom.first.status`) is what they were doing before they were met, not what they do now.
const packStatus = record => typeof record?.status === 'string' && typeof record?.castFrom?.first?.status === 'string' && record.status === record.castFrom.first.status;

function rowOf(slice, id, after, names = null) {
    const record = slice.npcs[id];
    const bond = slice.bonds?.npcs?.[id];
    const here = record.present === true || inScene(record, names);
    return {
        id, name: String(record.name ?? ''), aliases: Array.isArray(record.aliases) ? record.aliases.filter(item => typeof item === 'string') : [],
        role: text(record.role), mood: text(record.mood), location: inScene(record, names) ? null : text(record.location), status: packStatus(record) ? null : text(record.status), condition: text(record.condition),
        present: here, followed: record.followed === true, withYou: record.withYou === true,
        lifeState: text(record.lifeState), lifeStateCertainty: text(record.lifeStateCertainty), lifeStateReason: text(record.lifeStateReason),
        lastSeenTurn: Number.isInteger(record.lastSeenTurn) ? record.lastSeenTurn : null, dormant: dormantOf(slice, record, after, here),
        meters: metersOf(bond, record), portrait: portraitOf(slice, id, record),
    };
}

// The person a name, alias or id names, among the active ones (case-insensitive, exact); null when nobody or when two people share it.
function find(slice, args) {
    const wanted = String(args?.id ?? args?.name ?? '').trim().toLowerCase();
    if (!wanted) return null;
    const hits = ids(slice).filter(id => id.toLowerCase() === wanted || String(slice.npcs[id].name ?? '').trim().toLowerCase() === wanted
        || (Array.isArray(slice.npcs[id].aliases) && slice.npcs[id].aliases.some(alias => String(alias).trim().toLowerCase() === wanted)));
    return hits.length === 1 ? hits[0] : null;
}

/** The read queries of the people domain named `domain`; each answers null when the chat has no people slice. */
export function peopleQueries(domain) {
    const slice = state => (isObject(state?.domains?.[domain]) && isObject(state.domains[domain].npcs) ? state.domains[domain] : null);
    return {
        // [row] in dossier order: { id, name, aliases, role, mood, location, status, condition, present, followed, withYou, lifeState, lifeStateCertainty, lifeStateReason,
        // lastSeenTurn, dormant, meters | null, portrait | null }.
        'people.list': (state, args, tools) => {
            const people = slice(state);
            if (!people) return null;
            const after = dormantLimit(args, tools);
            const names = sceneNames(tools);
            return ids(people).map(id => rowOf(people, id, after, names));
        },
        // [{ id, name, aliases, present }] of everyone travelling with the reader, those present first (../travel/travelling-rows.js).
        [TRAVELLING_QUERY]: travellingQuery,
        // { id, ...the stored dossier fields (the portrait file is `portrait` below; `secrets` are left out as in npc.dossier; never-prompt settings too), meters?, stages?, unlocked?, recent?, portrait } of the person { id | name } names, or null.
        'people.dossier': (state, args, tools) => {
            const people = slice(state);
            const id = people ? find(people, args) : null;
            if (!id) return null;
            const { portrait: _file, ...record } = clone(people.npcs[id]);
            if (inScene(record, sceneNames(tools))) delete record.location;   // (F7: here now, so no old "away" place)
            if (packStatus(record)) delete record.status;   // (S2PA B11: the pack's "before the meeting" status)
            for (const field of HIDDEN_FIELDS) delete record[field];
            const bond = people.bonds?.npcs?.[id];
            delete record.secrets;
            const meters = metersOf(bond, record);
            // A pack tie or key relationship to someone met after this person is named once they are (cast-links.js; derived, never stored).
            const linked = castLinksNamed(people.npcs[id], metCastNames(ids(people).map(other => people.npcs[other]))).keyRelationships;
            if (linked.length) record.keyRelationships = [...(Array.isArray(record.keyRelationships) ? record.keyRelationships : []), ...linked];
            // The story's `~ tie` lines too (./ties.js, derived): someone a key relationship line already names keeps that line.
            const tied = tieLines(people, ids(people), id, Array.isArray(record.keyRelationships) ? record.keyRelationships : []);
            if (tied.length) record.keyRelationships = [...(Array.isArray(record.keyRelationships) ? record.keyRelationships : []), ...tied];
            return {
                ...record, id, ...(meters ? { relationship: meters } : {}),
                ...(isObject(bond?.meters) ? { meters: bond.meters } : {}), ...(isObject(bond?.stages) ? { stages: clone(bond.stages) } : {}),
                ...(Array.isArray(bond?.unlocked) ? { unlocked: clone(bond.unlocked) } : {}), ...(Array.isArray(bond?.recent) ? { recent: clone(bond.recent) } : {}),
                portrait: portraitOf(people, id, people.npcs[id]),
                // What practice added, apart from `abilities` (the editor saves those rows back as the base): each ability's rank and progress as a roll reads them.
                ...(skillRowsOf(people, id, people.npcs[id]).length ? { abilitySkills: skillRowsOf(people, id, people.npcs[id]) } : {}),
            };
        },
        // [{ aId, bId, aToB, bToA }] of the social graph's edges whose two ends are stored, active people, with the story's `~ tie` lines joined in (./ties.js).
        'people.ties': state => {
            const people = slice(state);
            if (!people) return null;
            const edges = Array.isArray(people.socialGraph?.edges) ? people.socialGraph.edges : [];
            const graph = edges.filter(edge => isObject(edge) && active(people, edge.aId) && active(people, edge.bId))
                .map(edge => ({ aId: edge.aId, bId: edge.bId, aToB: String(edge.aToB ?? ''), bToA: String(edge.bToA ?? '') }));
            return edgesWithTies(graph, people, ids(people));
        },
        // { [lowercase secret title or id]: { id, name } }: whose dossier holds each OPENED secret (a locked note's title is never a key).
        'people.secretOwners': state => {
            const people = slice(state);
            if (!people) return null;
            const out = {};
            for (const id of ids(people)) {
                const unlocked = Array.isArray(people.bonds?.npcs?.[id]?.unlocked) ? people.bonds.npcs[id].unlocked : [];
                for (const secret of Array.isArray(people.npcs[id].secrets) ? people.npcs[id].secrets : []) {
                    if (!isObject(secret) || !unlocked.includes(secret.id)) continue;
                    for (const key of [secret?.title, secret?.id]) {
                        const label = text(key)?.toLowerCase();
                        if (label && !Object.hasOwn(out, label)) out[label] = { id, name: String(people.npcs[id].name ?? '') };
                    }
                }
            }
            return out;
        },
    };
}
