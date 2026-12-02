// The skills state: { name, skills: { [id]: row }, writes, condition } (`condition`: the reader's wounds and strain, condition-state.js) (`name` is the persona's name, stored by the You tab's Edit). The reader's skills only (companions' skills are in their NPC State dossiers). The
// writes ledger keeps the reader's own writes so a retry is the same write. Missing parts read as empty. Pure.

import { isRecord } from './shape.js';
import { initialCondition } from './condition-state.js';

/** The empty skills state. */
export function initialSkills() {
    return { name: '', skills: {}, writes: {}, condition: initialCondition() };
}

/** The reader's rows, in the order they were learned (the stored object's order). */
export function skillsOf(slice) {
    return isRecord(slice?.skills) ? Object.values(slice.skills) : [];
}

/** The row with this id, or the one whose name matches (any case); null when there is none. */
export function findSkill(slice, { id = null, name = null } = {}) {
    const rows = skillsOf(slice);
    if (typeof id === 'string') return rows.find(row => row.id === id) ?? null;
    const word = String(name ?? '').trim().toLowerCase();
    return word ? rows.find(row => row.name.toLowerCase() === word) ?? null : null;
}
