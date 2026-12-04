// The purse line of the Bag text (H25): "Purse: 16 g 5 s 6 c", the first line of the Edit, written as the card shows the purse (each coin by
// its first letter when the coins' first letters all differ, else by name; formatAmount's words otherwise) and read back with the same
// units in any order, the coins' names or a plain number in the smallest unit (parseMixedAmount). Pure.

import { DEFAULT_CURRENCY, formatAmount, parseMixedAmount, baseUnit } from './money.js';

const low = text => String(text ?? '').toLowerCase();
const coinsIn = currency => (Array.isArray(currency?.coins) ? currency.coins.filter(coin => coin && coin.value > 0) : []);
const firstOf = name => low(String.fromCodePoint(String(name).codePointAt(0) ?? 63));
const PURSE = /^\s*purse\s*:(.*)$/i;

// The coins said by their first letter (the card's short form): Map letter → coin, or null when there are fewer than two or two share one.
function letters(currency) {
  const coins = coinsIn(currency);
  const map = new Map(coins.map(coin => [firstOf(coin.name), coin]));
  return coins.length > 1 && map.size === coins.length ? map : null;
}

/** The text after "Purse:" when `raw` is the purse line (no bar: an item called "Purse" is written "Purse | 1"), else null. */
export function purseLineOf(raw) {
  const found = PURSE.exec(String(raw ?? ''));
  return found && !String(raw).includes('|') ? found[1].trim() : null;
}

/** An amount as the card shows it: "16 g 5 s 6 c" when the coins' first letters all differ, else formatAmount's words ("4 gold"). */
export function purseWords(amount, currency = DEFAULT_CURRENCY) {
  const short = letters(currency);
  if (!short) return formatAmount(amount, currency ?? DEFAULT_CURRENCY);
  const n = Math.max(0, Math.round(Number(amount) || 0));
  const coins = coinsIn(currency);
  const base = coins.find(coin => coin.value === 1) ?? [...coins].sort((a, b) => a.value - b.value)[0];
  if (currency.display === 'base' || n === 0) return `${n} ${firstOf(base.name)}`;
  const parts = [];
  let rest = n;
  for (const coin of [...coins].sort((a, b) => b.value - a.value)) {
    const count = Math.floor(rest / coin.value);
    if (count) parts.push(`${count} ${firstOf(coin.name)}`);
    rest -= count * coin.value;
  }
  if (rest) parts.push(`${rest} ${firstOf(base.name)}`);
  return parts.join(' ');
}

// How a purse is written, for the line's error: two coins as the card says them ("2 g 10 s"), else an amount in the one unit ("20 gold").
function example(currency) {
  const coins = [...coinsIn(currency)].sort((a, b) => b.value - a.value);
  const short = letters(currency);
  if (coins.length > 1) return short ? `2 ${firstOf(coins[0].name)} 10 ${firstOf(coins[1].name)}` : `2 ${coins[0].plural} 10 ${coins[1].plural}`;
  return `20 ${baseUnit(currency ?? DEFAULT_CURRENCY).plural}`;
}

/**
 * The purse line's text → `{ amount }` (the smallest unit) or `{ error }` ("Purse: write it like 2 g 10 s"): the units the card shows (a
 * coin's first letter while those differ, its name or plural), in any order, or a plain number of the smallest unit.
 */
export function readPurse(text, currency = DEFAULT_CURRENCY) {
  const short = letters(currency);
  const words = String(text ?? '').trim().split(/\s+/).map(word => (short?.has(low(word)) ? short.get(low(word)).name : word)).join(' ');
  const read = parseMixedAmount(words, currency ?? DEFAULT_CURRENCY);
  return Number.isSafeInteger(read.amount) && read.amount >= 0 ? { amount: read.amount } : { error: `Purse: write it like ${example(currency)}.` };
}
