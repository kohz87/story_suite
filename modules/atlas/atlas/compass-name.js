// The side of its town a spot's own name tells ("Shorn / North Gate" is on the north side): the way in the name, and a guessed step turned to lie that way. Pure.

import { stepOf } from './capture-parts/told-words.js';
import { keyOf } from './domain.js';

// "north", "south-west", "Northern", "Westgate"; not "Northman" or "Eastmere".
const WAY = /(?<![\p{L}\p{N}])(?:(north|south)[- ]?(east|west)|(north|south|east|west))(?:ern|gate|side|wall|bank|end)?(?![\p{L}\p{N}])/gu;
// How far to either side of the way a guess may lie, as a slope: two north gates are not one point.
const SPREAD = 0.4;

/** The compass key ('n', 'sw') the name of a spot in `town` tells, or null: none, or two that differ. The town's own name in it does not count ("North Harrow / North Harrow Inn"). */
export function wayInName(name, town = '') {
    const spot = keyOf(String(name ?? '').split(' / ').at(-1));
    const own = keyOf(town);
    const ways = [...(own ? spot.split(own).join(' ') : spot).matchAll(WAY)].map(match => (match[1] ? match[1][0] + match[2][0] : match[3][0]));
    return ways.length && ways.every(way => way === ways[0]) ? ways[0] : null;
}

/** The step `{ dx, dy }` as long as it was, turned to lie the `way` by the reader's `map` settings, a little to the side the guess had. */
export function turnedTo(step, way, map) {
    const length = Math.hypot(step.dx, step.dy);
    const ahead = stepOf(way, 1, map);
    if (!ahead || !length) return step;
    const side = SPREAD * (step.dy * ahead.dx - step.dx * ahead.dy) / length;
    const scale = length / Math.hypot(1, side);
    return { dx: (ahead.dx - side * ahead.dy) * scale, dy: (ahead.dy + side * ahead.dx) * scale };
}
