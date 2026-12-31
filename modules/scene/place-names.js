// Which place a place line means (static rule mark `mapWords`; owner, 30 Dec): "Frontier Road — Shale Camp" is the camp and not the road; "Bluewatch Reach / Kingfisher Post"
// is the post the map has, as the first part is only its region; and "Log-Boom Spit" said in a town that has one is that town's. Pure.

import { foldKey } from '../../core/text.js';
import { sameButThe } from '../atlas/atlas/the-name.js';
import { isOpenKind } from '../atlas/atlas/map-parts/outside.js';
import { MAX_NAME } from './constants.js';
import { cleanName } from './names.js';
import { knownPlace, knownPlaces } from './place-known.js';
import { isSettlementKind } from './settlement-kind.js';

// Words written as a name: each starts with a capital or a digit, but for the small ones between ("Gate of the Lamps"); "a quiet village" is no name.
const SMALL = /^(?:of|the|and|in|at|by|on|to|de|la|le|du|von)$/;
function isName(text) {
    const words = String(text ?? '').trim().split(/\s+/).filter(Boolean);
    return words.length > 0 && words.length <= 7 && /^[\p{Lu}\p{N}]/u.test(words[0]) && words.every(word => SMALL.test(word) || /^['’"(]?[\p{Lu}\p{N}]/u.test(word))
        && !(words.length === 1 && isSettlementKind(words[0]));
}

/**
 * The place a line names in two halves with a dash (`name` — `text`): `Town / Spot`, but the second half alone when the first is a road or wild, or when the map has no
 * such place and the line's `kind` is open country ("Frontier Road — Shale Camp | kind: wild"); null when the second is no name.
 */
export function dashedName(ctx, name, text, kind) {
    const spot = cleanName(text);
    if (!isName(spot)) return null;
    const head = knownPlace(ctx, name);
    const alone = isOpenKind(head?.kind || kind);
    const full = !alone ? `${head?.name ?? name} / ${spot}` : spot;
    return full.length <= MAX_NAME ? full : null;
}

/** The name the map has for the place `name` when it knows it by another; else `name`. `from`: the scene's place now, `{ name }`. On a reply marked `theName` a "the" more or less is no other place. */
export function placeAsKnown(ctx, name, from) {
    const known = knownAs(ctx, name, from);
    if (known !== name || !ctx.carrier?.rules?.includes('theName') || knownPlace(ctx, name)) return known;
    const names = [String(from?.name ?? ''), ...knownPlaces(ctx).filter(place => !place?.hidden && !place?.secret).map(place => place?.name)].filter(Boolean);
    const town = String(from?.name ?? '').split(' / ')[0];
    const inTown = town && !name.includes(' / ') ? `${town} / ${name}` : '';
    const spot = inTown ? sameButThe(names, inTown) : '';
    return spot !== inTown ? spot : sameButThe(names, name);
}

function knownAs(ctx, name, from) {
    if (knownPlace(ctx, name)) return name;
    const [head, ...rest] = name.split(' / ');
    if (rest.length) {
        // (only under its own region's name: "Harrow / Old Mill" is not the Old Mill somewhere else)
        const place = knownPlace(ctx, rest.join(' / '));
        return place?.name && !place.name.includes(' / ') && foldKey(place.region) === foldKey(head) && !knownPlace(ctx, head)?.kind ? place.name : name;
    }
    const town = foldKey(String(from?.name ?? '').split(' / ')[0]);
    const key = foldKey(name);
    const found = town ? knownPlaces(ctx).find(place => {
        const [first, ...spot] = String(place?.name ?? '').split(' / ');
        return spot.length > 0 && foldKey(first) === town && foldKey(spot.join(' / ')) === key;
    }) : null;
    return found?.name ?? name;
}
