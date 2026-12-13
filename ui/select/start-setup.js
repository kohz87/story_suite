// The Set start window's model: what a start line is read against (core/start-line.js startInputs), the pack's start place and the text the window
// opens with and Reset puts back. Pure on the query, the greeting and the persona.

import { startFormTexts, startInputs } from '../../core/start-line.js';

/** Which chat and greeting swipe `context` (SillyTavern's getContext) has open, as one text: Save compares it with the one its window opened for. */
export const openedFor = context => JSON.stringify([String(context?.getCurrentChatId?.() ?? context?.chatId ?? ''), String(context?.characterId ?? ''), String(context?.groupId ?? ''), context?.chat?.[0]?.swipe_id ?? 0]);

/**
 * `read(name, args)` the port's query (a gap is null). `context` SillyTavern's getContext. → `{ opened (openedFor), inputs, home ({ name, region } of the pack's start place, or null), era, keep (the line's other fields, which the window leaves alone; or {}), wrong (what in the line could not be read, a message each), texts: { current, pack },
 * you (the reader's name) }`, or null when there is nothing to set: no clock to read dates on, or no world whose places can be named.
 */
export function selectStartSetup(read, { context = null, persona = '' } = {}) {
  if (!read('director.calendar', {})) return null;
  const inputs = startInputs(read);
  if (!inputs.world) return null;
  const place = read('packs.start', {})?.scene?.place ?? null;
  const home = place?.name ? { name: place.name, region: place.region ?? '' } : null;
  const { current, pack, era, keep = {}, wrong = [] } = startFormTexts(String(context?.chat?.[0]?.mes ?? ''), inputs, home?.name ?? '');
  return { opened: openedFor(context), inputs, home, era, keep, wrong, texts: { current, pack }, you: String(persona ?? '') };
}
