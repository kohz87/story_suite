// Writes the static prompt's coin line and money line.

import { DEFAULT_CURRENCY } from './constants.js';
import { tidy, MAX_NAME, MAX_SHORT, coinList } from './shared-tidy.js';
import { pluralOf } from './names.js';
import { baseUnit } from './coins.js';
import { coinValue } from './value.js';
import { blockText } from '../../../core/prompt-blocks/block-text.js';
import { MONEY_PROMPT_BLOCKS } from '../money-prompt-blocks.js';

const words = (id, tokens) => blockText(MONEY_PROMPT_BLOCKS, id, tokens);

/**
 * The static prompt's coin line (one short line), or '' for a currency without coins: the coins and
 * what each is worth in the smallest unit, and how a coin line is written (several coins in one line are
 * fine: code adds them up). It changes only when the coins do.
 */
export function coinLine(currency) {
    const coins = coinList(currency);
    if (!coins.length) return '';
    const base = baseUnit(currency);
    const larger = coins.filter(coin => coin.value > 1).slice(0, 6);
    const worth = larger.map(coin => `1 ${coin.name} = ${coin.value} ${base.plural}`).join(', ');
    if (!larger.length) return words('inventory.money.coins-none', { base: base.plural });
    return words('inventory.money.coins-worth', { base: base.plural, worth, coin: larger[0].plural });
}

/**
 * The static prompt's money line (one short line): always names the chat's currency, so the narrator
 * never falls back on the lore's own coins once the reader names a different one. With coins it is
 * coinLine (the currency's name is added first when it is none of the coins); a single-unit currency says
 * its name, plural and short form (when the reader set one) and that no other coins exist, which is what
 * foreignCoin enforces on a coin line. It changes only when the currency setting does. `oneCoin`: a one-coin list worth 1 is told as a single-unit currency.
 */
export function moneyLine(currency = DEFAULT_CURRENCY, oneCoin = false) {
    const name = tidy(currency?.name, MAX_NAME) || DEFAULT_CURRENCY.name;
    const plural = tidy(currency?.plural, MAX_NAME) || pluralOf(name);
    // `oneCoin` (the chat is under the `oneCoin` rule mark): a coin list of one coin worth 1 is a single-unit currency, so it also says that no other coins exist.
    // Only when coin lines accept every word the single-unit line would name (name, plural, a shown short form): else the coin line stays (penny/pence: "pence" is refused where the coin is penny).
    const only = coinList(currency)[0];
    const short = tidy(currency?.short, MAX_SHORT);
    const ownShort = name === DEFAULT_CURRENCY.name ? DEFAULT_CURRENCY.short : Array.from(name)[0].toLowerCase();
    const told = [name, plural, ...(short && short !== ownShort ? [short] : [])];
    const asUnit = oneCoin && coinList(currency).length === 1 && only.value === 1 && told.every(word => coinValue(word, currency) > 0);
    const coins = asUnit ? [] : coinList(currency);
    if (coins.length) {
        const known = coins.some(coin => [coin.name, coin.plural].some(word => word.toLowerCase() === name.toLowerCase() || word.toLowerCase() === plural.toLowerCase()));
        const intro = known ? '' : words('inventory.money.intro', { name, plural_note: plural.toLowerCase() === name.toLowerCase() ? '' : ` (plural: ${plural})` });
        return [intro.trim(), coinLine(currency)].filter(Boolean).join(' ');
    }
    const forms = [plural.toLowerCase() === name.toLowerCase() ? '' : `plural: ${plural}`, short && short !== ownShort ? `short: ${short}` : ''].filter(Boolean).join(', ');
    return words('inventory.money.single-unit', { article: plural.toLowerCase() === name.toLowerCase() ? '' : 'the ', name, forms: forms ? ` (${forms})` : '', plural });
}
