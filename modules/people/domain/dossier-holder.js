// The people domain's keyed holder `npcs` (replay rule i, core/ops/holders.js): a person's dossier as a replay remakes it when the
// reply that made it was deleted and a later story line still writes under it. Read from the chat alone, never the settings or the
// installed packs, so a reload makes what the delete made: the name is the one a saved receipt of the block's own story line starts
// with (a receipt's summary is never trimmed, its data is) and must give the person's id; a pack person is known by the chat's cast
// (the `cast` domain: name, aliases, which entry). The pack's profile is in neither, so it is not remade: the record is what a
// `+ npc` line with only a name makes, and a later reply's `npc.refill` step fills a pack person's from the pack
// (meters/npc-lines-parts/cast-refill.js). That step's receipt starts with the name too, so it names them as a story line does.
import { slugify } from '../core/core-identity-parts/ids.js';
import { labelKey } from '../dossier/cast-dossier-parts/shared-text.js';
import { stubRecord } from '../meters/npc-lines-parts/derived.js';

const isObject = value => Boolean(value) && typeof value === 'object' && !Array.isArray(value);
const list = value => (Array.isArray(value) ? value : []);
const ZERO = Object.freeze({ trust: 0, affection: 0, desire: 0, tension: 0 });

// The ids' name parts a key may stand for: as written, and without a namesake's number (`_2`).
const slugsOf = key => { const slug = key.replace(/^npc_/, ''); return [slug, slug.replace(/_\d+$/, '')]; };

// The name an NPC State story line's receipt starts with ("Name: …", "Name died.") that gives the id `key`, or ''.
function namedBy(key, receipts) {
    const slugs = slugsOf(key);
    for (const receipt of list(receipts)) {
        const names = String(receipt?.type).startsWith('capture.') || receipt?.type === 'npc.refill';
        if (receipt?.module !== 'npc-state-delta' || !names || typeof receipt.summary !== 'string') continue;
        const text = receipt.summary;
        const ends = [...text.matchAll(/:| died\.$/g)].map(match => match.index);
        const name = ends.map(end => text.slice(0, end).trim()).find(part => part && slugs.includes(slugify(part)));
        if (name) return name;
    }
    return '';
}

// The one person of the chat's cast with that name: { key, pack, id, aliases }, or null.
function castPerson(name, state) {
    const people = state?.domains?.cast?.people;
    const found = Object.entries(isObject(people) ? people : {}).filter(([, person]) => labelKey(person?.name) === labelKey(name));
    if (found.length !== 1) return null;
    const [key, person] = found[0];
    return { key, pack: person.pack, id: person.eid, aliases: list(person.aliases).filter(alias => typeof alias === 'string') };
}

/** The dossier replay remakes for person `key` from the people slice and the state before the block and the block's receipts, or null. */
export function remakeDossier(key, slice, { state = null, receipts = [] } = {}) {
    const name = namedBy(key, receipts);
    if (!name) return null;
    const asked = labelKey(name);
    // Someone else answers to the name now, or the reader removed this person: nobody is remade.
    if (Object.values(isObject(slice?.npcs) ? slice.npcs : {}).some(one => [one?.name, ...list(one?.aliases)].some(label => labelKey(label) === asked))) return null;
    if (list(slice?.userDismissedGroups).some(group => list(group?.labels).some(label => labelKey(label) === asked))) return null;
    const record = stubRecord({ name, role: '', look: '' }, key, { ...ZERO }, 1);
    const cast = castPerson(name, state);
    if (!cast) return record;
    const { aliases, ...from } = cast;
    return { ...record, aliases: aliases.filter(alias => labelKey(alias) !== asked), castFrom: from };
}
