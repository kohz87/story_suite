// `| who: Name` on a `~ practice` or `~ train` line (rule mark skillsPass): a person travelling with the reader practises, not the reader. The
// name is read as a check's `who:` is (checks/capture.js rollerOf): the reader's own name keeps the line the reader's.

import { rollerOf } from '../checks/capture.js';
import { ask } from './ask.js';
import { labelOf } from './line-labels.js';
import { passOn } from './numbers.js';

/** → null when the line is the reader's (no mark, no `who:`, or it names the reader), else the dossier's id of the person travelling with them. */
export function companionOf(ctx, line) {
    const name = passOn(ctx) ? String(labelOf(line, 'who') ?? '').trim() : '';
    if (!name) return null;
    const roller = rollerOf(ctx, name);
    if (roller.actor) ctx.fail('NOT_FOUND', `${name.slice(0, 40)} is not a person travelling with you; not used.`);
    if (!roller.who) return null;
    const person = ask(ctx, 'npc.identity', { id: roller.who }).value;
    const travelling = ask(ctx, 'people.travelling', {}).value;
    if (!Array.isArray(travelling) || !travelling.some(row => row?.id === person?.nativeKey)) ctx.fail('REFUSED', `${String(person?.name ?? name).slice(0, 40)} is not travelling with you; not used.`);
    return person.nativeKey;
}
