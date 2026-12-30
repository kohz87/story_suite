// A companion's own purse (static rule mark `theirPurse`; owner, 30 Dec): coins you hand someone travelling with you go into theirs, coins from them come out of it, and
// `+ coin 5 | purse: Kel` is what Kel earns or spends alone. It holds only what the story recorded or the reader wrote in the Bag's Edit, so theirs stops at nothing where yours is refused.

import { labelOf, ownerNameIn } from '../scene/domains/common.js';
import { cleanName } from '../scene/names.js';
import { personNamed } from './keepsake-people.js';
import { WALLET_KEY, formatAmount } from './money.js';
import { isCount } from './state.js';
import { currencyIn, told } from './stacks-parts/common-ctx.js';
import { marked } from './story-parts/shared-marked.js';
import { withYou } from './story-parts/gift-kind.js';

// (only a bare name is a person's own purse: "Clover Inkwell (for the Guild)" says what the coins are for)
function companion(ctx, written) {
    const person = written ? personNamed(ctx, written) : null;
    return person && withYou(ctx, person) ? person : null;
}

const saidYou = (ctx, name) => {
    let persona = '';
    try { persona = String(ctx.query('persona.name') ?? ''); } catch { persona = ''; }
    return ['you', 'party', 'the party', ...(persona ? [cleanName(persona).toLowerCase()] : [])].includes(cleanName(name).toLowerCase());
};

// Puts `by` (minus: takes, no more than there is) in the purse of `person`: `{ id, name, by, now, said }`, `said` the line the reply's Changes show.
function move(ctx, person, by) {
    const inv = ctx.draft('inventory');
    const have = inv.wallets[person.id]?.[WALLET_KEY] ?? 0;
    const now = Math.max(0, have + by);
    if (!Number.isSafeInteger(now)) ctx.fail('INVALID', 'That is more money than can be counted.');
    if (now !== have) (inv.wallets[person.id] ??= {})[WALLET_KEY] = now;
    const currency = currencyIn(ctx);
    return { id: person.id, name: person.name, by: now - have, now, said: `${person.name}'s purse: ${by < 0 ? '−' : '+'}${formatAmount(Math.abs(by), currency)} (now ${formatAmount(now, currency)})` };
}

/** The result of a coin line with `purse: Name`: that companion's coins alone, yours stay. Null for a line with none, or one that names you. */
export function theirCoins(ctx, line, amount) {
    const name = marked(ctx, 'theirPurse') ? String(labelOf(line, 'purse') ?? '').trim() : '';
    if (!name || saidYou(ctx, name)) return null;
    const person = companion(ctx, name);
    if (!person) ctx.fail('REFUSED', `${name} is not travelling with you, so no purse is kept for them.`);
    const purse = move(ctx, person, line.op === '+' ? amount : -amount);
    return { summary: `${purse.said}.`, data: { owner: person.id, amount, now: purse.now, purse }, narrate: told(ctx) };
}

/** `result` (your purse's change by `+ coin … | from: Name` or `- coin … | to: Name`) with the same coins moved in the companion's purse; as it was for anyone else. */
export function handedCoins(ctx, line, amount, result) {
    const person = marked(ctx, 'theirPurse') ? companion(ctx, String(labelOf(line, line.op === '+' ? 'from' : 'to') ?? '').trim()) : null;
    if (!person) return result;
    const purse = move(ctx, person, line.op === '+' ? -amount : amount);
    return purse.by === 0 ? result : { ...result, summary: `${result.summary} ${purse.said}.`, data: { ...result.data, purse } };
}

/** The reader's own correction in the Bag's Edit: the purse of the person `id` is `amount` now. → the sentence for the Save's summary. */
export function setTheirPurse(ctx, id, amount) {
    if (!isCount(amount, 0)) ctx.fail('INVALID', 'A purse is a whole amount from 0.');
    if (!ctx.read('people')?.npcs?.[id]) ctx.fail('NOT_FOUND', 'There is no one with that purse.');
    (ctx.draft('inventory').wallets[id] ??= {})[WALLET_KEY] = amount;
    return `${ownerNameIn(ctx, id)}'s purse is now ${formatAmount(amount, currencyIn(ctx))}.`;
}
