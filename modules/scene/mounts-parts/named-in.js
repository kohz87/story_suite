// The name a mount line's `where` gives the animal in brackets: "penned at Hay Croft (named Asta, bonded to Rav)", "(now called Asta)" (rule mark `mountPlace`).
// "(Az's mare, Clover)" is not read: too loose. A name the mount had before never comes back this way: the reader or the story changed it since.

import { cleanName } from '../names.js';
import { MAX_NAME } from './caps-text.js';
import { ownName } from './known-name.js';
import { nameKey } from './shared-keys.js';

const NAMED = /\(\s*(?:now\s+)?(?:named|called)\s+([^(),;]+?)\s*(?:[,;)]|$)/iu;

/** The new name `where` gives the mount the line names (`row` its row, or null when the line makes it), or null: none, its own already, one it had, another mount's, or no proper name. */
export function namedIn(ctx, scene, row, written, where) {
    if (!ctx.carrier?.rules?.includes('mountPlace')) return null;
    const name = cleanName(NAMED.exec(String(where ?? ''))?.[1] ?? '');
    if (!name || Array.from(name).length > MAX_NAME) return null;
    const key = nameKey(name);
    const taken = [row?.name ?? written, ...(row?.was ?? []), ...Object.values(scene?.mounts ?? {}).map(each => each.name)];
    return taken.some(each => nameKey(each) === key) || !ownName(ctx, scene, name) ? null : name;
}
