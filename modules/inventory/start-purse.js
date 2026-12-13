// The purse at the story's start, from the greeting's start line: the `inventory.startPurse` command, which the chatStart hook (scene/start-place.js) asks for. Pure.

import { WALLET_KEY, formatAmount } from './money.js';
import { currencyIn } from './stacks.js';
import { isCount } from './state.js';

export const START_PURSE = 'inventory.startPurse';
export const START_PURSE_CLAIM = 'start:purse';

// Whether the reader changed the purse in this chat: they set it (the purse's own command, or a Bag Edit that did), to any number, or something else they did
// (a purchase) left it at another amount than the chat started with.
function touched(ctx, held) {
    const own = ctx.receipts().map(entry => entry.receipt).filter(receipt => receipt.cause === 'ui');
    if (own.some(({ type, data }) => type === 'wallet.set' || (type === 'inventory.bagEdit' && data?.to !== undefined))) return true;
    if (!own.length) return false;
    let start = null;
    try { start = ctx.query('packs.start', {})?.inventory?.money ?? 0; } catch { start = null; }
    return start !== null && held !== start;
}

/** `{ amount }` (from the chatStart step only: ctx.chatStart): the party's purse as the greeting gives it, in place of the game's; a purse changed in this chat stays. No item is touched. */
function startPurse(ctx, payload = {}) {
    if (ctx.chatStart !== true) ctx.fail('REFUSED', 'The purse a story starts with is set by Story Block from the greeting, before the first reply.');
    if (!isCount(payload?.amount, 0)) ctx.fail('INVALID', 'A starting purse is a whole number from 0.');
    if (!ctx.claim(START_PURSE_CLAIM)) ctx.fail('CLAIMED', 'The purse was already set from the greeting.');
    const held = ctx.read('inventory')?.wallets?.party?.[WALLET_KEY] ?? 0;
    if (touched(ctx, held)) return { summary: 'Your purse stays as it is.', data: { from: held, to: held }, narrate: false };
    const wallet = (ctx.draft('inventory').wallets.party ??= {});
    wallet[WALLET_KEY] = payload.amount;
    // (set, not moved: a replay gives this amount whatever the game's starting money is by then)
    ctx.absolute('inventory', `/wallets/party/${WALLET_KEY}`);
    return { summary: `Your purse starts at ${formatAmount(payload.amount, currencyIn(ctx))} (from the greeting).`, data: { from: held, to: payload.amount }, narrate: false };
}

export const startPurseCommands = { [START_PURSE]: startPurse };
