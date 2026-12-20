// The small sign that may come before a secret: one line of the world pack, shown once in the world pulse's place (world/pulse/effects-parts/word.js asks).
// It is read live from the pack's own entry each time and stored nowhere; only its secret's id is marked (ready.signs), and the next request waits for it.
//
// For the first secret not yet told of someone here, from the fourth reply they are in; three replies after any telling; never for a secret once held back.

import { slotValue } from '../../../core/slot.js';
import { flat } from '../../time/tracker/scene.js';
import { normalizeSecrets } from '../../people/meters/npc-meters-secrets-parts/notes.js';
import { readReady } from './domain.js';
import { toldIn } from './read.js';
import { BETWEEN, heldOut, toldRow } from './told.js';

const SEEN_BEFORE = 3;
const ask = (query, name, args) => { try { const rows = query(name, args); return Array.isArray(rows) ? rows : []; } catch { return []; } };

/** The people whose sign may show at `turn`, whatever the pack holds: [{ person, note }] (npc.secrets.open's rows). `people()`: asked only when the waits allow. */
export function signsDue({ people, rows, signs, turn, told }) {
    if (rows.some(row => toldRow(row, told) && turn - row.turn <= BETWEEN)) return [];
    const barred = note => Object.hasOwn(signs, note) || rows.some(row => row.note === note && heldOut(row));
    return people().filter(person => person.present && person.note && person.seen >= SEEN_BEFORE && !barred(person.note));
}

// The sign the pack has for one secret of a dossier, '' for none: the note's own id in the pack, on the person the dossier was made from.
function signOf(dossier, note, cast) {
    const from = dossier?.castFrom;
    const packId = normalizeSecrets(dossier?.secrets).find(item => item.id === note)?.packId;
    const entry = from && packId ? cast().find(person => person?.id === from.id && person.pack === from.pack) : null;
    return flat(entry?.secrets?.find?.(secret => secret?.id === packId)?.sign);
}

/** Whether any pack in use has a sign at all (the Diagnostics count is shown only then). */
export const anySign = query => ask(query, 'packs.content', { kind: 'cast' }).some(person => person?.secrets?.some?.(secret => secret?.sign));

/** The line of a sign, as the world pulse tells it. */
export const signLine = sign => `${sign}${/[.!?…]["'”’]?$/.test(sign) ? '' : '.'} Show this in one sentence, in passing, and do not come back to it in this reply, as something you could notice. Nobody explains it, asks about it or gives it weight.`;

/** The sign for this reply: `{ kind, line, mark() }` or null. `payload.signs`: 1 while the secrets are on; `at`: the reply's place. */
export function smallSign({ ctx, query, payload, at, kind }) {
    if (payload?.signs !== 1 || !query) return null;
    const read = name => { try { return ctx.read(name) ?? undefined; } catch { return undefined; } };
    const ready = read('ready');
    const now = slotValue(ready?.now);
    if (now?.at !== at || now.row) return null;   // (the Director's own step ran for this reply, and asked for nothing)
    const people = read('people');
    const { rows, signs } = readReady(ready);
    const due = signsDue({ people: () => ask(query, 'npc.secrets.open', {}), rows, signs, turn: now.turn, told: toldIn({ domains: { people } }) });
    let rowsOfCast = null;
    const cast = () => (rowsOfCast ??= ask(query, 'packs.content', { kind: 'cast' }));
    for (const { person, note } of due) {
        const sign = signOf(people?.npcs?.[person], note, cast);
        if (sign) return { kind, line: signLine(sign), mark: () => { (ctx.draft('ready').signs ??= {})[note] = now.turn; } };
    }
    return null;
}
