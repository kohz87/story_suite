// The keepsakes as the narrator's dossier block names them: each name whole, with the marks its description names after it in brackets
// ("Yew bow (rare, worn)"), as many as fit in the room given. A label that does not fit is given as the bare name; a name that fits in
// neither way is left out, as wholeNames leaves out a name that does not fit. Pure.

import { keepsakeMarks } from './keepsake-marks.js';

const nameOf = keepsake => (typeof keepsake?.name === 'string' ? keepsake.name.trim() : '');

/** One keepsake as the narrator reads it: `Name (mark, mark)`, or the bare name when its description names no mark ('' with no name). */
export function keepsakeLabel(keepsake) {
    const name = nameOf(keepsake);
    const marks = keepsakeMarks(keepsake);
    return name && marks.length ? `${name} (${marks.join(', ')})` : name;
}

/** The keepsake list within `room` characters, joined by ", ": each keepsake's label, or its bare name when the label is too long for the
 * room; '' when no keepsake fits. */
export function keepsakeNames(list, room) {
    const names = [];
    for (const keepsake of Array.isArray(list) ? list : []) {
        const fitting = [keepsakeLabel(keepsake), nameOf(keepsake)].find(text => text && [...names, text].join(', ').length <= room);
        if (fitting) names.push(fitting);
    }
    return names.join(', ');
}
