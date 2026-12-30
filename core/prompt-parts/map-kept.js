// What the narrator is still told of places while the tracking model records where they lie: the short place line, and the route line without its landmark part.

import { itemsTracked } from '../tracker/switch.js';

// The place line then: only where the scene is and its kind (scene/place-inside.js files a new place with none in the town); what a new place is and where it lies is read from the story (assist/tracker-parts/map.js).
const PLACE_KEPT = '~ place Name | kind: settlement|wild|road|dungeon|… (if new) | with: who came (the rest stay). A spot in a town is Town / Spot, own kind (building, room, yard…), never settlement. What a new place is and where it lies is recorded for you: in the story say plainly what it is, and how far and which way it lies from a known one';

/** True while the tracking model records where places lie: it keeps the items, and the `landmark` line has a module that is on. */
export function mapTold(registry) {
    const entry = itemsTracked() ? registry.capture?.('landmark') : null;
    return Boolean(entry) && !entry.off;
}

/** A kind's grammar line as the narrator gets it then. */
export const shorter = line => (/^~ place\b/.test(line) ? PLACE_KEPT : line.replace(/;\s*\+ landmark\b.*$/s, ''));
