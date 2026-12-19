// The `~ skill` change line: `~ skill Name | name: New name | desc: new words` renames or rewords a skill the reader has, when the message the reply answers
// asks for it (reword-asked.js). Only the part asked for is taken; a line nobody asked for is refused, so the story never renames a skill by itself.

import { MAX_NAME } from './ids.js';
import { cleanText } from './shape.js';
import { labelOf } from './line-labels.js';
import { skillCalled } from './former.js';
import { companionOf } from './who-line.js';
import { rewordAsked } from './reword-asked.js';

/** Applies one `~ skill` line: a `skills.reword` with the parts the reader asked for. */
export function applyRewordLine(ctx, line) {
    const name = cleanText(line?.name, MAX_NAME + 1);
    const next = labelOf(line, 'name') || undefined;
    const description = labelOf(line, 'desc') || undefined;
    if (!name || (next === undefined && description === undefined)) ctx.fail('INVALID', 'A ~ skill line names a skill you have and gives its new name or words.');
    if (companionOf(ctx, line)) ctx.fail('REFUSED', 'Only your own skills are renamed this way; change a companion\'s in their dossier.');
    const row = skillCalled(ctx.read('skills'), name);
    if (!row) ctx.fail('NOT_FOUND', `The reader has no skill called ${name.slice(0, MAX_NAME)}.`);
    const asked = rewordAsked(ctx.chat?.lastUser, row, { next, description });
    if (!asked.name && !asked.description) ctx.fail('REFUSED', `${row.name} stays as it is: your message did not ask to change it. You can change it under You, Edit.`);
    const done = ctx.call('skills.reword', { skill: row.id, ...(asked.name ? { name: next } : {}), ...(asked.description ? { description } : {}) });
    // (a part the line gave and nobody asked for is said, not taken)
    const left = [next !== undefined && !asked.name ? 'the name' : '', description !== undefined && !asked.description ? 'the description' : ''].filter(Boolean);
    return left.length && done.summary ? { ...done, summary: `${done.summary} You did not ask to change ${left[0]}, so it stays.` } : done;
}
