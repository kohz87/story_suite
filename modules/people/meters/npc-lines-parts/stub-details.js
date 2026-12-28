// A `+ npc Veldin | role | look | knows: …` line for someone who already has a record with no role or no look yet (rule mark `stubFills`; owner, 28 Dec): the scene
// step gives a person named only by `+ present` a bare record, so the line that says who they are fills what is missing. Nothing already written is replaced.
import { guardFields } from './guard.js';
import { fieldWords, noted } from './noted.js';

const blank = value => !String(value ?? '').trim();

/** What `stub` gives that `record` lacks: { set: { role?, appearance? }, knows: [...] }, or null when it has both a role and a look, comes from a pack, has died, or the line adds nothing. */
export function missingDetails(record, stub) {
    if (!record || record.castFrom || record.lifeState === 'deceased') return null;
    const noRole = blank(record.role);
    const noLook = ['appearance', 'overallAppearance', 'physicalFeatures'].every(field => blank(record[field]));
    if (!noRole && !noLook) return null;
    const set = guardFields({ ...(noRole && stub.role ? { role: stub.role } : {}), ...(noLook && stub.look ? { appearance: stub.look } : {}) }, record, record.name).set;
    const knows = record.abilities?.length ? [] : stub.knows ?? [];
    return Object.keys(set).length || knows.length ? { set, knows } : null;
}

/** Writes those details on the person `id` and runs their line: the receipt with the fields it stored. */
export function fillDetails(ctx, { id, record, details, run }) {
    if (Object.keys(details.set).length) ctx.call('people.fields', { id, fields: details.set });
    for (const { name, description } of details.knows) ctx.call('people.fields', { id, fields: { learns: `${name} — ${description}` } });
    const out = run({ labels: {}, name: record.name, personId: id });
    return noted(out, fieldWords([...Object.keys(details.set), ...(details.knows.length ? ['learns'] : [])]));
}
