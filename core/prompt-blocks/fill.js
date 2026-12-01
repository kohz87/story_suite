// Story Suite v2: the value tokens in a prompt block. `[[name]]` is replaced by its value (a count or a length the code knows); a name with no value stays as written.
// The double square brackets do not collide with the {{user}} and {{char}} macros that are filled later.

const TOKEN = /\[\[([a-z][a-z0-9_]*)\]\]/g;

/** `text` with each `[[name]]` that has a value in `values` (an object) replaced by String(value). */
export function fillTokens(text, values = {}) {
    const given = values && typeof values === 'object' ? values : {};
    return String(text ?? '').replace(TOKEN, (whole, name) => (Object.hasOwn(given, name) ? String(given[name]) : whole));
}

/** The distinct token names in `text`, in first-seen order. */
export function tokenNames(text) {
    return [...new Set([...String(text ?? '').matchAll(TOKEN)].map(match => match[1]))];
}
