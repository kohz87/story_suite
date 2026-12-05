// Writes the Set start window's start line into the greeting (message 0) through SillyTavern: the text and its shown swipe, told as an edit of that
// message and saved with the chat. The greeting stays the one source: the first reply reads the line from it. Only while the start is still to be made.

import { findStartLines, withStartLine } from '../../core/start-line.js';
import { startRefusal } from '../select/start-card.js';
import { openedFor } from '../select/start-setup.js';

const refused = (message, code = 'REFUSED') => ({ ok: false, code, message });

// One start line on its own, or nothing.
const oneLine = line => line === '' || (findStartLines(line).length === 1 && findStartLines(line)[0].alone && !/[\r\n]/.test(line));

/**
 * `context()` is SillyTavern's getContext; `{ line, opened }`: composeStartLine's comment ('' to take the greeting's line out) and the window's
 * selectStartSetup `opened`; `sdk` the engine's; `generating()` whether SillyTavern is writing a reply now. All is checked at the moment of Save.
 * → `{ ok }` or `{ ok: false, code, message }`.
 */
export async function setStartCommand(context, { line, opened } = {}, { sdk = null, generating = () => false } = {}) {
  const ctx = context?.();
  if (!ctx || !Array.isArray(ctx.chat)) return refused('No chat is open.');
  if (typeof line !== 'string' || !oneLine(line)) return refused('That is not a start line.', 'INVALID');
  if (opened !== openedFor(ctx)) return refused('Another chat or greeting is open now, so nothing was saved. Close this window and open Set start again.');
  if (generating()) return refused('A reply is being written, so the start cannot be changed now.');
  const why = startRefusal({ chat: ctx.chat, view: () => sdk?.view?.(), receipts: sdk?.receipts?.() ?? [] });
  if (why) return refused(why);
  const message = ctx.chat[0];
  const before = String(message.mes ?? '');
  const text = withStartLine(before, line);
  if (text === before) return { ok: true };
  const swipe = Array.isArray(message.swipes) ? message.swipe_id ?? 0 : null;
  message.mes = text;
  if (swipe !== null) message.swipes[swipe] = text;
  // (the reader's own edit makes the chat used: SillyTavern replaces the lone greeting of an untainted chat when the card is saved or the chat renamed)
  if (ctx.chatMetadata) ctx.chatMetadata.tainted = true;
  try {
    const types = ctx.eventTypes ?? ctx.event_types ?? {};
    if (types.MESSAGE_EDITED) await ctx.eventSource?.emit?.(types.MESSAGE_EDITED, 0);
    try { ctx.updateMessageBlock?.(0, message); } catch { /* not drawn yet: SillyTavern draws it from the saved text */ }
    if (types.MESSAGE_UPDATED) await ctx.eventSource?.emit?.(types.MESSAGE_UPDATED, 0);
    await ctx.saveChat?.();
  } catch (error) {
    return refused(`The start was changed here but could not be saved: ${error?.message ?? error}`, 'FAILED');
  }
  return { ok: true };
}
