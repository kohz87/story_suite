// World events on the host: learned secrets as anchors (switch story-director.world-events; spec v0.14.4 §3, ruling 32). After a reply's
// lines (and after its daily step, so the anchor holds only from the next message or day on), each pack secret NPC State has opened —
// a note in a dossier made from the pack (`castFrom.id`) whose id is in the person's `unlocked` list, matched to the pack secret by its
// id or its text — is recorded in the ledger as `learned:<cast id>/<secret id>` on today, with `fact:<writes_fact>` when the secret
// writes one (the first secret to write a fact writes it; later ones change nothing). The ledger is a slot on the reply, so a swipe,
// a delete, an edit or a rewind of the reveal takes it back. `learned:lore/<entry id>` has no source yet (nothing learns lore; a hidden
// entry whose gate holds is opened for the narrator by lore-open.js, which is not learning it).

import { ownersOf } from '../../../people/meters/npc-meters-parts/owners.js';
import { normalizeSecrets } from '../../../people/meters/npc-meters-secrets-parts/notes.js';
import { slotValue } from '../../../../core/slot.js';
import { ledgerOf, markLedger } from '../conditions/ledger.js';
import { clockOf } from '../capture/text.js';
import { worldEventsOn } from '../capture/world-parts/switch.js';
import { WORLD_EVENTS_FEATURE } from '../conditions/feature.js';
import { readWorld } from './read-world.js';

export const LEARNED = 'chronicle.world.learned';
const DAY = 1440;
const flat = text => String(text ?? '').replace(/\s+/g, ' ').trim().toLowerCase();
const isRecord = value => value !== null && typeof value === 'object' && !Array.isArray(value);

/**
 * The anchors NPC State's opened notes make that are not recorded yet: `["learned:<cast id>/<secret id>", "fact:<id>", …]`.
 * `people` the people domain ({ npcs, bonds: { npcs } }); `cast` the world's cast entries; `known` the anchors already recorded; `ids`: the reply
 * carries the rule mark learnedIds (a note is also matched by the id NPC State reads); without it, by the stored note alone, as before.
 */
export function learnedAnchors(people, cast, known = new Set(), { ids = false } = {}) {
    const dossiers = isRecord(people?.npcs) ? people.npcs : {};
    const bonds = isRecord(people?.bonds?.npcs) ? people.bonds.npcs : {};
    const out = [];
    const owners = ownersOf(dossiers);
    const facts = new Set([...known].filter(key => key.startsWith('fact:')));
    for (const id of Object.keys(dossiers).sort()) {
        const dossier = dossiers[id];
        const entry = (Array.isArray(cast) ? cast : []).find(person => person?.id === dossier?.castFrom?.id);
        // The bonds record is keyed by the dossier's id; one NPC State made before the dossier is found as its own queries find it (never another dossier's).
        const key = isRecord(dossier) ? owners.entryKey(bonds, { ...dossier, id }) : null;
        const record = key ? bonds[key] : null;
        const opened = new Set(Array.isArray(record?.unlocked) ? record.unlocked : []);
        if (!entry || !opened.size) continue;
        // A note as stored, and (learnedIds) as NPC State reads it: a pack secret is stored with no id (its id comes from its gate and text), and `unlocked` holds that id.
        const stored = Array.isArray(dossier.secrets) ? dossier.secrets : [];
        const notes = [...stored, ...(ids ? normalizeSecrets(stored) : [])].filter(note => opened.has(note?.id));
        for (const secret of Array.isArray(entry.secrets) ? entry.secrets : []) {
            if (typeof secret?.id !== 'string' || !notes.some(note => note.packId === secret.id || note.id === secret.id || flat(note.text) === flat(secret.text))) continue;
            const key = `learned:${entry.id}/${secret.id}`;
            if (known.has(key)) continue;
            out.push(key);
            const fact = typeof secret.writes_fact === 'string' ? `fact:${secret.writes_fact}` : null;
            if (fact && !facts.has(fact)) { facts.add(fact); out.push(fact); }
        }
    }
    return out;
}

/** The anchors recorded so far: the daily step's own and the ledger's, less `unheld` (the holding's facts that no longer count, holding-facts.js). */
export function knownAnchors(chronicle, unheld = []) {
    const keys = new Set([...Object.keys(slotValue(chronicle?.daily)?.anchors ?? {}), ...Object.keys(ledgerOf(chronicle?.ledger).anchors)]);
    for (const key of unheld) keys.delete(key);
    return keys;
}

/** `payload.ids`: the reply carries the rule mark learnedIds (the hook reads it; the step cannot see the marks). */
function learned(ctx, payload = {}) {
    if (ctx.cause !== 'system' || ctx.caller) return ctx.fail('REFUSED', 'Learned secrets are recorded only by code after a reply.');
    if (!worldEventsOn(ctx)) return ctx.fail('REFUSED', 'World events are off.');
    const now = clockOf(ctx);
    if (now === null) return { summary: '', narrate: false, data: { anchors: [] } };
    const chronicle = ctx.draft('chronicle');
    let people = null;
    try { people = ctx.read('people'); } catch { people = null; }
    const anchors = learnedAnchors(people, readWorld((name, args) => ctx.query(name, args)).cast, knownAnchors(chronicle), { ids: payload?.ids === true });
    if (!anchors.length) return { summary: '', narrate: false, data: { anchors: [] } };
    markLedger(chronicle, { day: Math.floor(now / DAY), anchors });
    const facts = anchors.filter(key => key.startsWith('fact:')).map(key => key.slice(5));
    return { summary: `World: a secret came out${facts.length ? ` (fact ${facts.join(', ')} written)` : ''}.`, narrate: false, data: { anchors } };
}

/** The command, tagged with the feature and internal (never from a click or the sdk). */
export const learnedCommand = Object.assign(learned, { feature: WORLD_EVENTS_FEATURE });
Object.defineProperty(learnedCommand, 'internal', { value: true, enumerable: true });
