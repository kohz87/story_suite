// Story Suite v2: a change line whose kind word is glued to the next word ("! beatDawn Gate Tally — …" is "! beat Dawn Gate Tally — …").

import { stripDecoration, stripMarkdown } from './decoration.js';
import { parseLine } from './parse-line.js';

// The op, then a lower-case word glued to a word that starts upper-case: the only glue read, so "! beatdawn" or "! Grey Ledger" stays as written.
const GLUED = /^([+\-~!?])\s*(\p{Ll}+)(\p{Lu}.*)$/su;

/**
 * `line` (a parsed change line) read with its kind word apart, when the lower-case start of its first word is a kind `known(word)` keeps and
 * the rest starts upper-case: the line as if written "op kind Rest", its `raw` that text. null for any other line (the line stays as written).
 * Read only under the `kindGlued` rule mark (turn/rule-marks.js): an older reply's Re-read keeps such a line unused.
 */
export function ungluedLine(line, known) {
    const found = GLUED.exec(stripDecoration(stripMarkdown(line?.raw ?? '').trim()).trim());
    if (!found || !known(found[2])) return null;
    const raw = `${found[1]} ${found[2]} ${found[3]}`;
    const parsed = parseLine(raw);
    return parsed.error ? null : { ...line, ...parsed, raw };
}
