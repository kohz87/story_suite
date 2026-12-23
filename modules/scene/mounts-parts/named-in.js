// The name a mount line's `where` gives the animal in brackets: "penned at Hay Croft (named Asta, bonded to Rav)", "(now called Asta)" (rule mark `mountPlace`).
// Under the `mountWhole` mark a bracket after a place that has names and is given none ("at the inn (named The Brass Eel)"), a name with "The" and a bare "called"
// name the place, not the animal. "(Az's mare, Clover)" is not read: too loose. A name the mount had before never comes back this way: the reader or the story changed it since.

import { cleanName } from '../names.js';
import { MAX_NAME } from './caps-text.js';
import { ownName } from './known-name.js';
import { nameKey } from './shared-keys.js';

const NAMED = /\(\s*(?:now\s+)?(?:named|called)\s+([^(),;]+?)\s*(?:[,;)]|$)/iu;
// The name of the place the words before the bracket end in, not the animal's: "at the inn (named …", "outside a small village (named …".
const NAMES_PLACE = /(?<!\p{L})(?:inn|tavern|alehouse|taproom|pub|hostel|lodge|house|hall|shop|farm|farmstead|homestead|croft|mill|smithy|forge|ferry|barge|ship|village|hamlet|town|city|fort|ward|district|street|lane|square|market)\s*$/u;
const placesName = (where, at) => NAMES_PLACE.test(where.slice(0, at.index)) || /^\(\s*(?:called\s|(?:now\s+)?(?:named|called)\s+the\s)/iu.test(at[0]);

/** The new name `where` gives the mount the line names (`row` its row, or null when the line makes it), or null: none, its own already, one it had, another mount's, or no proper name. */
export function namedIn(ctx, scene, row, written, where) {
    if (!ctx.carrier?.rules?.includes('mountPlace')) return null;
    const at = NAMED.exec(String(where ?? ''));
    if (at && ctx.carrier.rules.includes('mountWhole') && placesName(String(where), at)) return null;
    const name = cleanName(at?.[1] ?? '');
    if (!name || Array.from(name).length > MAX_NAME) return null;
    const key = nameKey(name);
    const taken = [row?.name ?? written, ...(row?.was ?? []), ...Object.values(scene?.mounts ?? {}).map(each => each.name)];
    return taken.some(each => nameKey(each) === key) || !ownName(ctx, scene, name) ? null : name;
}
