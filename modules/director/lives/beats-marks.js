// The marks of the pulse's beats told (lives.beats: { [letter_hash]: NPC State's reply count }): ids alone, never a name or a text. A beat is keyed by a hash of
// what it was about, so a reply read again finds its mark where a later reply put it; one told is never told again while its mark stands. A mark goes after
// thirty story days (by the draw, once a day) or, the oldest first, when the room is full.

import { sha256 } from '../../world/hash.js';
import { agoByTurn } from './ages.js';
import { LIMITS } from './domain.js';

const KEEP_DAYS = 30;

/** The key of a beat: `letter` (c something you did, r someone from before, h a change of heart) and a hash of `parts`. */
export const beatKey = (letter, ...parts) => `${letter}_${sha256(parts.join('|')).slice(0, 8)}`;

// Takes `key` out of the draft's marks (passed over in a replay where the reply that made it is gone).
function drop(ctx, draft, key) {
    ctx.ifThere('lives', `/beats/${key}`);
    delete draft.beats[key];
}

/** Marks `key` told at `turn` (NPC State's count of the reply being written); the oldest marks go first over the room. */
export function markBeat(ctx, key, turn) {
    const draft = ctx.draft('lives');
    draft.beats ??= {};   // (a slice made before the beats)
    const over = Object.keys(draft.beats).length + 1 - LIMITS.beats;
    if (over > 0) for (const old of Object.entries(draft.beats).sort((a, b) => a[1] - b[1] || (a[0] < b[0] ? -1 : 1)).slice(0, over)) drop(ctx, draft, old[0]);
    draft.beats[key] = turn;
}

/** At a draw on `day`: takes out the marks more than thirty story days old (`lives`: readLives() before the draw; `draft`: the lives draft). */
export function dropBeats(ctx, draft, lives, day) {
    const marks = lives.now?.marks ?? [];
    for (const [key, turn] of Object.entries(lives.beats)) if (agoByTurn(turn, marks, day).days > KEEP_DAYS && draft.beats) drop(ctx, draft, key);
}
