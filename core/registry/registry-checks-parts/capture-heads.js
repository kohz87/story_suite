// Reads the stray-line heads and grammar line a capture kind declares.

/**
 * `hostVersion`: the Story Suite version (core/version.js SUITE_VERSION), checked against each module's
 * `requires.storyBlock`; null skips that check (a registry built outside the host). `oldHostVersion`: the old Story Block number
 * (runtime-parts/version.js HOST_VERSION); a refused range it meets is told as one written for that old number.
 * `warn(message)`: where definition warnings and failed initial() calls go (default console.warn).
 */
/** The heads a kind names for stray lines (`heads`: ['+ event', '- event']): only well-formed "op kind" strings, or "op kind #" (a stray line of it is taken only when a number follows the kind); [] for none. */
export function headsOf(spec) {
    return Array.isArray(spec?.heads) ? spec.heads.filter(head => typeof head === 'string' && /^[+\-~!?] \p{L}[\p{L}\p{N}_-]*(?: #)?$/u.test(head)) : [];
}

/**
 * A capture kind's grammar line: its text, or what its function answers now (one line of text; '' when it answers anything else).
 * `hint` (optional) is what the prompt being built tells the function (prompt.js assemble: { view, rolled }); without it the line is the full one.
 */
export function grammarOf(spec, hint) {
    let line = spec?.grammar;
    if (typeof line === 'function') {
        try { line = line(hint); } catch { line = ''; }
    }
    line = typeof line === 'string' ? line.trim() : '';
    return /\n/.test(line) ? '' : line;
}
