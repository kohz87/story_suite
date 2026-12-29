// The tracking model's look at things already owned: what it is asked when a reply wrote no item line, and which of its item lines may run. It can move or use up what the Bag holds, never add to it.

import { foldKey } from '../../../core/text.js';

const LIST_LIMIT = 5000;
const MOST_LINES = 25;
// The labels each form of the line may have: into a bag or put down (or used up), taken from somewhere, loaded.
const LABELS = Object.freeze({ '-': ['qty', 'to', 'left at'], '+': ['qty', 'from', 'on', 'in'], '~': ['on'] });

const isItem = raw => /^\s*[+\-~]\s*item\b/i.test(String(raw ?? ''));
const lies = row => (row.at === 'carried' ? 'carried' : row.at === 'worn' ? 'worn' : row.at === 'mount' ? `on ${row.where}` : row.at === 'place' ? `left at ${row.where}` : `in ${row.where}`);

/** True when a reply's lines (`lines`: raw) hold no item line and the reader has things to look for (`bag`: { here, bags, mounts, rows }). */
export const movesWanted = (lines, bag) => Boolean(bag?.rows?.length) && !(lines ?? []).some(isItem);

/** The ask, after the reply: the forms, the bags, mounts and place, and each thing with where it lies. */
export function movesPrompt(bag) {
    const things = [];
    let room = LIST_LIMIT;
    for (const row of bag.rows) {
        const text = `${row.name} x${row.qty} (${lies(row)})`;
        if (text.length > room) break;
        things.push(text);
        room -= text.length + 1;
    }
    return [
        'Then the things {{user}} already has. This reply recorded no item change. When it plainly shows one of the things listed below being loaded, unloaded, put away, set down, taken along or used up, write a line for it, its name exactly as listed:',
        '- item Name | qty: 2 | to: Bag (put into a bag)',
        '- item Name | qty: 2 | left at: Place (set down and left there)',
        '- item Name | qty: 2 (used up, lost or broken)',
        '+ item Name | qty: 2 | from: Place or mount or bag | on: Mount (taken from there; leave out "on" when it is carried)',
        '~ item Name | on: Mount (all of it loaded there)',
        'When everything on a cart or in a bag is moved, write a line for each thing that was there. Only what happens in this reply: nothing planned, remembered or already where the list has it. Never a new thing, coins, or the day\'s ordinary food and feed. If nothing was moved or used up, write no item line.',
        `Bags: ${bag.bags.join(', ') || 'none'}. Mounts and carts here: ${bag.mounts.join(', ') || 'none'}. Place: ${bag.here || 'unknown'}.`,
        `Things:\n${things.join('\n')}`,
    ].join('\n');
}

/** True for a parsed item line that can only move or use up a thing already there: a loss, a change, or a gain `from:` somewhere (the tracking model's one other kind). */
export const isMoveLine = line => String(line?.kind ?? '').toLowerCase() === 'item' && (line.op === '-' || line.op === '~' || (line.op === '+' && Boolean(line.labels?.from)));

const same = (a, b) => foldKey(a) === foldKey(b);
const town = name => foldKey(String(name ?? '').split(' / ')[0]);
const sum = rows => rows.reduce((total, row) => total + row.qty, 0);

/** The parsed item lines of `lines` that only move or use up what `bag` lists, no more of a thing than there is; every other one is left out. */
export function movesAllowed(lines, bag) {
    const spent = new Map();
    return (lines ?? []).filter(line => {
        const op = String(line?.op ?? '');
        const labels = line?.labels ?? {};
        const keys = Object.keys(labels);
        if (String(line?.kind ?? '').toLowerCase() !== 'item' || !LABELS[op] || String(line.text ?? '').trim() || keys.some(key => !LABELS[op].includes(key))) return false;
        const rows = bag.rows.filter(row => same(row.name, line.name));
        const known = (names, key) => labels[key] === undefined || names.some(name => same(name, labels[key]));
        if (!rows.length || !known(bag.bags, 'to') || !known(bag.bags, 'in') || !known(bag.mounts, 'on')) return false;
        if (op === '~') return labels.on !== undefined && rows.some(row => !same(row.where, labels.on));
        const qty = Number(labels.qty);
        if (!Number.isInteger(qty) || qty < 1) return false;
        if (labels['left at'] !== undefined && (labels.to !== undefined || !bag.here || town(labels['left at']) !== town(bag.here))) return false;
        // (what lies where the line puts it already is not there to be moved)
        const target = labels.to ?? labels['left at'] ?? labels.on ?? labels.in ?? null;
        const from = rows.filter(row => (op === '+' ? labels.from !== undefined && same(row.where, labels.from) : row.at !== 'place') && !(target !== null && same(row.where, target)));
        const key = `${foldKey(line.name)}|${op === '+' ? foldKey(labels.from) : ''}`;
        const used = (spent.get(key) ?? 0) + qty;
        if (used > sum(from)) return false;
        spent.set(key, used);
        return true;
    }).slice(0, MOST_LINES);
}
