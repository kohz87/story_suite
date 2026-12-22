// A new story item's load weight from its `+ item` line (owner, 21 Dec; rule mark `itemWeight`): `+ item Bathtub | weight: 30`. Only the def the
// line creates takes it; a pack's item, a def the inventory already has (the first line that named it wins) and a weight the reader set in Edit stay
// (until a story item is made a mount or cart: then its weight goes, the reader's too).
// A mount or cart carries rather than is carried: one by its name ("Packhorse", "Wheelbarrow") takes none, and a story item made one later loses it.

import { labelOf } from '../../scene/domains/common.js';
import { GEAR } from '../gear.js';
import { KIND_CARRY } from '../gear/carry-parts/mount-kinds.js';
import { headNoun, mountKind } from '../mount-name.js';
import { marked } from './shared-marked.js';

// (a name a mount kind ends, one word or two: "Packhorse", "Wheelbarrow", "Ox carts"; only for the weight: the name makes no mount, and a "Sawhorse" keeps its default too)
const KIND_END = new RegExp(`(?:${[...Object.keys(KIND_CARRY), 'ponie'].join('|')})(?:e?s)?$`, 'u');
/** Whether a name reads as a mount or cart, which has no weight of its own (the Bag's Edit asks it too). */
export const readsAsMount = name => mountKind(name) !== null || KIND_END.test(headNoun(name));

/** The line's `weight:` as a whole number 0..GEAR.weight.max, or null (no label, or anything else: "30 kg", "6.5", "100", "-1"). */
export function lineWeight(line) {
    const said = String(labelOf(line, 'weight') ?? '').trim();
    if (!/^\d{1,3}$/u.test(said)) return null;
    const weight = Number(said);
    return weight <= GEAR.weight.max ? weight : null;
}

const storyDef = def => typeof def?.id === 'string' && def.id.startsWith('story/');

/** Gives `def` the line's weight when this line `created` it as a story item (`story/…`, never money nor a name that reads as a mount or cart; item.js leaves out a line that makes one), for a reply made with the rule. */
export function weighNew(ctx, def, created, line) {
    if (!created || !marked(ctx, 'itemWeight') || !storyDef(def) || def.kind === 'money' || readsAsMount(def.name)) return;
    const weight = lineWeight(line);
    if (weight !== null) def.weight = weight;
}

/** A story item a line makes a mount or cart (`~ item Trolley | mount`, or `+ … | mount` of one already known) weighs as any mount does: its weight goes, while none of its lots is a mount yet (a reply made with the rule). */
export function unweighMount(ctx, inv, def) {
    if (!marked(ctx, 'itemWeight') || !storyDef(def) || def.weight === undefined) return;
    if (!Object.values(inv.stacks).some(stack => stack.def === def.id && stack.mount === true)) delete def.weight;
}
