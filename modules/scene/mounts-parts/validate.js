// Checks the scene's mounts record (the §2.5 validator).

import { isPlainObject } from '../domains/common.js';
import { trimText } from '../names.js';
import { nameKey } from './shared-keys.js';
import { MAX_DESC, MAX_WAS } from './caps-told.js';
import { MAX_ROWS, MAX_COUNT, MAX_PACE, MAX_CARRY } from './caps-count.js';
import { MAX_NAME as MAX_PLACE } from '../constants.js';
import { MAX_NAME, MAX_KIND, MAX_CONDITION, MAX_WHERE } from './caps-text.js';

// `age: [{ year, month, day, about? }]` or `[{ months, about? }]` (age.js).
function ageOk(age) {
    const [kept] = Array.isArray(age) && age.length === 1 ? age : [];
    if (!isPlainObject(kept) || (kept.about !== undefined && kept.about !== true)) return false;
    if (kept.months !== undefined) return Number.isSafeInteger(kept.months) && kept.months >= 0;
    return [kept.year, kept.month, kept.day].every(Number.isSafeInteger) && kept.month >= 1 && kept.day >= 1;
}

/** §2.5 validator for the scene's mounts (called with the scene slice): [] when fine, else plain sentences. */
export function validateMounts(slice) {
    const mounts = slice?.mounts;
    if (mounts === undefined) return [];
    if (!isPlainObject(mounts)) return ['The mounts are not a record.'];
    const errors = [];
    const keys = Object.keys(mounts);
    if (keys.length > MAX_ROWS) errors.push(`At most ${MAX_ROWS} mounts can be kept.`);
    const seen = new Set();
    for (const key of keys) {
        const row = mounts[key];
        if (!isPlainObject(row)) {
            errors.push('A mount is not a record.');
            continue;
        }
        if (typeof row.name !== 'string' || !row.name.trim()) errors.push('A mount has no name.');
        else {
            if (Array.from(row.name).length > MAX_NAME) errors.push(`The mount "${trimText(row.name, 30)}" has a name longer than ${MAX_NAME} characters.`);
            if (seen.has(nameKey(row.name))) errors.push(`${row.name} is listed as a mount twice.`);
            seen.add(nameKey(row.name));
        }
        const label = typeof row.name === 'string' && row.name.trim() ? trimText(row.name, 30) : 'A mount';
        for (const [field, max] of [['kind', MAX_KIND], ['condition', MAX_CONDITION], ['where', MAX_WHERE]]) {
            if (typeof row[field] !== 'string') errors.push(`${label}'s ${field} is not text.`);
            else if (Array.from(row[field]).length > max) errors.push(`${label}'s ${field} is longer than ${max} characters.`);
        }
        if (!Number.isSafeInteger(row.count) || row.count < 1 || row.count > MAX_COUNT) errors.push(`${label}'s count is not a whole number from 1 to ${MAX_COUNT}.`);
        if (!Number.isSafeInteger(row.pace) || row.pace < 1 || row.pace > MAX_PACE) errors.push(`${label}'s pace is not a whole number from 1 to ${MAX_PACE} km a day.`);
        if (row.carry !== undefined && (!Number.isSafeInteger(row.carry) || row.carry < 1 || row.carry > MAX_CARRY)) errors.push(`${label}'s carry is not a whole number from 1 to ${MAX_CARRY}.`);
        if (row.placed !== undefined && row.placed !== true) errors.push(`${label}'s mark for a place typed by hand is not true.`);
        if (row.wroteAt !== undefined && (typeof row.wroteAt !== 'string' || !row.wroteAt.trim() || Array.from(row.wroteAt).length > MAX_PLACE)) errors.push(`${label}'s place where its where was told is not a place's name.`);
        if (row.desc !== undefined && (typeof row.desc !== 'string' || !row.desc || Array.from(row.desc).length > MAX_DESC)) errors.push(`${label}'s description is not 1 to ${MAX_DESC} characters.`);
        if (row.was !== undefined && !(Array.isArray(row.was) && row.was.length <= MAX_WAS && row.was.every(name => typeof name === 'string' && name.trim() && Array.from(name).length <= MAX_NAME))) errors.push(`${label}'s earlier names are not a list of at most ${MAX_WAS} names.`);
        if (row.age !== undefined && !ageOk(row.age)) errors.push(`${label}'s age is not a date or a number of months.`);
    }
    return errors;
}
