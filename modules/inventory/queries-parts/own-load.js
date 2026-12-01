// What `items.carry` answers from Story Block's own rules: the reader's own load against the fixed load limit plus the mounts and carts that
// travel with them (../load-own.js), or whether more fits it. A carry module that answers `items.carry` takes this answer's place.

import { isPlainObject } from '../../scene/domains/common.js';
import { partyNames } from '../gear/carry-parts/party-names.js';
import { weightFor } from '../gear.js';
import { ownLoadOf, fitsLoad } from '../load-own.js';

// The mount rows, as the (feature-gated) `mounts.list` query gives them: none while Mounts is off.
export const mountRowsOf = tools => { try { const rows = tools?.query?.('mounts.list'); return Array.isArray(rows) ? rows : []; } catch { return []; } };

/**
 * The reader's load picture (load-own.js ownLoadOf). `env.settings()` gives the load limit (`loadLimit`). A mount whose `where` names a member of the
 * party travels with them; `how.stored` (a story line) leaves the live persona name out of those names, `how.riders: false` all of them.
 */
export function readerLoad(state, tools, env, how = {}) {
    const query = (name, args) => tools?.query?.(name, args);
    let settings = {};
    try { settings = env?.settings?.() ?? {}; } catch { settings = {}; }
    // (no mount rows held: `mounts.list` could only say none, so it is not asked: every item line asks for the load)
    const held = state?.domains?.scene?.mounts;
    const rows = held && typeof held === 'object' && Object.keys(held).length ? mountRowsOf(tools) : [];
    // (the party's names only matter to a mount row that names someone: with no rows nothing asks for them)
    const crew = how.riders === false || !rows.length ? [] : partyNames(query, state?.domains?.party ?? null, { persona: how.stored !== true });
    return ownLoadOf(state?.domains?.inventory, { fixed: settings.loadLimit, rows, place: state?.domains?.scene?.place?.name ?? '', crew });
}

// What `add` ([{ defId, qty }]) weighs: each def's weight × count; a def not held yet weighs 1 a unit.
const weightOf = (add, defs) => (Array.isArray(add) ? add : []).reduce((sum, entry) => {
    const qty = Number.isSafeInteger(entry?.qty) && entry.qty > 0 ? entry.qty : 0;
    return sum + (isPlainObject(defs?.[entry?.defId]) ? weightFor(defs[entry.defId]) * qty : qty);
}, 0);

/** `items.carry { owner?, add?, stored?, riders? }`: the picture, or with `add` whether it fits ({ ok } | { ok: false, message }); only the reader's own load has a limit. */
export function loadAnswer(state, args, tools, env) {
    const picture = readerLoad(state, tools, env, args ?? {});
    if (!Array.isArray(args?.add)) return picture;
    if (typeof args.owner === 'string' && args.owner !== 'party') return { ok: true };
    return fitsLoad(picture, weightOf(args.add, state?.domains?.inventory?.defs));
}
