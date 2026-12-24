// Taking a pack's def for a name the inventory does not know yet.

import { isPlainObject, clone } from '../../scene/domains/common.js';
import { cleanName, aliasKey } from '../../scene/names.js';
import { DEF_ID } from '../../../core/registry/check.js';
import { packSoak, packWeight } from '../gear.js';
import { packCarry, defaultDef } from '../state.js';
import { descFor } from '../desc.js';
import { descRoom } from '../story-parts/shared-marked.js';
import { registerNew } from './def-build.js';

// The `item.resolve(name)` hooks (packs, MODULES §E): a pack's def for a name the inventory does
// not know yet, taken as the pack wrote it (its numbers are the rules; item.define does not run),
// with the written name kept as an alias. The first hook that answers wins.
export function peekPackDef(env, name) {
    for (const hook of env.hooks('item.resolve')) {
        let found;
        try { found = hook(name); } catch { found = null; }
        if (isPlainObject(found) && typeof found.id === 'string' && DEF_ID.test(found.id) && cleanName(found.name)) return found;
    }
    return null;
}

export function packDef(ctx, inv, name, env, route = true) {
    for (const hook of env.hooks('item.resolve')) {
        let found;
        try { found = hook(name); } catch { found = null; }
        if (!isPlainObject(found) || typeof found.id !== 'string' || !DEF_ID.test(found.id) || !cleanName(found.name)) continue;
        const known = inv.defs[found.id];
        const def = known ?? defaultDef(found.id, cleanName(found.name));
        if (!known) {
            for (const field of Object.keys(def)) if (field !== 'id' && found[field] !== undefined && found[field] !== null) def[field] = clone(found[field]);
            const carry = packCarry(def.id, found.carry);
            if (carry !== null) def.carry = carry;
            const soak = packSoak(def.id, found.soak);
            if (soak !== null) def.soak = soak;
            // (H22: a pack's carrier: a mount or cart, or a bag)
            if (found.mount === true) def.mount = true;
            if (found.box === true) def.box = true;
            const weight = packWeight(def.id, found.weight);
            if (weight !== null) def.weight = weight;
            const desc = descFor(null, { pack: found.desc, max: descRoom(ctx) });
            if (desc !== null) def.desc = desc;
            if (def.kind === 'equipment') def.stack = false;   // MODULES.md F6
            registerNew(ctx, inv, def, env, {}, { route, hooks: false, template: def.id });
        }
        inv.aliases[aliasKey(name)] ??= def.id;
        return { def: inv.defs[def.id], created: !known };
    }
    return null;
}
