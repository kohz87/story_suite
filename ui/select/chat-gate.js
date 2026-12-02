// Whether the reply cards may show at all: only in an open chat that has Story Suite state (a reply's own record, or the chat's metadata part).
// The welcome page's greeting (no chat open) and a temporary chat without suite state get no card. Pure: reads the chat and metadata it is given.
import { KEY, readRecord } from '../../core/persist.js';

/** True when the chat has Story Suite state: some reply carries a record, or the chat's metadata holds the suite's own part. */
export function suiteStateOn(chat, metadata) {
  if (metadata && typeof metadata[KEY] === 'object' && metadata[KEY] !== null) return true;
  return Array.isArray(chat) && chat.some(message => readRecord(message) !== null);
}

/** True when the reply cards may show: a chat is open (`chatId` is set) and it has suite state (suiteStateOn). */
export function cardsMayShow({ chatId = '', chat = [], metadata = null } = {}) {
  return String(chatId ?? '').trim() !== '' && suiteStateOn(chat, metadata);
}
