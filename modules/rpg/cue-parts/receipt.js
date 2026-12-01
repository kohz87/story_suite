// Builds the cue a fight record tells, and the cue a receipt tells.

import { cueText } from './text.js';

/**
 * The cue text of a recorded roll (`data.v2.result` of a fight settle, or an opening's result), built again from what the record holds: the lines,
 * the refusals, the standard parts, the shape it was fitted to (`shape`, absent = 0) and how it stopped. → text, or '' for a record that is not a roll.
 */
export function cueOfResult(result, shape = 0) {
    if (!result || typeof result !== 'object' || !Array.isArray(result.rounds) || !Array.isArray(result.checks)) return '';
    try {
        const rounds = result.rounds, flow2 = result.flow === 2;
        const std = Array.isArray(result.order) ? {
            order: result.order, opening: result.opening ?? [], quick: result.quickStart ?? [],
            // the bars the told lines moved: only a bar's field is read, and its id says which
            start: { get: id => hurts.get(id) ?? { field: /:(stamina|mana)$/.exec(id)?.[1] ?? 'health' } },
        } : null;
        const hurts = new Map((result.hurts ?? []).map(item => [item.id, item]));
        const decisive = !flow2 && (result.stop === 'decisive' || result.stop === 'over');
        const end = flow2 && ['won', 'lost', 'heavy'].includes(result.stop) ? result.stop : null;
        return cueText({
            checks: result.checks, rounds, refused: (result.refused ?? []).map(entry => entry.text), decisive,
            ...(std ? { standard: std } : {}), ...(flow2 ? { flow: 2, end } : {}), ...(result.noXp === true ? { noXp: true } : {}), ...(result.wear ? { wear: result.wear } : {}), ...(result.fix >= 2 ? { opened: result.opened, carriedDrop: result.ambush?.spent === true } : { legacy: true }),
        }, Number.isInteger(shape) ? shape : 0);
    } catch { return ''; }
}

/** The cue a receipt tells: its own `summary`. */
export function receiptCue(receipt) {
    return typeof receipt?.summary === 'string' ? receipt.summary : '';
}
