// {{user}}'s look at the story's start, from the greeting's start line: the `scene.startYou` command, which the chatStart hook (start-place.js) asks for after the clock
// is set. It fills only the parts nobody has set in this chat yet, once per line of history (claim `start:you`), and stores what a `~ you` line would. Pure.

import { YOU_BODY_CHARS, YOU_SHORT_CHARS } from './constants.js';
import { bornFrom } from './you-parts/age.js';
import { changeYou } from './you-parts/change.js';
import { youText } from './you-parts/text.js';

export const START_YOU_COMMAND = 'scene.startYou';
export const START_YOU_CLAIM = 'start:you';

const CAPS = { body: YOU_BODY_CHARS, always: undefined, outfit: YOU_SHORT_CHARS };

/**
 * `{ age?, body?, always?, outfit? }` (from the chatStart step only: ctx.chatStart): how {{user}} starts. A part that is there already stays, also one that was set and cleared;
 * the outfit stays away while the reader wrote a `wearing`. The age gives the birth date as a first `~ you age:` does, counted from the clock, which the greeting's
 * date has just set; with no clock (Story Director off) no age is kept.
 */
function startYou(ctx, payload = {}) {
    if (ctx.chatStart !== true) ctx.fail('REFUSED', 'How your character starts is set by Story Block from the greeting, before the first reply.');
    if (!ctx.claim(START_YOU_CLAIM)) ctx.fail('CLAIMED', 'How your character starts was already set from the greeting.');
    const held = ctx.read('scene')?.you ?? {};
    const parts = {};
    for (const [part, cap] of Object.entries(CAPS)) {
        const text = payload?.[part] === undefined || held[part] !== undefined || (part === 'outfit' && held.wearing) ? '' : youText(payload[part], cap);
        if (text) parts[part] = text;
    }
    const aged = payload?.age === undefined || held.born ? null : bornFrom(payload.age, undefined, (name, args) => ctx.query(name, args));
    const done = changeYou(ctx, parts, { born: aged?.born ?? null });
    return { ...done, summary: `${done.summary.replace(/\.$/, '')} (from the greeting).` };
}

export const startYouCommands = { [START_YOU_COMMAND]: startYou };
