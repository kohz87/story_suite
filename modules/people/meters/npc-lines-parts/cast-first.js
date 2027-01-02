// A line about a pack person before their dossier was made (SFF4 #1). The dossier of a pack person is made from their pack entry after the reply that met
// them (runtime-cast-sync.js), so a `~ npc` line written in that reply, or in the next one, found no record and was refused, and its Level, abilities,
// keepsakes, goal and meters were lost. In lines mode, a line that names a pack person who is met, or whom this reply's own scene has present (the story
// named them), now makes that dossier inside the reply's own step, from the same entry and by the same rule (applyCastEntry), and their first meter entry as
// the meeting would (../npc-meters-parts/cast-bond.js); the line then applies to it. An unmet person the scene does not have stays unknown, as before.
// Everything is read from the reply's own state and queries, so a swipe, a Re-read and a replay make the same dossier.
import { labelKey } from '../../dossier/cast-dossier-parts/shared-text.js';
import { NPC_DOMAIN } from '../npc-meters-config.js';
import { makeNpcId } from '../../core/core-identity.js';
import { normalizeNpcRecord } from '../../core/core.js';
import { applyCastEntry, normalizeCast } from '../../dossier/cast-dossier.js';
import { CAST_QUERY } from '../npc-meters-slice.js';
import { seedCastBond } from '../npc-meters-parts/cast-bond.js';
import { stubRecord } from './derived.js';
import { castAgeDates, replyClock } from '../../dossier/cast-dossier-parts/age-dates.js';
import { withStoryDateMemo } from '../../calendar/calendar.js';
import { personNamed } from './names.js';
import { knownPerson } from './stub.js';

const PEOPLE_ID = /^npc_[\p{L}\p{N}_-]{1,100}$/u;
const WORLD_EVENTS = 'story-director.world-events';
const ask = (ctx, name, args = {}) => { try { return ctx.query(name, args); } catch { return null; } };
const placeKey = value => String(value ?? '').trim().replace(/\s+/g, ' ').toLowerCase();

// A pack place's name for its id, slug, name or alias ('' when no enabled pack has it), as the dossier's starting place (the adapter's placeName, on ctx).
function placeNameOf(ctx, ref) {
    const wanted = placeKey(ref);
    if (!wanted) return '';
    const places = ask(ctx, 'packs.content', { kind: 'places' });
    for (const place of Array.isArray(places) ? places : []) {
        if (!place || typeof place.name !== 'string' || !place.name.trim()) continue;
        const slug = typeof place.id === 'string' ? place.id.slice(place.id.lastIndexOf('/') + 1) : place.slug;
        if ([place.name, slug, ...(Array.isArray(place.aliases) ? place.aliases : [])].some(word => placeKey(word) === wanted)) return place.name.trim();
    }
    return '';
}

// The pack people met or present in this reply's scene who have no dossier yet and were not removed by the reader: { people, rows } (rows: name, aliases and
// role as a listed person has them, by `cast:<n>`). `named` (a `+ npc` line's name, LF4-1): also the unmet person that is exactly their full name or alias,
// wherever they are (the line names them off-scene; their dossier's place is their own).
function packCast(ctx, named = '', back = false) {
    const answer = ask(ctx, CAST_QUERY, { present: true, ...(named ? { named } : {}) });
    if (!Array.isArray(answer)) return { people: [], rows: {} };
    const inScene = named ? new Set((ask(ctx, CAST_QUERY, { present: true }) ?? []).map(raw => raw?.key)) : null;
    const here = ask(ctx, 'scene.place', {});
    const where = typeof here?.name === 'string' ? here.name : '';
    const records = Object.values(ctx.read('people')?.npcs ?? {});
    const listed = new Set(records.flatMap(record => [record?.name, ...(Array.isArray(record?.aliases) ? record.aliases : [])]).map(labelKey).filter(Boolean));
    const made = new Set(records.map(record => record?.castFrom?.key).filter(Boolean));   // (a dossier from the pack the reader renamed is still hers)
    // One not met yet is met here and now (the reply's scene): the dossier's place is this one, as the meeting at the end of the reply records it.
    const metAt = raw => (inScene && !inScene.has(raw.key) ? String(raw.where ?? '') : where);
    const people = normalizeCast(answer.map(raw => (raw && typeof raw === 'object' && !raw.met ? { ...raw, met: { on: null, where: metAt(raw) } } : raw)))
        .filter(person => person.alive && person.entry && !made.has(person.key) && !listed.has(labelKey(person.entry.name || person.name)) && (back || !dismissed(ctx, person)));
    const rows = {};
    people.forEach((person, at) => {
        rows[`cast:${at}`] = { name: person.entry.name || person.name, aliases: [person.name, ...person.aliases, ...(person.entry.aliases ?? [])], role: person.entry.role };
    });
    return { people, rows };
}

// The pack person a name is, with their entry, or null. Found as a listed person is (./names.js, F50): the exact name or alias, else the ONE person a first
// name, surname or role fits, the people with a dossier counted in that "one" (a short form that also fits one of them is nobody: the line is refused).
function castPersonNamed(ctx, name, named = false, back = false) {
    if (!labelKey(name)) return null;
    const { people, rows } = packCast(ctx, named ? name : '', back);
    const found = personNamed({ ...(ctx.read('people')?.npcs ?? {}), ...rows }, name);
    return found?.key.startsWith('cast:') ? people[Number(found.key.slice(5))] : null;
}

// Whether the reader removed this person's dossier before (their name is in the people's dismissed groups).
function dismissed(ctx, person) {
    const labels = new Set([person.name, person.entry.name, ...person.aliases].map(labelKey).filter(Boolean));
    const groups = ctx.read('people')?.userDismissedGroups;
    return (Array.isArray(groups) ? groups : []).some(group => (Array.isArray(group?.labels) ? group.labels : []).some(label => labels.has(labelKey(label))));
}

/**
 * The record a first meeting makes for pack person `person` (their entry through applyCastEntry, on a stub under `id` and `name` with the base meters `base`),
 * read from the reply's own queries; null without an entry. `aged`: the reply has the `ageAnchor` mark; `packForms`: false for a reply without the
 * `packForms` mark (its pack forms are made as before: no body, no look version).
 */
export function packRecord(ctx, person, { id, name, base, stamp = 1, aged = false, packForms = true }) {
    const packs = ask(ctx, 'packs.list', {});
    const packName = String((Array.isArray(packs) ? packs : []).find(pack => pack?.id === person.pack)?.name ?? '').trim();
    // Under the mark, dated by this reply alone (a Re-read takes nothing from the head's clock). Without it, dated exactly as 0.1.8 did.
    const query = (asked, args) => ctx.query(asked, args);
    return withStoryDateMemo(() => {
        const filled = applyCastEntry(stubRecord({ name, role: '', look: '' }, id, base, stamp), person, {
            packName, gated: ctx.feature?.(WORLD_EVENTS) === true, placeName: ref => placeNameOf(ctx, ref), ageDates: aged ? castAgeDates(query) : null, packForms,
        });
        // (the normalizer drops the stub's empty change-stamps container; it is put back so the person's later lines move their last change, as a stub's do)
        return filled ? normalizeNpcRecord(filled) : null;
    }, aged ? replyClock(query) : { unmarkedReply: true });
}

/**
 * `tools`: { baseline() → the base relationship values, bond(ctx, slice, who, person) → makes the first meter entry }. → (ctx, name) → the new dossier's
 * `{ id, name }`, or null when the name is no pack person met or present here (the line is then refused as before). `{ entry }`: the key of the only meter
 * entry the name found; the dossier is made only when that entry is the pack person's. `{ named }` (a `+ npc` line, LF4-1): an unmet pack person off-scene
 * whose full name or alias the line writes exactly counts too; `{ back }`: also one the reader removed. `.fits(ctx, name)` (below).
 */
export function createCastFirst({ baseline, bond }) {
    // (`packForms`: a line's reply has the mark; outside a capture, the forms as made now. `npcRoom`: given by a reply's own step only)
    function castFirst(ctx, name, { entry = null, named = false, back = false, aged = ctx.carrier?.rules?.includes('ageAnchor') === true, packForms = !ctx.carrier || ctx.carrier.rules?.includes('packForms') === true, npcRoom } = {}) {
        const person = castPersonNamed(ctx, name, named, back);
        if (!person || (!back && dismissed(ctx, person))) return null;
        const people = ctx.read('people');
        const bonds = ctx.read(NPC_DOMAIN)?.npcs ?? {};
        const taken = [...Object.keys(people?.npcs ?? {}), ...Object.keys(bonds)];
        const shown = person.entry.name || person.name;
        // The step after the meeting reply (npc.tick) may have made her meter entry already, before the runtime made the dossier: the dossier takes its id.
        const own = Object.keys(bonds).find(key => labelKey(bonds[key]?.name) === labelKey(shown) && !Object.hasOwn(people?.npcs ?? {}, key));
        // A line that found only a meter entry (`entry`, its key) goes on with it unless that entry is hers.
        if (entry && own !== entry) return null;
        const id = own ?? makeNpcId(shown, taken);
        if (!PEOPLE_ID.test(id)) return null;
        // The reply's place: a line's carrier, else the reply a step after the lines is stored on (ctx.reply, NPCPRESENT's `npc.arrive`).
        const at = Number.isInteger(ctx.carrier?.index) ? ctx.carrier.index : ctx.reply?.index;
        const stamp = Number.isInteger(at) ? at + 1 : 1;
        const record = packRecord(ctx, person, { id, name: shown, base: baseline(), stamp, aged, packForms });
        if (!record) return null;
        ctx.call('people.stub', { id, record: record.fieldChangeMessages ? record : { ...record, fieldChangeMessages: {} } });
        bond(ctx, ctx.draft(NPC_DOMAIN), { key: id, name: shown }, person, npcRoom);
        return { id, name: shown };
    }
    // Whether a pack person with no dossier yet is also fit by `name` (by name, alias, first name, surname or role): a short form that found one listed
    // person is then two people, so nobody (./stub.js).
    castFirst.fits = (ctx, name) => Object.values(packCast(ctx).rows).some(row => personNamed({ row }, name) !== null);
    return castFirst;
}

/**
 * The person `name` is for a line that names someone (S2PA B1: `~ memory`, `~ reveal` and a tie's `with:`): the listed person (./stub.js knownPerson), else
 * the pack person met or present here whose dossier `castFirst` makes now, as a `~ npc` line would (a short form that also fits such a pack person is
 * nobody, as there). → { key, record? } or null (the line is then refused as before).
 */
export function knownOrCast(ctx, name, castFirst, personId = null) {
    const held = personId ? ctx.read('people')?.npcs?.[personId] : null;   // (the dossier the line was settled on: ./which.js)
    if (held) return { key: personId, record: held };
    let found = knownPerson(ctx, name);
    const exact = found?.record && [found.record.name, ...(Array.isArray(found.record.aliases) ? found.record.aliases : [])].map(labelKey).includes(labelKey(name));
    if (found?.record && !exact && typeof castFirst?.fits === 'function' && castFirst.fits(ctx, name)) found = null;
    if (found?.record || typeof castFirst !== 'function') return found;
    const made = castFirst(ctx, name, { entry: found?.key ?? null });
    return made ? { key: made.id, record: { name: made.name } } : found;
}
