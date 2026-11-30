// After a rename (./rename.js), what else holds the old name follows in the same step: the person's meter entry takes the new name, and a scene that lists them
// under another of their names lists the new one, once. Ties other entries keep under an old name are left as stored: they are read as the same person's
// (../../domain/ties.js), so a deleted rename reply loses none.
import { labelKey } from '../../dossier/cast-dossier-parts/shared-text.js';
import { NPC_DOMAIN, isObject } from '../npc-meters-config.js';

const namesOf = record => [record?.name, ...(Array.isArray(record?.aliases) ? record.aliases : [])].map(labelKey).filter(Boolean);

// The scene's entries that are this person's: a name of theirs that no one else goes by. Replaced through the scene's own command, in the reply's step.
function renameInScene(ctx, { key, name, dossier }) {
    try {
        const others = new Set(Object.entries(ctx.read('people')?.npcs ?? {}).filter(([id]) => id !== key).flatMap(([, record]) => namesOf(record)));
        const mine = new Set(namesOf(dossier).filter(label => !others.has(label)));
        const listed = (ctx.query('scene.present', {}) ?? []).filter(entry => mine.has(labelKey(entry)));
        if (listed.length) ctx.call('scene.present', { remove: listed, add: [name] });
    } catch { /* no scene to write: the rename stands */ }
}

/** `key`: the person's id and meter entry; `name`: their new name; `dossier`: their record as it was before the rename. */
export function renameRecords(ctx, { key, name, dossier }) {
    const bonds = ctx.draft(NPC_DOMAIN).npcs;
    if (isObject(bonds[key])) bonds[key].name = name;
    renameInScene(ctx, { key, name, dossier });
}
