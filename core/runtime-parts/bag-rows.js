// The reader's own things as short rows (name, count, where each lies), for the tracking model's look at things a reply moved without saying so in a change line.

import { listItems } from '../../modules/inventory/queries.js';
import { carrierOf } from '../../modules/inventory/carrier-of.js';
import { foldKey } from '../text.js';

const WITH_PARTY = 'with the party';
const townOf = name => foldKey(String(name ?? '').split(' / ')[0]);

/**
 * `{ here, bags, mounts, rows }` from the story's `state`: `bags` the bags carried, `mounts` the mounts and carts with the party, by name;
 * `rows`: `[{ name, qty, at: 'carried' | 'worn' | 'bag' | 'mount' | 'place', where }]`, one a pile. Only the reader's own, with the party or left in the town the scene is in.
 */
export function bagRowsOf(state) {
    const inv = state?.domains?.inventory;
    const mounts = state?.domains?.scene?.mounts ?? {};
    const here = String(state?.domains?.scene?.place?.name ?? '');
    const items = listItems(inv, 'party', null, true);
    const byStack = new Map(items.map(item => [item.stack, item]));
    // (what is in a bag lies where the bag does)
    const spot = item => {
        const box = item.in ? byStack.get(item.in) : null;
        if (box) return { at: 'bag', where: box.name, away: spot(box).away };
        if (item.on) return mounts[item.on]?.where === WITH_PARTY ? { at: 'mount', where: mounts[item.on].name, away: false } : { at: 'mount', where: '', away: true };
        if (item.place !== undefined) return { at: 'place', where: item.place, away: townOf(item.place) !== townOf(here) };
        return { at: item.equipped !== null ? 'worn' : 'carried', where: '', away: false };
    };
    const rows = items.map(item => ({ item, ...spot(item) })).filter(row => !row.away);
    const isBag = ({ item, at }) => at !== 'place' && (Boolean(carrierOf(inv, inv.stacks[item.stack])) || items.some(other => other.in === item.stack));
    return {
        here,
        bags: [...new Set(rows.filter(isBag).map(row => row.item.name))],
        mounts: Object.values(mounts).filter(mount => mount.where === WITH_PARTY).map(mount => mount.name),
        rows: rows.map(({ item, at, where }) => ({ name: item.name, qty: item.qty, at, where })),
    };
}
