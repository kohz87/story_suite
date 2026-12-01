// The label of a parsed change line (`| cost: free`): the label's text by its name, any case, or undefined when the line has none. Pure.

/** The text of the label `key` on `line` (its `labels` record), trimmed, or undefined. */
export function labelOf(line, key) {
    const found = Object.entries(line?.labels ?? {}).find(([name]) => String(name).trim().toLowerCase() === key);
    return found === undefined ? undefined : String(found[1] ?? '').trim();
}
