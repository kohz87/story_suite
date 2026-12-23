// Which mount a story line means by a name that is no mount's present one (rule mark `mountTold`): a name it had before, or its name with a second one in
// brackets, "Dapple-grey filly (Sleet)". A present name always wins, and nothing is guessed when two rows fit.

import { cleanName } from '../names.js';
import { mountKind } from '../../inventory/mount-name.js';
import { partyNames } from '../../inventory/gear/carry-parts/party-names.js';
import { nameKey } from './shared-keys.js';
import { namesMember } from './riders.js';

const BRACKETS = /^(.+?)\s*\(([^()]+)\)$/u;
// A proper name: one to four words with a capital first ("Sleet", "Queen of Thorns").
const NAME = /^\p{Lu}[\p{L}\p{M}'’-]+(?: (?:(?:of|the|von|van|de) )*\p{Lu}[\p{L}\p{M}'’-]+){0,3}$/u;
// … and not a word for how an animal is, looks or is kept.
const NO_NAME = /^(?:(?:lame|tired|sore|hurt|injured|wounded|sick|ill|dead|sold|lost|stolen|missing|hired|rented|borrowed|stabled|tethered|loaded|saddled|unsaddled|ridden|led|resting|rested|exhausted|weary|healthy|sound|unnamed|nameless|left|right|front|rear|stables?|pregnant|young|old|new|male|female|mount|riding|pack|spare|grey|gray|black|white|brown|bay|dun|roan|chestnut|dapple|piebald|skewbald|palomino|sorrel)(?: |$))+$/iu;

const MANY = Symbol('several rows');
const rowsOf = scene => Object.entries(scene?.mounts ?? {});

// The row a name fits: its present name, else the one row that had it before; MANY when several had, null for none.
function fitting(scene, name) {
    const key = nameKey(name);
    if (!key) return null;
    const now = rowsOf(scene).find(([, row]) => nameKey(row.name) === key);
    if (now) return now[0];
    const had = rowsOf(scene).filter(([, row]) => (row.was ?? []).some(old => nameKey(old) === key));
    return had.length > 1 ? MANY : had[0]?.[0] ?? null;
}

/** The key of the one mount that had this name before and has another now, or null (also when some mount has the name now). */
export function mountOnceNamed(scene, name) {
    const at = fitting(scene, name);
    return typeof at === 'string' && nameKey(scene.mounts[at].name) !== nameKey(name) ? at : null;
}

/** Whether `text` reads as an animal's own name: written as a proper name, no word for how it is or looks, and no one of the story and no place on the map. */
export function ownName(ctx, scene, text) {
    if (!NAME.test(text) || /['’]s$/u.test(text) || NO_NAME.test(text) || mountKind(text) !== null) return false;
    const ask = (name, args) => { try { return ctx.query(name, args); } catch { return null; } };
    let npcs = {};
    try { npcs = ctx.read('people')?.npcs ?? {}; } catch { npcs = {}; }
    // (nor a place on the map)
    let places = [];
    try { places = Object.values(ctx.read('atlas')?.places ?? {}).map(place => nameKey(place?.name)); } catch { places = []; }
    const present = (scene.present ?? []).map(person => (typeof person === 'string' ? person : person?.name));
    // (never the live persona name: a rename of it would change what a Re-read decides)
    const people = [...partyNames(ask, { persona: false }), ...present, ...Object.values(npcs).map(npc => npc?.name)].filter(name => typeof name === 'string' && name);
    return !places.includes(nameKey(text)) && !namesMember(text, people) && !namesMember(scene.place?.name, [text]);
}

// Whether the bracket's other part names the animal: its own name, and no place or rider the line or a row says a mount is with.
const namesIt = (ctx, scene, text, where) => ownName(ctx, scene, text) && ![where, ...rowsOf(scene).map(([, row]) => row.where)].some(said => namesMember(said, [text]));

/**
 * `{ key, once, old, name }` for the mount a line means by `written`, or null when none or more than one fits: `once`, the name is one it had before; `old`, so is every
 * part of it that fits (also in brackets); `name`,
 * the proper name in brackets it is to take now, else null. `where`: the line's own.
 */
export function mountMeant(ctx, scene, written, where = '') {
    const at = fitting(scene, written);
    if (at === MANY) return null;
    const had = (key, text) => nameKey(scene.mounts[key].name) !== nameKey(text);
    if (at !== null) return { key: at, once: had(at, written), old: had(at, written), name: null };
    const parts = BRACKETS.exec(written)?.slice(1).map(cleanName);
    if (!parts) return null;
    const found = parts.map(part => fitting(scene, part));
    const keys = new Set(found.filter(key => key !== null));
    if (keys.size !== 1 || keys.has(MANY)) return null;
    const [key] = keys;
    const row = scene.mounts[key];
    const known = found.findIndex(each => each !== null);
    const other = parts[1 - known];
    const takes = found[1 - known] === null && nameKey(parts[known]) === nameKey(row.name) && namesIt(ctx, scene, other, where);
    return { key, once: false, old: parts.every(part => had(key, part)), name: takes ? other : null };
}
