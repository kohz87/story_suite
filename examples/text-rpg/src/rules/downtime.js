// What off-screen time spent hunting or working pays: 5 XP a day, scaled by how the prey compares with the party that day, at most 60 days, rounded once at the end, then the XP rate.
import { threatFor } from './foe-ladder.js';
import { scaleXp } from './levels.js';
import { readKind } from '../words/foe-kinds.js';

const PER_DAY = 5;
// By threat index (far beneath … beyond): never more than an even match pays.
const FACTOR = Object.freeze([0, 0.5, 1, 1, 1, 1]);
// Nobody hunts more than trained prey off screen.
const ABOVE_TRAINED = Object.freeze(['elite', 'monster', 'legend']);

/** The most days one line pays. */
export const MAX_DAYS = 60;

/** The prey kind a `prey:` word counts as: elite, monster and legend count as trained; an unknown or missing word as common. */
export function preyOf(word) {
    const kind = readKind(word) ?? 'common';
    return ABOVE_TRAINED.includes(kind) ? 'trained' : kind;
}

/**
 * Pays `days` day by day at the XP `rate`: each day the prey is rated (by the level `bands` of foe-ladder.js: `steps`, or `fine` for a reply without rule mark `foeSteps`) against `levelAfter(gain)`, the party's level once the `gain` so far (after the rate, not rounded) is added, so a long skip fades out by itself.
 * → { amount: XP after the rate, from: the first day's threat index, to: the last day's }.
 */
export function downtimePay(prey, days, rate, levelAfter, bands = 'fine') {
    let raw = 0;
    const threats = [];
    for (let day = 0; day < days; day++) {
        // (the running total is not rounded here: a fraction must not carry the party over a level early)
        const threat = threatFor(prey, levelAfter(raw * rate / 100), bands);
        threats.push(threat);
        raw += PER_DAY * FACTOR[threat];
    }
    const amount = scaleXp(Math.round(raw), rate);
    const now = threatFor(prey, levelAfter(0), bands);
    return { amount, from: threats[0] ?? now, to: threats.at(-1) ?? now };
}
