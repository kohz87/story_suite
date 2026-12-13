// The narrator's line of what lives where the scene is, out in the wild (a hint for a track, a sound or a meeting, never a cue for one).

import { beastsAt } from '../beasts.js';
import { MARKET_TAIL_BUDGET } from './market-line.js';

const HEAD = 'Beasts here, among others: ';
const END = '. None need appear.';
// It stands where a town's market line would, so it shares that line's room.
const MAX_CHARS = MARKET_TAIL_BUDGET * 4;

/** "Beasts here, among others: dire wolves, snow ogres. None need appear." or ''; as many names as fit. */
export function beastsLine(world, here) {
    let text = '';
    for (const name of beastsAt(world, here)) {
        const next = text ? `${text}, ${name}` : name;
        if (HEAD.length + next.length + END.length > MAX_CHARS) break;
        text = next;
    }
    return text && `${HEAD}${text}${END}`;
}
