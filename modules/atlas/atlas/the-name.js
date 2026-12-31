// One place said with and without "the" ("Shorn / Wain & Trough" is "Shorn / The Wain & Trough"; static rule mark `theName`). Pure.

import { keyOf } from './domain.js';

const bare = name => String(name ?? '').split(' / ').map(part => keyOf(part).replace(/^the /, '')).join(' / ');

/** The one of `names` that is `name` but for a leading "the", or `name` itself: when it is among them as written, when none is, or when two different ones are. */
export function sameButThe(names, name) {
    const key = keyOf(name), want = bare(name);
    if (!want) return name;
    const found = new Map(names.filter(each => typeof each === 'string' && bare(each) === want).map(each => [keyOf(each), each]));
    return found.size === 1 && !found.has(key) ? [...found.values()][0] : name;
}
