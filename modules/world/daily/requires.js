// World events, the daily step: whether an event's requirements and modifiers hold today, and whether a chain cascade kills it
// (spec v0.10 §3 requires / requires_any / likelier_if / less_if). Placeholders (@place, @region, @realm, @route)
// read the binding of a recurring event's or template's pick. Pure (reads `ws`).

import { anchorHolds } from './anchors.js';
import { conditionString, isConditionEntry, partyTerm } from './grammar.js';
import { termHolds } from './near.js';
import { conditionHolds, standsSomewhere } from './holds-read.js';
import { isThreshold, thresholdHolds } from './threshold.js';
import { readOnce } from './read-once.js';

const DAY = 1440;

/** The ref of a condition string with its placeholder bound (`bind` = { place, region, realm, route }), or null when it cannot bind. */
export function boundRef(parsed, bind = {}) {
    if (!parsed.placeholder) return parsed.ref;
    return bind[parsed.placeholder] ?? null;
}

// What an entry is: a party term, a threshold, a condition string or (none of them) an anchor; `here`: it reads the place it is asked for.
const entryOf = readOnce(text => {
    const party = partyTerm(text);
    if (party) return { party, here: party.own };
    if (isThreshold(text)) return { threshold: true, here: false };
    if (!isConditionEntry(text)) return { here: false };
    const condition = conditionString(text);
    return { condition, isCondition: true, here: Boolean(condition?.placeholder) };
});

/** One requirement entry (a threshold, a party term, a condition string or an anchor) on `day`; `def` is whose entry it is. */
function entryHolds(ws, text, day, bind, def) {
    const entry = entryOf(text);
    if (entry.party) return termHolds(ws, entry.party, def, bind);
    if (entry.threshold) return thresholdHolds(ws, text);
    if (entry.isCondition) {
        const ref = entry.condition && boundRef(entry.condition, bind);
        return Boolean(ref) && conditionHolds(ws, entry.condition.name, ref, day * DAY);
    }
    return anchorHolds(ws, text, day);
}

/** Every `requires` entry and (when written) at least one `requires_any` entry hold. */
export function requiresHold(ws, def, day, bind) {
    const all = def.requires ?? def.needs ?? [];
    if (!all.every(text => entryHolds(ws, text, day, bind, def))) return false;
    const any = def.requiresAny ?? [];
    return !any.length || any.some(text => entryHolds(ws, text, day, bind, def));
}

/**
 * `requiresHold` asked for many places of one day: null when it holds at none, else `holds(bind)`. What does not read the place is asked once.
 */
export function requiresAt(ws, def, day) {
    const holds = (text, bind) => entryHolds(ws, text, day, bind, def);
    const never = text => { const { condition } = entryOf(text); return Boolean(condition) && !standsSomewhere(ws, condition.name); };
    const all = def.requires ?? def.needs ?? [];
    const here = [];
    for (const text of all) {
        if (entryOf(text).here) { if (never(text)) return null; here.push(text); } else if (!holds(text)) return null;
    }
    const any = def.requiresAny ?? [];
    const anyHere = any.length && !any.some(text => !entryOf(text).here && holds(text)) ? any.filter(text => entryOf(text).here && !never(text)) : null;
    if (anyHere && !anyHere.length) return null;
    return bind => here.every(text => holds(text, bind)) && (!anyHere || anyHere.some(text => holds(text, bind)));
}

/** The product of today's matching odds modifiers (likelier_if and less_if); 1 with none. */
export function modifierProduct(ws, def, day, bind) {
    let m = 1;
    for (const { key, m: times } of def.likelier ?? []) if (entryHolds(ws, key, day, bind, def)) m *= times;
    return m;
}
