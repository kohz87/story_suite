// Applies a `~ npc` line's `with you` value to the person through `people.withYou`, inside the reply's transaction, so a swipe, a middle delete,
// a rewind and a reload replay it with the reply. A line that restates what is stored writes nothing.

import { parseWithYou } from './travel-field.js';

/** → `{}` (nothing to write), `{ on }` (written) or `{ problem }`. `dossier`: the people record or null. */
export function writeWithYou(ctx, { key, name, dossier, raw }) {
    const parsed = parseWithYou(raw);
    if (parsed.problem) return { problem: parsed.problem };
    if (!dossier) return { problem: `${name} has no dossier yet; with you not stored.` };
    if (parsed.on && dossier.lifeState === 'deceased') return { problem: `with you: ${name} is dead; not used.` };
    if ((dossier.withYou === true) === parsed.on) return {};
    ctx.call('people.withYou', { id: key, on: parsed.on });
    return { on: parsed.on };
}
