// A new story item's load weight from its `+ item` line (owner, 21 Dec; rule mark `itemWeight`): `+ item Bathtub | weight: 30`. Only the def the
// line creates takes it; a pack's item, a def the inventory already has (the first line that named it wins) and a weight the reader set in Edit stay.

import { labelOf } from '../../scene/domains/common.js';
import { GEAR } from '../gear.js';
import { marked } from './shared-marked.js';

/** The line's `weight:` as a whole number 0..GEAR.weight.max, or null (no label, or anything else: "30 kg", "6.5", "100", "-1"). */
export function lineWeight(line) {
    const said = String(labelOf(line, 'weight') ?? '').trim();
    if (!/^\d{1,3}$/u.test(said)) return null;
    const weight = Number(said);
    return weight <= GEAR.weight.max ? weight : null;
}

/** Gives `def` the line's weight when this line `created` it as a story item (`story/…`, never money; item.js leaves out a mount or cart), for a reply made with the rule. */
export function weighNew(ctx, def, created, line) {
    if (!created || !marked(ctx, 'itemWeight') || typeof def?.id !== 'string' || !def.id.startsWith('story/') || def.kind === 'money') return;
    const weight = lineWeight(line);
    if (weight !== null) def.weight = weight;
}
