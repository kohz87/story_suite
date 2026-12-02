// What the New character window (play-wizard.js) reads from the engine and from SillyTavern: a query, the persona's name and the
// chat's id. Built from Story Block's sdk and SillyTavern's live context. Nothing is written here; the window's commands go
// through `command` (attach.js), and a failed read answers its fallback so the window still opens.

const safe = (fn, fallback) => { try { return fn() ?? fallback; } catch { return fallback; } };
const clean = text => String(text ?? '').replace(/\s+/g, ' ').trim();

/**
 * `createPlayWorld({ sdk, ctx })` (`ctx()` is SillyTavern's live context) → { query(name, args), readerName(), chatId() }.
 * `query` answers null when the engine cannot answer it.
 */
export function createPlayWorld({ sdk, ctx = () => null } = {}) {
  const query = (name, args) => { try { return sdk?.query?.(name, args) ?? null; } catch { return null; } };
  const readerName = () => clean(safe(() => ctx()?.name1, ''));
  const chatId = () => String(safe(() => ctx()?.getCurrentChatId?.() ?? ctx()?.chatId, '') ?? '');
  return { query, readerName, chatId };
}
