// Clues before a secret: small things anyone could notice about someone here whose secret is live, told in the world pulse's place (world/pulse/effects-parts/
// word.js asks, for a reply whose pulse step carries `clues: 1`). A made-up secret's clues are the notebook's (`made[].clues`, at most two); a pack secret's one
// clue is its sign, read live from the pack each time and never copied. Only the clue's id `<key>#<n>` is marked (notebook.clues, the turn it was shown at), and
// the pulse's entry keeps it (`of`), so the reply's `~ clue` line can be checked (clue-line.js). Chosen from the state alone: a swipe shows the same one.
//
// Clue 1 from the fourth reply the person is in; clue 2 six replies or more after clue 1; each once; none within three replies of a telling, none for a secret
// held back; for a made-up secret, a skip of a month or more of story time ends either wait (../catch-up.js). A pack sign shown before clues (ready.signs) is
// that secret's clue 1. The Director's request waits three replies after a clue (ready/pick.js), and for a made-up secret until its last clue was shown
// (notebook/read.js secretsOf).

import { slotValue } from '../../../core/slot.js';
import { modeOf, pulseOn } from '../../world/pulse/effects-parts/settings.js';
import { readReady } from '../ready/domain.js';
import { toldIn } from '../ready/read.js';
import { packSign } from '../ready/sign-of.js';
import { BETWEEN, heldOut, toldRow } from '../ready/told.js';
import { clueLine, markTurn } from './clue-line.js';
import { readNotebook } from './domain.js';
import { isMade, secretsOf } from './read.js';

const SEEN_BEFORE = 3;
const SECOND_AFTER = 6;
const ask = (query, name, args) => { try { const rows = query(name, args); return Array.isArray(rows) ? rows : []; } catch { return []; } };

/**
 * Whether the world pulse can tell a clue in `state`: its feature on, its mode not off, the story clock set and no quiet scene (it skips every reply else). `tools`: a
 * view's or a query's, whose settings read `pulse` (pulse.mode). Else a made-up secret does not wait for a clue that cannot come.
 */
export const cluesShow = (tools, state) => pulseOn(tools) && modeOf({ mode: tools?.settings?.()?.pulse }) !== 'off' && Number.isSafeInteger(state?.domains?.director?.time?.minutes)
    && slotValue(state?.domains?.director?.pulseQuiet)?.on !== true;

/** The clues of one secret of a person, in order: a made-up one's (the notebook's), a pack one's sign (`cast()`: packs.content's cast rows), [] for none. */
export function clueTexts(state, person, note, cast) {
    if (isMade(note)) {
        const row = readNotebook(state?.domains?.notebook).made[note];
        return row?.person === person && Array.isArray(row.clues) ? row.clues : [];
    }
    const sign = packSign(state?.domains?.people?.npcs?.[person], note, cast);
    return sign ? [sign] : [];
}

// The turn the clue `n` of `note` was shown at, or undefined: the notebook's mark, or for clue 1 a sign shown before clues.
const shownAt = (clues, signs, note, n) => clues[`${note}#${n}`] ?? (n === 1 ? signs[note] : undefined);

// Which clue of a secret is due at `turn` (1 or 2), or 0. `ripe(from)`: a skip of a month or more of story time came after the count `from` (a made-up
// secret's wait counts story time as well as replies: clue 1 is due once the secret was made before it, clue 2 once clue 1 was shown before it).
function dueClue({ note, seen }, clues, signs, turn, ripe) {
    const first = shownAt(clues, signs, note, 1);
    if (first === undefined) return seen >= SEEN_BEFORE || ripe(note, 'made') ? 1 : 0;
    return shownAt(clues, signs, note, 2) === undefined && (turn - first >= SECOND_AFTER || ripe(note, first)) ? 2 : 0;
}

/** The clue for this reply: `{ kind, of, line, mark() }` or null. `payload.clues`: 1 while the secrets are on; `at`: the reply's place. */
export function clueWord({ ctx, query, payload, at, kind }) {
    if (payload?.clues !== 1 || !query) return null;
    const read = name => { try { return ctx.read(name) ?? undefined; } catch { return undefined; } };
    const ready = read('ready');
    const now = slotValue(ready?.now);
    if (now?.at !== at || now.row) return null;   // (the Director's own step ran for this reply, and asked for nothing)
    const { rows, signs } = readReady(ready);
    const state = { domains: { people: read('people'), notebook: read('notebook'), ready } };
    const told = toldIn(state);
    if (rows.some(row => now.turn - row.turn <= BETWEEN && toldRow(row, told))) return null;
    const { clues, made } = readNotebook(state.domains.notebook);
    // (`catchup: 1`, a reply written since: the notebook's `skip`, the count at the latest reply after a skip of a month or more, ../catch-up.js)
    const skip = payload.catchup === 1 ? state.domains.notebook?.skip : undefined;
    const ripe = (note, from) => {
        const since = from === 'made' ? made[note]?.turn : from;
        return isMade(note) && Number.isSafeInteger(skip) && Number.isSafeInteger(since) && skip > since;
    };
    let rowsOfCast = null;
    const cast = () => (rowsOfCast ??= ask(query, 'packs.content', { kind: 'cast' }));
    // (`talk: 1`, a reply written since: someone who cannot talk yet holds no live place, as for the request; before, everyone did. `live`: how many
    // people's secrets were live when it was written, sent only when not three, world/pulse/effects-parts/part.js)
    for (const item of secretsOf(state, query, { everyone: payload.talk !== 1, live: payload.live }).filter(each => each.present && each.live)) {
        if (rows.some(row => row.note === item.note && heldOut(row))) continue;
        const n = dueClue(item, clues, signs, now.turn, ripe);
        const text = n ? clueTexts(state, item.person, item.note, cast)[n - 1] : '';
        if (!text) continue;
        const id = `${item.note}#${n}`;
        return { kind, of: id, line: clueLine(text, id), mark: () => markTurn(ctx, 'clues', id, now.turn) };
    }
    return null;
}
