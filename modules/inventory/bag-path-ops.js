// Comparing and renaming category paths (H17). Groups are not stored: a group is the set of items whose path starts with the same levels,
// so these are the only operations a group needs. Levels compare without case (Bows and bows are one group). Pure.

/** The key a path is compared by: its levels lower-cased and joined by a character no level can hold. */
export function pathKey(path) {
    return (Array.isArray(path) ? path : []).map(level => String(level).toLowerCase()).join('\u0001');
}

/** True when `path` is `prefix` or lies inside it (its first levels are the prefix's, case aside). An empty prefix is every path. */
export function isUnder(path, prefix) {
    const levels = Array.isArray(path) ? path : [];
    if (prefix.length > levels.length) return false;
    return prefix.every((level, index) => String(level).toLowerCase() === String(levels[index]).toLowerCase());
}

/**
 * The path with the group `from` renamed to `to`: a path inside `from` keeps the levels below it. A path outside `from` is returned as it is.
 * (The caller checks that the result has at most three levels, with `parseBagPath`.)
 */
export function renameUnder(path, from, to) {
    if (!isUnder(path, from)) return path;
    return [...to, ...path.slice(from.length)];
}
