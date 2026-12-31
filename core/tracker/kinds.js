// The change lines a separate tracking model writes in the narrator's place while the tracking switch is on: people, their thoughts and the choices; with its second switch, items, mounts and where places lie (`landmark`).

import { itemsTracked } from './switch.js';

const KINDS = new Set(['npc', 'milestone', 'memory', 'lie', 'know', 'taste', 'tie', 'chatter', 'choice', 'pregnancy']);
const THINGS = new Set(['item', 'mount', 'landmark']);
// Shown with one reply only, so they are never carried over to the next one.
const SHOWN = new Set(['chatter', 'choice']);

/** The module whose own instructions (how feelings are written) go to the tracking model with these lines. */
export const TRACKED_MODULE = 'npc-state-delta';

/** True for a change-line kind the tracking model writes. */
export const isTrackedKind = kind => {
    const word = String(kind ?? '').toLowerCase();
    return KINDS.has(word) || (THINGS.has(word) && itemsTracked());
};

/** True for a tracked kind that belongs to the reply it was written for and nothing after it. */
export const isShownKind = kind => SHOWN.has(String(kind ?? '').toLowerCase());

/** True for a raw change line or a grammar line of a tracked kind ("~ npc Mira | goal: rest", "+ milestone Name — …"). */
export function isTrackedLine(raw) {
    const match = /^\s*[+\-~!?]\s*(\p{L}[\p{L}\p{N}_-]*)/u.exec(String(raw ?? ''));
    return match !== null && isTrackedKind(match[1]);
}
