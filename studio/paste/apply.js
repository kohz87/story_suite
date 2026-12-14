// The job: the pack with the ticked offers of a paste in it: the edits (one commit, so one undo), whether the pack checker takes them, and the lines
// the narrator would read of each place then, made by the game's own functions. Pure.

import { beastReader } from '../../modules/atlas/atlas/beasts.js';
import { keyOf } from '../../modules/atlas/atlas/domain-parts/text.js';
import { hereLine, notedPlace } from '../../modules/atlas/atlas/note-parts/about-lines.js';
import { beastsLine } from '../../modules/atlas/atlas/note-parts/beasts-line.js';
import { marketLine } from '../../modules/atlas/atlas/note-parts/market-line.js';
import { tradeReader } from '../../modules/atlas/atlas/trade.js';
import { LIMITS } from '../../packs/limits.js';
import { checkPack } from '../check.js';
import { openDoc } from '../model/doc.js';
import { apply } from '../model/edits.js';

const isObject = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const list = value => (Array.isArray(value) ? value : []).filter(isObject);

/** The edits of `offers` (studio/paste/plan.js) as patches for one commit. What is new goes at the end of its list, so no record changes its place. */
export function pastePatches(pack, offers) {
    const patches = offers.filter(offer => offer.edit.set).flatMap(({ edit }) => Object.entries(edit.set).map(([field, value]) => ({ op: 'set', path: ['content', edit.list, edit.index, field], value })));
    for (const key of ['places', 'lore']) {
        const added = offers.filter(offer => offer.edit.add && offer.edit.list === key).map(offer => offer.edit.add);
        const there = pack?.content?.[key];
        if (Array.isArray(there)) patches.push(...added.map((value, n) => ({ op: 'insert', path: ['content', key, there.length + n], value })));
        else if (added.length) patches.push({ op: 'set', path: ['content', key], value: added });
    }
    return patches;
}

/** The pack with `offers` in it: `{ doc, added }` (`doc` null when they can't be put in; `added`: offer id → the index of its new record in its list). */
export function pastedPack(pack, offers) {
    const counts = { places: pack?.content?.places?.length ?? 0, lore: pack?.content?.lore?.length ?? 0 };
    const added = new Map(offers.filter(offer => offer.edit.add).map(offer => [offer.id, counts[offer.edit.list]++]));
    const patches = pastePatches(pack, offers);
    if (!patches.length) return { doc: pack, added };
    const made = apply(openDoc({ doc: pack }), patches);
    return { doc: made.ok ? made.doc.doc : null, added };
}

/** Why `offers` can't go into `pack`, in words, or '': what the pack checker says of the pack with them that it does not say without. */
export function pasteRefusal(pack, offers) {
    const { doc } = pastedPack(pack, offers);
    if (!doc) return 'These can’t be put in this pack.';
    const errors = of => checkPack(JSON.stringify(of), { kind: 'world' }).errors;
    const before = errors(pack);
    if (before.length >= LIMITS.errors) return `The pack check already stops at ${LIMITS.errors} problems, so it can’t check these. Mend some first (see Problems).`;
    const known = new Set(before.map(problem => `${problem.path} ${problem.message}`));
    const fresh = errors(doc).filter(problem => !known.has(`${problem.path} ${problem.message}`));
    return fresh.slice(0, 3).map(problem => problem.message).join(' ') + (fresh.length > 3 ? ` And ${fresh.length - 3} more.` : '');
}

/**
 * Fills `told` of each place and region among `items`: the lines the narrator reads with `offers` in `pack`, while the scene is there (a region's: in
 * its towns), as the atlas tells them: the place's note, or that of what its name says it lies in (`noted`: that one's name), then goods, else beasts
 * (note-parts/tail.js). `hushed`: the piece gives beasts (`item.beasts`), and goods are told in their place. A region with beasts gets `wild`:
 * `{ line, places }`, what is told in its open country and the pack's places that get it from the region.
 */
export function toldLines(pack, items, offers) {
    const { doc } = pastedPack(pack, offers);
    const content = isObject(doc?.content) ? doc.content : {};
    const trade = tradeReader(list(content.regions), [isObject(content.placeKinds) ? content.placeKinds : {}]);
    const lives = beastReader(list(content.regions));
    const names = new Map();
    for (const place of list(content.places)) for (const name of [place.name, ...(Array.isArray(place.aliases) ? place.aliases : [])]) if (!names.has(keyOf(name))) names.set(keyOf(name), place);
    const find = name => { const place = names.get(keyOf(name)); return place ? { ...place, trade: trade(place), beasts: lives(place) } : null; };
    for (const item of items) {
        Object.assign(item, { told: [], wild: null, hushed: false, noted: '' });
        if (item.what === 'region') {
            const region = list(content.regions).find(each => keyOf(each.name) === keyOf(item.name) || (each.aliases ?? []).some(alias => keyOf(alias) === keyOf(item.name)) || each.id === item.name);
            item.told = [marketLine({ find: () => ({ name: item.name, trade: { makes: region?.makes ?? [], lacks: region?.lacks ?? [] } }) }, item.name)].filter(Boolean);
            const line = beastsLine({ find: () => ({ name: item.name, beasts: region?.beasts }) }, item.name);
            const from = beastReader(region ? [region] : []);
            if (line) item.wild = { line, places: list(content.places).filter(place => !Array.isArray(place.beasts) && from(place) && beastsLine({ find }, place.name)).map(place => String(place.name)) };
        } else if (item.what !== 'lore') {
            const market = marketLine({ find }, item.name);
            const noted = notedPlace({ find }, item.name);
            item.told = [hereLine(noted), market || beastsLine({ find }, item.name)].filter(Boolean);
            item.hushed = Boolean(market && item.beasts);
            item.noted = noted && keyOf(noted.name) !== keyOf(item.name) ? String(noted.name) : '';
        }
    }
}
