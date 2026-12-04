// The job: what "Export card" gives: the card packs/card-build.js makes from a world pack's card text (passed on from here to the Studio's
// parts), and whether the button may go.

import { exportBlock } from './export.js';

export { buildCard, greetingLine, placesOf } from '../packs/card-build.js';

/**
 * Whether Export card may go for `pack` (`{ doc, kind, legacy, check }`): `{ on, note }`. Off without a world pack, while it has errors
 * (the Studio's own export note says why, so `note` is null) and while it has no greetings (`note` says so).
 */
export function cardState(pack) {
    if (!pack?.doc || pack.legacy || pack.kind !== 'world' || exportBlock(pack)) return { on: false, note: null };
    const greetings = pack.doc.content?.start?.greetings;
    if (!Array.isArray(greetings) || !greetings.length) return { on: false, note: 'Export card is off: add a greeting in Conditions › Start.' };
    return { on: true, note: null };
}
