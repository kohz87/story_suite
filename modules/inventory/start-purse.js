// The purse at the story's start, from the greeting's start line: the `inventory.startPurse` command, which the chatStart hook (scene/start-place.js) asks for. Pure.

import { WALLET_KEY, formatAmount } from './money.js';
import { currencyIn } from './stacks.js';
import { isCount } from './state.js';

export const START_PURSE = 'inventory.startPurse';
export const START_PURSE_CLAIM = 'start:purse';

const readers = list => list.map(entry => entry.receipt).filter(receipt => receipt.cause === 'ui');

/** Whether the reader set the purse (its own command, or a Bag Edit that did), to any number, also the one it was. `receipts`: `[{ receipt }]`. The card and the Bag ask it too, before the first reply. */
export const purseSet = receipts => readers(receipts).some(({ type, data }) => type === 'wallet.set' || (type === 'inventory.bagEdit' && data?.to !== undefined));

// Whether the reader changed the purse in this chat: they set it, or something else they did wrote it (a purchase). Their other edits say nothing of it,
// whatever the game's starting money is by now.
function touched(ctx) {
    return purseSet(ctx.receipts())
        || readers(ctx.receiptsWriting('inventory', `/wallets/party/${WALLET_KEY}`)).length > 0;
}

/** `{ amount }` (from the chatStart step only: ctx.chatStart): the party's purse as the greeting gives it, in place of the game's; a purse changed in this chat stays. No item is touched. */
function startPurse(ctx, payload = {}) {
    if (ctx.chatStart !== true) ctx.fail('REFUSED', 'The purse a story starts with is set by Story Block from the greeting, before the first reply.');
    if (!isCount(payload?.amount, 0)) ctx.fail('INVALID', 'A starting purse is a whole number from 0.');
    if (!ctx.claim(START_PURSE_CLAIM)) ctx.fail('CLAIMED', 'The purse was already set from the greeting.');
    const held = ctx.read('inventory')?.wallets?.party?.[WALLET_KEY] ?? 0;
    if (touched(ctx)) return { summary: 'Your purse stays as it is.', data: { from: held, to: held }, narrate: false };
    const wallet = (ctx.draft('inventory').wallets.party ??= {});
    wallet[WALLET_KEY] = payload.amount;
    // (set, not moved: a replay gives this amount whatever the game's starting money is by then)
    ctx.absolute('inventory', `/wallets/party/${WALLET_KEY}`);
    return { summary: `Your purse starts at ${formatAmount(payload.amount, currencyIn(ctx))} (from the greeting).`, data: { from: held, to: payload.amount }, narrate: false };
}

export const startPurseCommands = { [START_PURSE]: startPurse };
