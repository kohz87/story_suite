// The names a skill had before it was renamed (`was` on its row, the newest first, absent until then): the narrator, or a check, may go on using one, and it
// is still that skill, not a second one. A skill that has the name now always comes first. Pure.

import { isRecord } from './shape.js';
import { findSkill, skillsOf } from './state.js';

/** The most former names a skill keeps. */
export const MAX_FORMER = 3;

const low = text => String(text ?? '').trim().toLowerCase();

/** The former names of `row` once it is called `name`. */
export function formerNames(row, name) {
    const names = [row.name, ...(row.was ?? [])].filter((old, at, all) => low(old) !== low(name) && all.findIndex(other => low(other) === low(old)) === at);
    return names.slice(0, MAX_FORMER);
}

/** The names that mean `row` among `rows`: its own, then its former ones that no skill has now. */
export function namesOf(row, rows) {
    const held = new Set(rows.map(other => low(other?.name)));
    return [row?.name, ...(Array.isArray(row?.was) ? row.was : []).filter(old => !held.has(low(old)))].filter(Boolean);
}

/** The row called `name`, else the one that was last called so; null when there is none. */
export function skillCalled(slice, name) {
    const word = low(name);
    const was = row => (Array.isArray(row?.was) ? row.was : []).some(old => low(old) === word);
    return findSkill(slice, { name }) ?? (word && isRecord(slice?.skills) ? skillsOf(slice).findLast(was) ?? null : null);
}
