// The starting kit: whether it is open, and the slot a reader sets by hand.

import { GEAR, slotWordOf, placeOf } from '../gear.js';
import { fill } from '../../../core/strings.js';
import { E } from '../stacks.js';

// ---------- hand-set gear: the starting kit (docs/v2/GEAR.md "Your own gear") ----------
//
// The reader's "+ Add item" and the Edit of a piece they added can set Kind, Slot and Rarity. Rarity above Common is the starting kit's: allowed only
// while the chat has no message from the reader yet (a swipe of the greeting keeps it
// open; `env.readers()` counts the reader's messages on the line of history and `env.greetingOnly()` is false once anything but the greeting is there, so only a rewind back to the greeting opens it again). After that Rarity
// stays Common. A def the reader made is marked `hand: true`; the story's, a pack's and a bound piece's are not theirs to change.
/** Whether the starting kit is open: the chat is at its first message (only the opening greeting: no message from the reader and no reply after it). Unknown counts as closed. */
export function kitOpen(env) {
    try { return env?.readers?.() === 0 && env?.greetingOnly?.() !== false; } catch { return false; }
}

// A slot the reader chose: one of the eight places (or its base word), → the place key; null for none.
export function handSlot(ctx, raw) {
    if (raw === undefined || raw === null || raw === '') return null;
    const word = typeof raw === 'string' ? slotWordOf(raw) : null;
    if (!word || !GEAR.places.includes(placeOf(word))) ctx.fail('INVALID', fill(E.kitSlot, { slots: GEAR.places.join(', ') }));
    return word;
}
