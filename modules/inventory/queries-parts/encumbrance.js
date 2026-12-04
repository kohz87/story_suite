// The encumbered condition derived from the reader's own load, and its tail line.

import { isPlainObject } from '../../scene/domains/common.js';
import { atLimit } from '../gear.js';
import { carryAnswer } from './carry.js';
import { asker } from './shared-ask.js';

// The encumbered condition (`story-block.encumbrance`): derived from the load `items.carry` reports
// ({ on, load, capacity }), never stored, so it lifts by itself once something is put down. Only the
// reader's own load counts: a companion's things and anything left at a place weigh nothing here.
export const ENCUMBERED_PENALTY = -2;

export const ENCUMBERED_STATS = Object.freeze(['AGI', 'DEX']);

/**
 * → { on, encumbered, load, capacity, penalty, stats }: encumbered at or over the capacity; `penalty`
 * (ENCUMBERED_PENALTY while encumbered, else 0) is what the checks module adds to checks of `stats`.
 */
export function encumbrance(state, tools) {
    const none = { on: false, encumbered: false, load: 0, capacity: 0, penalty: 0, stats: [...ENCUMBERED_STATS] };
    const view = carryAnswer(asker(tools), {});
    if (!isPlainObject(view) || view.on === false) return none;
    const num = value => (Number.isFinite(value) ? value : 0);
    const load = num(view.load), capacity = num(view.capacity);
    const encumbered = atLimit(load, capacity);
    return { on: true, encumbered, load, capacity, penalty: encumbered ? ENCUMBERED_PENALTY : 0, stats: [...ENCUMBERED_STATS] };
}

/** The encumbered tail line, or none: [] | [line]. */
export function encumbranceTail(found) {
    if (!found?.encumbered) return [];
    return [`Encumbered (carrying more than they can): {{user}} (${found.load}/${found.capacity}); ${found.stats.join(' and ')} checks ${found.penalty} until something is put down.`];
}
