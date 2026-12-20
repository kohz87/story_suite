// NPC State: hiding hidden notes in a logged text (Diagnostics › Model calls). Pure; the notes come from call-redact.js.

export const HIDDEN_NOTE = '(hidden note)';
const PREFIX = 24;   // a note is found by its first 24 letters (spaces not counted): a text sent cut, or with its spaces joined, still shows its start
const SHORTEST = 8;  // a note with fewer letters than this is not looked for (it would hide ordinary words)

const space = code => code === 32 || (code >= 9 && code <= 13) || code === 0xa0 || code === 0x1680 || (code >= 0x2000 && code <= 0x200a) || code === 0x2028 || code === 0x2029 || code === 0x202f || code === 0x205f || code === 0x3000 || code === 0xfeff;
// Every kind of quote or apostrophe, curly or straight, is one letter; a backslash (a JSON escape) is not a letter.
const quote = code => code === 34 || code === 39 || code === 96 || code === 0xab || code === 0xbb || code === 0x2bc || (code >= 0x2018 && code <= 0x201f) || code === 0x2032 || code === 0x2033;

/** `source` as it is compared: no spaces, no backslashes, one kind of quote, lower case. With `track`, also `at` (where each letter stood) and `breaks` (where its lines end, in the result). */
function fold(source, track) {
    const lower = source.toLowerCase();
    const same = lower.length === source.length;
    const at = track ? new Int32Array(source.length * 3) : null;
    const breaks = [];
    let flat = '';
    let n = 0;
    for (let i = 0; i < source.length; i += 1) {
        const code = source.charCodeAt(i);
        if (space(code)) { if (track && (code === 10 || code === 13)) breaks.push(n); continue; }
        if (code === 92) continue;
        const letter = quote(code) ? '\'' : same ? lower[i] : source[i].toLowerCase();
        if (track) for (let k = 0; k < letter.length; k += 1) at[n + k] = i;
        n += letter.length;
        flat += letter;
    }
    return { flat, at, breaks };
}

/**
 * `text` with every hidden note hidden: from where a note's first 24 letters stand to the end of that note or of its line, whichever comes
 * first, each such stretch (overlaps joined) replaced by "(hidden note)". Spaces, line breaks, backslashes (JSON escapes), the kind of quote and
 * capitals are not compared, so a joined, re-wrapped, escaped or re-cased note is found; each line of a note of several lines is looked for on its own;
 * a note cut short is hidden as far as it goes. `notes`: texts. One pass over the text, one search per note line.
 */
export function hideNotes(text, notes) {
    const source = String(text ?? '');
    const needles = new Set();
    for (const note of Array.isArray(notes) ? notes : []) {
        if (typeof note !== 'string') continue;
        for (const line of [note, ...note.split(/\r\n|[\r\n\u2028\u2029]/u)]) {
            const { flat } = fold(line, false);
            if (flat.length >= SHORTEST) needles.add(flat);
        }
    }
    if (!needles.size || !source) return source;
    // The text as compared (`flat`), where each of its letters stood (`at`), and where its lines end (`breaks`, in `flat`).
    const { flat, at, breaks } = fold(source, true);
    const lineEnd = from => {
        let lo = 0;
        let hi = breaks.length;
        while (lo < hi) { const mid = (lo + hi) >> 1; if (breaks[mid] > from) hi = mid; else lo = mid + 1; }
        return lo < breaks.length ? breaks[lo] : flat.length;
    };
    const spans = [];
    for (const note of needles) {
        const length = note.length;
        const head = note.slice(0, PREFIX);
        for (let from = flat.indexOf(head); from >= 0; from = flat.indexOf(head, from + 1)) {
            const end = Math.min(from + length, lineEnd(from));
            if (end > from) spans.push([from, end]);
        }
    }
    if (!spans.length) return source;
    spans.sort((a, b) => a[0] - b[0] || b[1] - a[1]);
    let out = '';
    let done = 0;
    let [start, stop] = spans[0];
    const put = () => {
        const first = at[start];
        out += source.slice(done, first) + HIDDEN_NOTE;
        done = at[stop - 1] + 1;
    };
    for (const [from, to] of spans.slice(1)) {
        if (from < stop || (from === stop && at[from] === at[stop - 1] + 1)) { stop = Math.max(stop, to); continue; }
        put();
        [start, stop] = [from, to];
    }
    put();
    return out + source.slice(done);
}

/** The end of the JSON value that starts at `from` (an array, object or string; unclosed: the end of the text), or `from` for any other value. */
function valueEnd(text, from) {
    const open = text[from];
    if (open !== '[' && open !== '{' && open !== '"') return from;
    let depth = 0;
    let quoted = false;
    for (let i = from; i < text.length; i += 1) {
        const char = text[i];
        if (quoted) { if (char === '\\') i += 1; else if (char === '"') { quoted = false; if (!depth) return i + 1; } continue; }
        if (char === '"') quoted = true;
        else if (char === '[' || char === '{') depth += 1;
        else if ((char === ']' || char === '}') && !--depth) return i + 1;
    }
    return text.length;
}

/** `text` with the value of every "secrets" field (an array, object or string; cut off or not) replaced by a quoted "(hidden note)". */
export function hideSecretsFields(text) {
    const source = String(text ?? '');
    if (!source.includes('"secrets"')) return source;
    let out = '';
    let done = 0;
    for (const found of source.matchAll(/"secrets"\s*:\s*/gu)) {
        const start = found.index + found[0].length;
        if (start < done) continue;
        const end = valueEnd(source, start);
        if (end === start) continue;
        out += `${source.slice(done, start)}"${HIDDEN_NOTE}"`;
        done = end;
    }
    return out + source.slice(done);
}
