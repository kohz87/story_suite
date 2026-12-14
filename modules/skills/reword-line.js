// The `~ skill` change line: `~ skill Name | name: New name | desc: new words` renames or rewords a skill the reader has, when they asked for it in the
// message the reply answers. A line nobody asked for is refused, so the story never renames a skill by itself.

import { MAX_NAME } from './ids.js';
import { cleanText } from './shape.js';
import { labelOf } from './line-labels.js';
import { findSkill } from './state.js';

const ASKS = /(?:^| )(?:re ?name[ds]?|renaming|re ?word(?:ed|ing)?|re ?writ(?:e|ten|ing)|re ?phrase|re ?describe|call(?:ed)?|change[ds]?|changing|update[ds]?|updating|edit(?:ed)?|replace|describe|description|desc|wording|instead)(?= |$)/;
const fold = text => ` ${String(text ?? '').normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim()} `;

/** Whether `said`, the reader's message, asks for it: it names the skill, and gives the new name or a word of asking. Pure. */
export function asksReword(said, { name, next = '' }) {
    const words = fold(said);
    const has = text => Boolean(fold(text).trim()) && words.includes(fold(text));
    return has(name) && (has(next) || ASKS.test(words.trimEnd()));
}

/** Applies one `~ skill` line: a `skills.reword` under the reply's evidence. */
export function applyRewordLine(ctx, line) {
    const name = cleanText(line?.name, MAX_NAME + 1);
    const next = labelOf(line, 'name') || undefined;
    const description = labelOf(line, 'desc') || undefined;
    if (!name || (next === undefined && description === undefined)) ctx.fail('INVALID', 'A ~ skill line names a skill you have and gives its new name or words.');
    const row = findSkill(ctx.read('skills'), { name });
    if (!row) ctx.fail('NOT_FOUND', `The reader has no skill called ${name.slice(0, MAX_NAME)}.`);
    if (!asksReword(ctx.chat?.lastUser, { name: row.name, next })) ctx.fail('REFUSED', `${row.name} stays as it is: your message did not ask to change it. You can change it under You, Edit.`);
    return ctx.call('skills.reword', { skill: row.id, ...(next === undefined ? {} : { name: next }), ...(description === undefined ? {} : { description }) });
}
