// The job: checking a world cast entry's forms, `[{ name, look, body?, portrait? }]` (body "same" or "own"; limits-parts/cast-forms.js). Pure.
// Returns the kept rows; `say(field, message)` collects a Problem for the entry.

import { CAST_FORM_BODIES, CAST_FORM_FIELDS, PORTRAIT_NAME, WORLD_CAST_LIMITS } from '../../limits.js';
import { oneLine } from '../../../core/text.js';
import { isObject } from '../core.js';
import { plain } from './cast-fields.js';

/** The entry's forms as `[{ name, look, body?, portrait? }]`; a bad row is left out with a Problem. */
export function castFormRows(value, say) {
    const max = WORLD_CAST_LIMITS.forms;
    if (!Array.isArray(value) || value.length > max) return say('forms', `forms must be a list of at most ${max} entries.`), [];
    return value.flatMap((entry, n) => {
        const at = `forms[${n}]`;
        if (!isObject(entry)) return say(at, `${at} must be an object of ${CAST_FORM_FIELDS.join(', ')}.`), [];
        for (const key of Object.keys(entry)) if (!CAST_FORM_FIELDS.includes(key)) say(`${at}.${key}`, `"${key}" is not a field here (expected ${CAST_FORM_FIELDS.join(', ')}).`, 'UNKNOWN_FIELD');
        const bad = ['name', 'look'].find(key => !plain(entry[key], WORLD_CAST_LIMITS.line));
        if (bad) return say(`${at}.${bad}`, `${at}.${bad} must be plain text of 1 to ${WORLD_CAST_LIMITS.line} characters.`), [];
        if (entry.body !== undefined && !CAST_FORM_BODIES.includes(entry.body)) return say(`${at}.body`, `${at}.body must be "same" (only what the form changes on their own body) or "own" (a different body in full).`), [];
        if (entry.portrait !== undefined && !(typeof entry.portrait === 'string' && PORTRAIT_NAME.test(entry.portrait))) return say(`${at}.portrait`, `${at}.portrait must be the name of an image file beside the pack, like "lothar-wolf.webp".`), [];
        return [{ name: oneLine(entry.name), look: oneLine(entry.look), ...(entry.body ? { body: entry.body } : {}), ...(entry.portrait ? { portrait: entry.portrait } : {}) }];
    });
}
