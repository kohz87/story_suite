// Comparing category paths (H17). Groups are not stored: a group is the set of items whose path starts with the same levels. Levels compare
// without case (Bows and bows are one group). Pure.

/** The key a path is compared by: its levels lower-cased and joined by a character no level can hold. */
export function pathKey(path) {
    return (Array.isArray(path) ? path : []).map(level => String(level).toLowerCase()).join('\u0001');
}
