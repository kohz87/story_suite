// The skills validator: each row's shape (id, name, description, cost and practice points in range), the list's size, the writes ledger, and
// the reader's condition, and no unknown field. Pure. Returns the problems (at most ten); an empty list is a valid state.

import { ledgerProblems } from '../world/writes.js';
import { SKILL_ID, MAX_DESC, MAX_NAME, MAX_SKILLS } from './ids.js';
import { isRecord } from './shape.js';
import { COSTS } from './strain.js';
import { MAX_FORMER } from './former.js';

const ROW_FIELDS = ['id', 'name', 'description', 'cost', 'points', 'was', 'said', 'first'];
// (Legend starts at 600; a replay after a deleted lowering of a skill may count a little past it, which reads as Legend)
const MAX_POINTS = 100000;
// (the same holds for a counted wound or strain step: a replay after a deleted reply may pass the track's ends, which reads as the end)
const MAX_RAW_STEP = 1000;

function conditionProblems(condition) {
    if (condition === undefined) return [];
    const step = value => Number.isSafeInteger(value) && Math.abs(value) <= MAX_RAW_STEP;
    const sound = isRecord(condition) && step(condition.wounds) && step(condition.strain) && Array.isArray(condition.shield)
        && condition.shield.every(fight => typeof fight === 'string') && Object.keys(condition).every(key => ['wounds', 'strain', 'shield'].includes(key));
    return sound ? [] : ['skills.condition is not { wounds, strain, shield }.'];
}

function rowProblems(id, row) {
    const at = `skills.skills.${id}`;
    if (!SKILL_ID.test(id) || !isRecord(row) || row.id !== id) return [`${at} is not a skill.`];
    const errors = [];
    if (typeof row.name !== 'string' || !row.name.trim() || row.name.length > MAX_NAME) errors.push(`${at} needs a name of at most ${MAX_NAME} characters.`);
    if (typeof row.description !== 'string' || row.description.length > MAX_DESC) errors.push(`${at}.description is text of at most ${MAX_DESC} characters.`);
    if (!COSTS.includes(row.cost)) errors.push(`${at}.cost is free, straining or very straining.`);
    if (!Number.isSafeInteger(row.points) || row.points < 0 || row.points > MAX_POINTS) errors.push(`${at}.points is a whole number from 0 to ${MAX_POINTS}.`);
    if (row.was !== undefined && !(Array.isArray(row.was) && row.was.length > 0 && row.was.length <= MAX_FORMER && row.was.every(name => typeof name === 'string' && name.trim() && name.length <= MAX_NAME))) errors.push(`${at}.was is 1 to ${MAX_FORMER} former names.`);
    for (const key of ['said', 'first']) if (row[key] !== undefined && !(typeof row[key] === 'string' && row[key] && row[key].length <= MAX_DESC)) errors.push(`${at}.${key} is text of 1 to ${MAX_DESC} characters.`);
    for (const key of Object.keys(row)) if (!ROW_FIELDS.includes(key)) errors.push(`${at} has an unknown field "${key}".`);
    return errors;
}

/** The validator of the skills domain: `slice` is the skills state. */
export function validateSkills(slice) {
    if (!isRecord(slice) || !isRecord(slice.skills)) return ['skills is not { name, skills, writes }.'];
    const errors = [];
    if (slice.name !== undefined && (typeof slice.name !== 'string' || slice.name.length > MAX_NAME)) errors.push(`skills.name is text of at most ${MAX_NAME} characters.`);
    const ids = Object.keys(slice.skills);
    if (ids.length > MAX_SKILLS) return [`skills.skills holds at most ${MAX_SKILLS} skills.`];
    for (const id of ids) errors.push(...rowProblems(id, slice.skills[id]));
    const names = ids.map(id => String(slice.skills[id]?.name ?? '').toLowerCase());
    if (new Set(names).size !== names.length) errors.push('skills.skills names a skill twice.');
    errors.push(...ledgerProblems(slice.writes, 'skills.writes'));
    errors.push(...conditionProblems(slice.condition));
    for (const key of Object.keys(slice)) if (!['name', 'skills', 'writes', 'condition'].includes(key)) errors.push(`skills has an unknown field "${key}".`);
    return errors.slice(0, 10);
}
