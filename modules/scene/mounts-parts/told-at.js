// The place a story line's `where` of a mount was told at (rule mark `townLoad`; kept on the row as `wroteAt`): the scene's. A reply that arrives somewhere often tells the
// mount before its `~ place` line ("where: hidden in the bracken", then "~ place North Edge Track"), so with no place line before it the reply's first one after it counts.

import { cleanName } from '../names.js';
import { MAX_NAME } from '../constants.js';

/** The place's name (as the scene or the reply's place line writes it), or null: no mark, no `where`, or no place. */
export function toldAt(ctx, line, where, scene) {
    if (!where || !ctx.carrier?.rules?.includes('townLoad')) return null;
    const lines = ctx.carrier.lines?.() ?? [];
    const own = lines.findIndex(each => each === line || (typeof line.raw === 'string' && each?.raw === line.raw));
    const place = lines.findIndex(each => each?.kind === 'place');
    const name = cleanName((own >= 0 && place > own ? lines[place].name : scene?.place?.name) ?? '');
    return name && name.length <= MAX_NAME ? name : null;
}
