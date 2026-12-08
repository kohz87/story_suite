// Story Director v2, chronicle part: shared primitive type guards and string helpers. Pure.

export const isInt = value => Number.isSafeInteger(value);
export const isRecord = value => value !== null && typeof value === 'object' && !Array.isArray(value);
export const text = value => (typeof value === 'string' ? value : '');
// (what Array.from(text).length counts, without the array: the UTF-16 length less each surrogate pair)
export function codePoints(value) {
    const string = text(value);
    let count = string.length;
    for (let i = 0; i < string.length - 1; i++) {
        const high = string.charCodeAt(i);
        if (high < 0xD800 || high > 0xDBFF) continue;
        const low = string.charCodeAt(i + 1);
        if (low >= 0xDC00 && low <= 0xDFFF) { count--; i++; }
    }
    return count;
}
