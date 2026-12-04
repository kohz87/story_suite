// The job: the abilities list of a world-pack cast entry, each ability with its optional rank and strain cost (pack format 4). Pure.
// A plain ability is { name, description } and stays that way. A ranked one adds `rank` (a rank word from Novice to Legend, any case, or a
// whole number from 0 to 6: stored as the position, Novice left out) and `cost` (free, straining or very straining: free left out). A row that
// does not check refuses its person alone, through `say(field, message, code)`, like the other list fields of a cast entry.

import { WORLD_CAST_LIMITS } from '../../limits.js';
import { oneLine } from '../../../core/text.js';
import { RANK_NAMES, rankIndexOf } from '../../../modules/skills/ranks.js';
import { costOf } from '../../../modules/skills/strain.js';
import { isObject } from '../core.js';
import { plain } from './cast-fields.js';

const FIELDS = Object.freeze(['name', 'description', 'rank', 'cost']);
const LINE = WORLD_CAST_LIMITS.line;

// The rank position a `rank` value names: absent is Novice (0), a rank word or a whole number 0..6 is its position, anything else is null.
function rankOf(value) {
    if (value === undefined) return 0;
    if (typeof value === 'string') return rankIndexOf(value);
    return Number.isSafeInteger(value) && value >= 0 && value < RANK_NAMES.length ? value : null;
}

// One ability row checked: the kept row, or null after `say` has named the field that does not read.
function oneAbility(entry, at, say) {
    for (const key of Object.keys(entry)) {
        if (!FIELDS.includes(key)) {
            say(`${at}.${key}`, `"${key}" is not a field here (expected ${FIELDS.join(', ')}).`, 'UNKNOWN_FIELD');
            return null;
        }
    }
    for (const key of ['name', 'description']) {
        if (!plain(entry[key], LINE)) {
            say(`${at}.${key}`, `${at}.${key} must be plain text of 1 to ${LINE} characters.`);
            return null;
        }
    }
    const rank = rankOf(entry.rank);
    if (rank === null) {
        say(`${at}.rank`, `${at}.rank must be a rank (Novice, Apprentice, Adept, Expert, Master, Grandmaster or Legend) or a whole number from 0 to ${RANK_NAMES.length - 1}.`);
        return null;
    }
    const cost = entry.cost === undefined ? 'free' : costOf(entry.cost);
    if (cost === null) {
        say(`${at}.cost`, `${at}.cost must be free, straining or very straining.`);
        return null;
    }
    return {
        name: oneLine(entry.name),
        description: oneLine(entry.description),
        ...(rank ? { rank } : {}),
        ...(cost !== 'free' ? { cost } : {}),
    };
}

/** The kept abilities of a cast entry (`value` as the pack wrote it, absent is none); a row that does not check is refused through `say`. */
export function checkAbilities(value, say) {
    if (value === undefined) return [];
    if (!Array.isArray(value) || value.length > WORLD_CAST_LIMITS.abilities) {
        say('abilities', `abilities must be a list of at most ${WORLD_CAST_LIMITS.abilities} entries.`);
        return [];
    }
    return value.flatMap((entry, n) => {
        const at = `abilities[${n}]`;
        if (!isObject(entry)) {
            say(at, `${at} must be an object of name, description, and optionally rank and cost.`);
            return [];
        }
        const row = oneAbility(entry, at, say);
        return row ? [row] : [];
    });
}
