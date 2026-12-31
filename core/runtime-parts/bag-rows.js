// The reader's own things as short rows (name, count, where each lies), for the tracking model's look at things a reply moved without saying so in a change line.

import { listItems } from '../../modules/inventory/queries.js';
import { carrierOf } from '../../modules/inventory/carrier-of.js';
import { ownerName } from '../../modules/scene/domains/common.js';
import { keepsakePeople } from '../../modules/inventory/keepsake-people.js';
import { foldKey } from '../text.js';

const WITH_PARTY = 'with the party';
const townOf = name => foldKey(String(name ?? '').split(' / ')[0]);

// The keepsakes of whoever is here or carries something of the party's.
function keptBy(state, rows) {
    const near = new Set((state?.domains?.scene?.present ?? []).map(foldKey));
    const owners = new Set(rows.map(row => row.item.owner));
    return keepsakePeople(state).filter(person => person.keepsakes.length && (near.has(foldKey(person.name)) || owners.has(person.id)))
        .map(person => ({ name: person.name, things: person.keepsakes.map(entry => entry.name) }));
}

/**
 * `{ here, bags, mounts, rows }` from the story's `state`: `bags` the bags carried, `mounts` the mounts and carts with the party, by name;
 * `rows`: `[{ name, qty, at: 'carried' | 'worn' | 'bag' | 'mount' | 'place', where }]`, one a pile. Only the reader's own, with the party or left in the town the scene is in, also on a mount or cart standing there.
 * `began`: the scene's place when the reply began; what lies in that town counts too, last, for a reply that packs there and ends elsewhere (then in the answer as `began`).
 * `all` (the tracking model writes the item and mount lines): everyone's, each row with its `owner`'s name ('' for the reader's), its `kind` and `note`, every mount as
 * `stands: [{ name, kind, where, condition }]`, and `kept`: `[{ name, things }]`, the keepsakes of the people here or travelling along.
 */
export function bagRowsOf(state, { all = false, began = '' } = {}) {
    const inv = state?.domains?.inventory;
    const mounts = state?.domains?.scene?.mounts ?? {};
    const here = String(state?.domains?.scene?.place?.name ?? '');
    const left = began && townOf(began) !== townOf(here) ? String(began) : '';
    const items = listItems(inv, all ? null : 'party', null, true);
    const byStack = new Map(items.map(item => [item.stack, item]));
    const far = place => townOf(place) !== townOf(here) && !(left && townOf(place) === townOf(left));
    // (what is in a bag lies where the bag does)
    const spot = item => {
        const box = item.in ? byStack.get(item.in) : null;
        if (box) return { at: 'bag', where: box.name, away: spot(box).away };
        // (a mount or cart left standing in this town keeps its load within reach, as a place does)
        if (item.on) {
            const { name = '', where = '' } = mounts[item.on] ?? {};
            return where.startsWith(WITH_PARTY) ? { at: 'mount', where: name, away: false } : { at: 'mount', where: name, stands: where, away: !where || far(where) };
        }
        if (item.place !== undefined) return { at: 'place', where: item.place, stands: item.place, away: far(item.place) };
        return { at: item.equipped !== null ? 'worn' : 'carried', where: '', away: false };
    };
    const behind = row => Number(Boolean(left && row.stands) && townOf(row.stands) === townOf(left));
    const rows = items.map(item => ({ item, ...spot(item) })).filter(row => !row.away)
        .sort((a, b) => behind(a) - behind(b));
    const isBag = ({ item, at }) => at !== 'place' && (Boolean(carrierOf(inv, inv.stacks[item.stack])) || items.some(other => other.in === item.stack));
    return {
        here,
        ...(left ? { began: left } : {}),
        bags: [...new Set(rows.filter(isBag).map(row => row.item.name))],
        mounts: Object.values(mounts).filter(mount => mount.where === WITH_PARTY).map(mount => mount.name),
        rows: rows.map(({ item, at, where }) => ({ name: item.name, qty: item.qty, at, where, ...(all ? { owner: item.owner === 'party' ? '' : ownerName(state, item.owner), kind: item.kind ?? '', note: item.note ?? '' } : {}) })),
        ...(all ? { stands: Object.values(mounts).map(({ name, kind, where, condition }) => ({ name, kind, where, condition })), kept: keptBy(state, rows) } : {}),
    };
}
