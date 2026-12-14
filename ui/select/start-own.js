// The purse and clothes the greeting's start line gives the reader's character, while the first reply, which sets them, is still to come: the Bag shows both and
// the newest card the purse. Read with the reply's own reader of the line (greetingStartOf), so a chat with no Story Director, no world or several greetings
// is answered as the reply will treat it. Nothing is stored.

import { readRecord } from '../../core/persist.js';
import { greetingStartOf } from '../../core/start-line.js';
import { WALLET_KEY } from '../../modules/inventory/money.js';
import { START_PURSE_CLAIM, purseSet } from '../../modules/inventory/start-purse.js';
import { YOU_SHORT_CHARS } from '../../modules/scene/constants.js';
import { START_YOU_CLAIM } from '../../modules/scene/start-you.js';
import { youText } from '../../modules/scene/you-parts/text.js';

const COIN = `/domains/inventory/wallets/party/${WALLET_KEY}`;

// Whether something else the reader did wrote the purse (a purchase), as the command asks it (core/commands/state.js writersOf): each receipt's ops end with its rev.
function purseMoved(chat, receipts) {
  return receipts.some(({ index, receipt }) => {
    if (receipt.cause !== 'ui') return false;
    let wrote = false;
    for (const op of readRecord(chat[index])?.ops ?? []) {
      if (op?.path !== '/meta/rev') { wrote ||= op?.path === COIN || (COIN.startsWith(`${op?.path}/`) && JSON.stringify(op.value ?? null).includes(`"${WALLET_KEY}"`)); continue; }
      if (wrote && op.value === receipt.rev) return true;
      wrote = false;
    }
    return false;
  });
}

// Whether the story has answered the reader already: the line was read then, or is passed by.
const answered = chat => chat.some((message, index) => !message.is_user && !message.is_system && chat.slice(0, index).some(earlier => earlier.is_user && !earlier.is_system));

/**
 * `{ coin?, outfit? }` (the purse in the smallest unit), {} when there is nothing to come. What was set in this chat stays, as in the commands
 * (inventory/start-purse.js, scene/start-you.js). `read` the port's query, `view()` the sdk's view, `receipts` the sdk's.
 */
export function startOwn(read, { chat = [], view, receipts = [] }) {
  const seen = view?.();
  const found = seen && !answered(chat) ? greetingStartOf(seen, { commit: true }) : null;
  if (!found) return {};
  const open = claim => !Object.hasOwn(seen.state?.meta?.claims ?? {}, claim);
  const held = seen.state?.domains?.scene?.you ?? {};
  const coin = found.money !== undefined && open(START_PURSE_CLAIM) && !purseSet(receipts) && !purseMoved(chat, receipts);
  // (no scene.you answer: the look is switched off)
  const outfit = found.you?.outfit && open(START_YOU_CLAIM) && held.outfit === undefined && !held.wearing && read('scene.you', {});
  return { ...(coin ? { coin: found.money } : {}), ...(outfit ? { outfit: youText(found.you.outfit, YOU_SHORT_CHARS) } : {}) };
}
