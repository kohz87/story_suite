// The job: the fields of a start line beside its place, which say how the reader's character starts (`age`, `body`, `always`, `outfit`) and their purse
// (`money`): what each may hold, reading one, and writing a greeting's. The pack checker, the writer and the reader of the line all ask here. Pure.

import { GAME_START_LIMITS } from '../../packs/limits-parts/game-start.js';

/** What a greeting's `you` may hold, in the order the line is written: a number's largest value, or a text's most characters. */
export const START_YOU = Object.freeze({ age: Object.freeze({ max: 999 }), body: Object.freeze({ chars: 300 }), always: Object.freeze({ chars: 120 }), outfit: Object.freeze({ chars: 60 }) });

const RULES = { ...START_YOU, money: { max: GAME_START_LIMITS.money } };
// What would end the field, the line or the comment, be a macro or be no plain text (control characters and every line break).
const PLAIN = /^[^|<>{}\p{Cc}\p{Zl}\p{Zp}]*$/u;

/** Why `value` cannot be the field `key` (one of START_YOU's, or `money`), in words that follow the key's name, or '' when it can. */
export function startFieldProblem(key, value) {
    const { max, chars } = RULES[key];
    if (max !== undefined) return Number.isInteger(value) && value >= 0 && value <= max ? '' : `must be a whole number from 0 to ${max}.`;
    const text = typeof value === 'string' ? value.trim() : '';
    if (!/[\p{L}\p{N}]/u.test(text) || [...text].length > chars) return `must be text of 1 to ${chars} characters.`;
    return PLAIN.test(value) ? '' : 'must be one line of plain text without |, <, >, { or }.';
}

/** One written field, `key` in any letter case: `{ key, value }`, `{ key, problem }` for a value it cannot hold, or null when it is none of these fields. */
export function readStartField(word, text) {
    const key = word.toLowerCase();
    if (!Object.hasOwn(RULES, key)) return null;
    const value = RULES[key].max === undefined ? text : /^\d+$/.test(text) ? Number(text) : NaN;
    const problem = startFieldProblem(key, value);
    return problem ? { key, problem } : { key, value };
}

/** The fields of a greeting (`{ you?, money? }`) as they stand in its line, ` | age: 35 | money: 0` ('' for none), or null when one cannot be written. */
export function writeStartFields({ you, money }) {
    if (you !== undefined && (you === null || typeof you !== 'object' || Array.isArray(you) || Object.keys(you).some(key => !Object.hasOwn(START_YOU, key)))) return null;
    const written = [...Object.keys(START_YOU).map(key => [key, you?.[key]]), ['money', money]].filter(([, value]) => value !== undefined);
    if (written.some(([key, value]) => startFieldProblem(key, value))) return null;
    return written.map(([key, value]) => ` | ${key}: ${String(value).trim()}`).join('');
}
