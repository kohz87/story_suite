// The place an edited-out line had put on the map (owner, 23 Dec): a Re-read keeps the steps that ran between two replies, `atlas.visit` among them, so
// a place whose only line the reader took out of the reply stayed on the map. The host asks here, for each step it keeps (hooks.outdated,
// core/turn/outdated-steps.js), whether the step has lost what it stood on. Pure; it only answers.

import { parseLocation } from '../places.js';
import { keyOf } from './domain.js';
import { scenePlace } from './note.js';
import { packPlace, packWorld } from './world.js';

const PLACES = '/domains/atlas/places/';
const KEYS = '/domains/atlas/keys/';
const REFS = '/domains/atlas/placeRefs/';
// What only notes where a day or a reply was spent, written from the text as it was: the diary and the pulse's log. A place named there alone is not in use.
const NOTED = ['/domains/chronicle/days', '/domains/chronicle/dayFacts', '/domains/director/pulse'];
const noted = path => NOTED.some(base => path === base || path.startsWith(`${base}/`));
const under = (op, base) => (op?.op === 'add' && String(op.path).startsWith(base) ? op.path.slice(base.length).replace(/~1/g, '/').replace(/~0/g, '~') : null);
const escaped = text => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Whether a text anywhere in `value`, an object's own keys too, passes `test`. `path`: where the value is in the story (null: nowhere).
function some(value, test, path = null) {
    if (typeof value === 'string') return test(value);
    if (!value || typeof value !== 'object' || (path !== null && noted(path))) return false;
    if (Array.isArray(value)) return value.some(each => some(each, test));
    return Object.entries(value).some(([key, each]) => test(key) || some(each, test, path === null ? null : `${path}/${key}`));
}

/**
 * `hooks.outdated`: true for an `atlas.visit` that put a place on the map which the reply, as it reads now, does not go to, and which nothing else
 * names or uses: no line of any reply, no change stored elsewhere in the chat (a road, a thing left there, a mount, a person's place, a place told
 * from it, the reader's own Edit; what only notes the day apart) and nothing in the story as it stands there. A place a pack has always stays. A name that is also a plain word
 * ("Camp") counts as named wherever the word stands: then the place stays, as it did. A spot is named by its own name too ("Deep Cave" for "Sails / Deep Cave"),
 * as the story writes it.
 */
export function outdated(view, { receipt, ops = [], elsewhere }) {
    if (receipt?.type !== 'atlas.visit') return false;
    const made = ops.filter(op => under(op, PLACES) && !under(op, PLACES).includes('/')).map(op => op.value);
    if (!made.length) return false;
    const pack = packWorld(view.query ?? null);
    const ids = new Set(made.map(place => place.id));
    if (made.some(place => packPlace(pack, place.name)) || ops.some(op => ids.has(under(op, REFS)) && op.value !== under(op, REFS))) return false;
    const names = new Set([...made.flatMap(place => [place.name, place.name.split(' / ').at(-1)]).map(keyOf).filter(Boolean), ...ops.filter(op => ids.has(op.value) && under(op, KEYS)).map(op => under(op, KEYS))]);
    if (names.has(keyOf(parseLocation(scenePlace(view).name).name))) return false;
    const named = new RegExp(`(?<![\\p{L}\\p{N}])(?:${[...names].map(escaped).join('|')})(?![\\p{L}\\p{N}])`, 'u');
    // ("the Stone Ring's gate" names it too)
    const uses = text => [...ids].some(id => text.includes(id)) || named.test(keyOf(text)) || (/['’]s(?!\p{L})/iu.test(text) && named.test(keyOf(text.replace(/['’]s(?!\p{L})/giu, ''))));
    const { lines, changes } = elsewhere();
    return !some(lines, uses) && !changes.some(op => !noted(String(op?.path)) && some(op, uses)) && !some(view.state?.domains, uses, '/domains');
}
