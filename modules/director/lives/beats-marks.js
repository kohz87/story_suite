// The marks of the pulse's beats told (lives.beats: { [letter_hash]: NPC State's reply count }): ids alone, never a name or a text. A beat is keyed by a hash of
// what it was about, so a reply read again finds its mark where a later reply put it; one told is never told again while its mark stands. A mark stays while
// what it was about stands: someone from before until they are seen again, a change of heart while that goal and its row hold, something you did for thirty
// story days (its memory is too old to come back by then). Stale marks go at a draw, once a day; over the room the stale ones go first, then the oldest.

import { sha256 } from '../../world/hash.js';
import { agoByTurn } from './ages.js';
import { LIMITS, goalKey } from './domain.js';

const KEEP_DAYS = 30;

/** The key of a beat: `letter` (c something you did, r someone from before, h a change of heart) and a hash of `parts`. */
export const beatKey = (letter, ...parts) => `${letter}_${sha256(parts.join('|')).slice(0, 8)}`;

/**
 * Whether the mark `key` told at `turn` still stands for something: `npcs` NPC State's dossiers, `lives` readLives(), `day` the story day now.
 * (r_ and h_ keys are worked out again from the people and the rows as they are; c_ by its age.)
 */
export function beatStands({ npcs, lives, day }) {
    let live = null;
    const current = () => (live ??= new Set([
        ...Object.entries(npcs ?? {}).filter(([, record]) => Number.isSafeInteger(record?.lastSeenTurn)).map(([id, record]) => beatKey('r', id, record.lastSeenTurn)),
        ...lives.rows.filter(row => goalKey(npcs?.[row.person]?.goal) === row.goal).map(row => beatKey('h', row.person, row.goal)),
    ]));
    return (key, turn) => (key.startsWith('c_') ? agoByTurn(turn, lives.now?.marks ?? [], day).days <= KEEP_DAYS : current().has(key));
}

// Takes `key` out of the draft's marks (passed over in a replay where the reply that made it is gone).
function drop(ctx, draft, key) {
    ctx.ifThere('lives', `/beats/${key}`);
    delete draft.beats[key];
}

/** Marks `key` told at `turn` (NPC State's count of the reply being written); over the room, the marks that no longer stand go first (`stands`: beatStands()), then the oldest. */
export function markBeat(ctx, key, turn, stands = () => true) {
    const draft = ctx.draft('lives');
    draft.beats ??= {};   // (a slice made before the beats)
    const over = Object.keys(draft.beats).length + 1 - LIMITS.beats;
    const order = ([a, at], [b, bt]) => Number(stands(a, at)) - Number(stands(b, bt)) || at - bt || (a < b ? -1 : 1);
    if (over > 0) for (const [old] of Object.entries(draft.beats).sort(order).slice(0, over)) drop(ctx, draft, old);
    draft.beats[key] = turn;
}

/** At a draw: takes out the marks that no longer stand (`stands`: beatStands() on the slice before the draw; `draft`: the lives draft). */
export function dropBeats(ctx, draft, lives, stands) {
    for (const [key, turn] of Object.entries(lives.beats)) if (draft.beats && !stands(key, turn)) drop(ctx, draft, key);
}
