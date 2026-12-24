// One line of the Bag's text (H20, the Inventory Block format): a group header "[Root > Sub > Sub]", an item "Item | Qty | Note" (the count and
// the note may be left out: "Item |" is one, with no note), or a blank line. A header may end with a number after a bar (H22): "[Inventory > You >
// Leather pack | 10]" (a carrier), "[Inventory > Ys | 30]" (a base limit). Spaces around ">" and "|" do not matter; the text the Bag writes
// has one on each side. An item's name may end with its rarity in brackets (H26): "Horn-nocked yew bow (uncommon)"; any other bracket stays
// part of the name. A last field "weight: 6" is what one weighs (bag-text-weight.js). Pure.

import { MAX_NAME, CARRY_MAX } from './state.js';
import { DESC_MAX } from './state-parts/limits.js';
import { rarityOfName } from './bag-text-rarity.js';
import { mountInfoText, readMountInfo } from './bag-text-mount-info.js';
import { readWeight, weightField, weightHelp } from './bag-text-weight.js';

export const NOTE_MAX = DESC_MAX;
const QTY_MAX = 99999;
const tidy = text => String(text ?? '').replace(/\s+/g, ' ').trim();
// (a line with no bar, written as an item: "Fresh boar meat, wrapped" → "Fresh boar meat | 1 | wrapped")
const example = line => {
  const [name, ...rest] = tidy(line).slice(0, 60).split(',');
  return rest.length ? `${name.trim()} | 1 | ${rest.join(',').trim()}` : `${name.trim()} | 1`;
};

// A header's inside: its levels, the number after a bar (null for none) and `base: true` when it ends with the mark "| base" ("My base": a
// place the reader keeps their things at, [Place > Cottage | base] or [Place > Cottage | 500 | base]), or the message of what is wrong.
// (a number and more after it is a story mount's: `info`, its description and age, bag-text-mount-info.js)
function headerOf(inside, roomy) {
  const [path, ...after] = inside.split('|');
  const levels = path.split('>').map(tidy).filter(Boolean);
  if (!levels.length) return { kind: 'bad', message: 'a group header names where things are, like [Inventory > You > Gear].' };
  if (!after.length) return { kind: 'header', levels, number: null };
  const tokens = after.map(tidy);
  const base = tokens.length > 0 && /^base$/i.test(tokens.at(-1));
  const info = !base && tokens.length > 1 && /^\d+$/.test(tokens[0]) ? readMountInfo(tokens.slice(1), { roomy }) : null;
  if (info?.message) return { kind: 'bad', message: info.message };
  const said = (base ? tokens.slice(0, -1) : info ? tokens.slice(0, 1) : tokens).join('|');
  if (base && !said) return { kind: 'header', levels, number: null, base };
  const number = /^\d+$/.test(said) ? Number(said) : NaN;
  if (!(number <= CARRY_MAX)) return { kind: 'bad', message: `the number after the bar is a whole number from 0 to ${CARRY_MAX}, like [Inventory > You > ${levels.at(-1)} | 10].` };
  return { kind: 'header', levels, number, ...(base ? { base } : {}), ...(info ? { info } : {}) };
}

/**
 * Reads one line → `{ kind: 'blank' }`, `{ kind: 'header', levels, number, info? }` (the levels between the brackets, blank ones dropped; the
 * number after a bar, or null; `info` a mount's `{ desc, age }`), `{ kind: 'item',
 * name, qty, note, rarity, weight }` (rarity: the one its name ends with, or null; weight: the one written, or null), or `{ kind: 'bad', message }` (the message says what the line needs, without the line number).
 * `roomy`: a line the Bag wrote itself, read without the name and note lengths (a companion's keepsake may say up to 200 characters), and with a note that reads as a weight.
 */
export function readBagLine(raw, { roomy = false } = {}) {
  const line = String(raw ?? '').trim();
  if (!line) return { kind: 'blank' };
  if (line.startsWith('[')) {
    if (!line.endsWith(']')) return { kind: 'bad', message: 'a group header ends with "]", like [Inventory > You > Gear].' };
    return headerOf(line.slice(1, -1), roomy);
  }
  const bar = line.indexOf('|');
  if (bar < 0) return { kind: 'bad', message: `an item needs a bar after its name, like ${example(line)}.` };
  const [first, ...fields] = line.split('|');
  const { fields: [count = '', ...rest], weight, bad, early } = readWeight(fields);
  const { name, rarity } = rarityOfName(first);
  if (!name) return { kind: 'bad', message: 'an item starts with its name, like Rope | 2.' };
  if (!roomy && [...name].length > MAX_NAME) return { kind: 'bad', message: `an item's name is at most ${MAX_NAME} characters.` };
  if (early && !roomy) return { kind: 'bad', message: weightHelp(name, true) };
  const qtyText = tidy(count);
  const qty = qtyText ? Number(qtyText) : 1;
  if (!Number.isSafeInteger(qty) || qty < 1 || qty > QTY_MAX || !/^\d+$/.test(qtyText || '1')) {
    return { kind: 'bad', message: `the count is a whole number from 1, like ${name} | 2.` };
  }
  if (bad) return { kind: 'bad', message: weightHelp(name) };
  const note = tidy(rest.join('|'));
  if (!roomy && [...note].length > NOTE_MAX) return { kind: 'bad', message: `a note is at most ${NOTE_MAX} characters.` };
  return { kind: 'item', name, qty, note, rarity, weight };
}

/** A header's text: `[A > B > C]`, or `[A > B | 10]` with a number, `[A > B | base]` or `[A > B | 10 | base]` for a place that is the reader's base, `[A > B | 40 | desc | age: 4 years]` for a story mount (`info`). */
export const headerText = (levels, number = null, base = false, info = null) => `[${levels.join(' > ')}${number === null || number === undefined ? '' : ` | ${number}`}${base ? ' | base' : ''}${info ? mountInfoText(info) : ''}]`;

/**
 * An item's text: `Name | Qty | Note`, or `Name | Qty |` when it has no note (the bar shows where a note goes); a rarity other than common
 * is written after the name, `Name (rare) | 1 |`, a weight of its own last, `Name | 1 | | weight: 6`.
 */
export const itemText = ({ name, qty, note, rarity = null, weight = null }) => {
  const named = rarity && rarity !== 'common' ? `${name} (${rarity})` : name;
  return `${note ? `${named} | ${qty} | ${note}` : `${named} | ${qty} |`}${weightField(weight, note)}`;
};
