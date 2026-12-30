// Random chats, the ledger: what a reply's own lines should do to the counts and the purse, worked out beside the state from the lines alone. Each
// count is a range [least, most]: a plain gain or loss is exact; a line that may pick up what lies at a place, or sets a count, leaves room.
import { NAMES } from './lines.js';

// (an item the reader renamed, play.js " of old", is still the item its old name finds)
const plain = name => String(name).toLowerCase().replace(/^the /, '').replace(/( of old)+$/, '').trim();
// A thing that does not stack comes at most this many a line (the inventory's MAX_UNSTACKED).
const MOST_LOOSE = 50;
const BASE = new Map(NAMES.items.flatMap(name => [[plain(name), name], [plain(`${name}s`), name]]));
/** The drawn item a name means ("the Rope", "ropes" → "Rope"), else the name itself. */
const itemOf = name => BASE.get(plain(name)) ?? plain(name);

/** { items: { name: pieces }, coin } of a state, every owner and place together; a keepsake of someone's is one piece; `coin` is your purse alone (coins handed to a companion are in theirs). */
export function countsOf(state) {
    const { defs = {}, stacks = {}, wallets = {} } = state?.domains?.inventory ?? {};
    const items = {};
    for (const stack of Object.values(stacks)) { const name = itemOf(defs[stack.def]?.name ?? stack.def); items[name] = (items[name] ?? 0) + stack.qty; }
    for (const { keepsakes = [] } of Object.values(state?.domains?.people?.npcs ?? {})) for (const kept of keepsakes) items[itemOf(kept.name)] = (items[itemOf(kept.name)] ?? 0) + 1;
    return { items, coin: wallets.party?.coin ?? 0 };
}

const WORTH = { copper: 1, silver: 10, gold: 100 };
function coinsIn(name) {
    if (/^\d+$/.test(name)) return Number(name);
    return [...name.matchAll(/(\d+) (copper|silver|gold)/g)].reduce((sum, [, count, coin]) => sum + Number(count) * WORTH[coin], 0);
}

// What one line may do to its item: [least, most]. (`left at:` with no place after it is read as a plain loss today;
// a pile given to someone the reply meets who does not travel with you leaves the Bag, and only a single thing is kept by them as a keepsake; one
// given to someone who is not there is refused and stays, so its line is on the Problems list.)
function itemRange(line, lying) {
    const label = name => line.labels.find(([key]) => key === name)?.[1];
    const qty = label('qty') === undefined ? 1 : Number(label('qty'));
    if (label('qty') === '') return [-Infinity, Infinity];
    if (line.op === '+') return label('from') !== undefined || lying ? [0, qty] : [Math.min(qty, MOST_LOOSE), qty];
    if (line.op === '-') return label('left at') !== undefined || label('to') !== undefined ? [label('left at') === '' || label('to') !== undefined ? -qty : 0, 0] : [-qty, -qty];
    return label('qty') === undefined ? [0, 0] : [-Infinity, Infinity];
}

// Whether a line gives several to someone NPC State holds whom neither the story before the reply nor any line of it has here: nothing may leave.
function toNobodyHere(line, lines, before) {
    const to = line.op === '-' && Number(line.labels.find(([key]) => key === 'qty')?.[1] ?? 1) > 1 ? line.labels.find(([key]) => key === 'to')?.[1] : undefined;
    const known = Object.values(before?.domains?.people?.npcs ?? {}).find(person => person.name === to);
    const told = lines.some(each => each.name === to || each.labels.some(([key, value]) => key === 'with' && value === to));
    return Boolean(known) && known.withYou !== true && !told && !(before.domains.scene?.present ?? []).includes(to);
}

/**
 * The first count a reply moved that its lines do not explain, in words, or ''. `before` and `after`: the states around the reply; `lines` its lines
 * as data; `refused`: the written lines on the Problems list for it (each takes one such line out); `partly`: those used only in part (a container
 * it does not have: the item may be gained all the same).
 */
export function unexplained(before, after, lines, refused, written, partly = []) {
    const was = countsOf(before), now = countsOf(after);
    const left = [...refused];
    const ranges = {};
    let coin = 0;
    const lying = new Set(Object.values(before?.domains?.inventory?.stacks ?? {}).filter(stack => stack.place !== undefined).map(stack => itemOf(before.domains.inventory.defs[stack.def]?.name)));
    for (const line of lines) if (line.kind === 'item' && line.labels.some(([key]) => key === 'left at')) lying.add(itemOf(line.name));
    for (const line of lines) {
        const at = left.indexOf(written(line));
        if (at >= 0) { left.splice(at, 1); continue; }
        if (line.kind === 'coin') coin += (line.op === '-' ? -1 : 1) * coinsIn(line.name);
        if (line.kind !== 'item' || toNobodyHere(line, lines, before)) continue;
        const name = itemOf(line.name), [least, most] = partly.includes(written(line)) ? itemRange(line, true).map((side, end) => (end ? Math.max(side, 0) : Math.min(side, 0))) : itemRange(line, lying.has(name));
        const held = ranges[name] ?? [0, 0];
        ranges[name] = [held[0] + least, held[1] + most];
    }
    for (const name of new Set([...Object.keys(was.items), ...Object.keys(now.items)])) {
        const moved = (now.items[name] ?? 0) - (was.items[name] ?? 0), [least, most] = ranges[name] ?? [0, 0];
        if (moved < least || moved > most) return `${name} went from ${was.items[name] ?? 0} to ${now.items[name] ?? 0}; its lines say ${least === most ? least : `${least} to ${most}`}`;
    }
    return now.coin - was.coin === coin ? '' : `the purse went from ${was.coin} to ${now.coin}; its lines say ${coin}`;
}
