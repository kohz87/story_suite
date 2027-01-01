// What the greeting's start line gives the reader's character, while the first reply, which sets it, is still to come: the Bag shows the purse, clothes and things, the You tab
// the skills and the lasting note, and the newest card the purse. Read with the reply's own reader of the line (greetingStartOf), so a chat with no Story Director, no world or several greetings
// is answered as the reply will treat it. Nothing is stored.

import { readRecord } from '../../core/persist.js';
import { greetingStartOf } from '../../core/start-line.js';
import { WALLET_KEY } from '../../modules/inventory/money.js';
import { START_PURSE_CLAIM, purseSet } from '../../modules/inventory/start-purse.js';
import { START_ITEMS_CLAIM } from '../../modules/inventory/start-items.js';
import { YOU_SHORT_CHARS } from '../../modules/scene/constants.js';
import { START_YOU_CLAIM } from '../../modules/scene/start-you.js';
import { youText } from '../../modules/scene/you-parts/text.js';
import { START_SKILLS_CLAIM } from '../../modules/skills/start-command.js';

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

const nameKey = value => String(value ?? '').trim().toLowerCase();
// The entries of `list` the reader has nothing of that name of yet, each as `{ name, note, desc }`.
const fresh = (list, held, note) => list.filter(entry => !held.has(nameKey(entry.name))).map(entry => ({ name: entry.name, note: note(entry), desc: entry.desc ?? '' }));

// The skills and things to come, `{ skills?, items? }`: none with the Skills switch off, and none the reader has by that name already.
function givenOwn(read, found, open, state) {
  const { stacks = {}, defs = {} } = state?.domains?.inventory ?? {};
  const skills = found.skills && open(START_SKILLS_CLAIM) && read('skills.condition', null) !== null
    ? fresh(found.skills, new Set((read('skills.list', {}) ?? []).map(row => nameKey(row.name))), entry => entry.rank ?? 'Novice') : [];
  const items = found.items && open(START_ITEMS_CLAIM)
    ? fresh(found.items, new Set(Object.values(stacks).filter(stack => stack.owner === 'party').map(stack => nameKey(defs[stack.def]?.name))), entry => [entry.qty > 1 ? `×${entry.qty}` : '', entry.equipped ? 'equipped' : ''].filter(Boolean).join(', ')) : [];
  return { ...(skills.length ? { skills } : {}), ...(items.length ? { items } : {}) };
}

// Whether the story has answered the reader already: the line was read then, or is passed by.
const answered = chat => chat.some((message, index) => !message.is_user && !message.is_system && chat.slice(0, index).some(earlier => earlier.is_user && !earlier.is_system));

/**
 * `{ coin?, outfit?, always?, skills?, items? }` (the purse in the smallest unit; the last two `[{ name, note, desc }]`), {} when there is nothing to come. What was set in this chat stays, as in the commands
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
  const always = found.you?.always && open(START_YOU_CLAIM) && held.always === undefined && read('scene.you', {});
  return { ...(coin ? { coin: found.money } : {}), ...(outfit ? { outfit: youText(found.you.outfit, YOU_SHORT_CHARS) } : {}), ...(always ? { always: youText(found.you.always) } : {}), ...givenOwn(read, found, open, seen.state) };
}
