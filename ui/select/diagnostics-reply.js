// What the newest story reply did, for Diagnostics › This reply: how many of its change lines were read, and which helpers wrote lines for it.

import { replyLines } from './chat.js';

/**
 * `read(name, args)` asks the sdk; `index` is the newest story reply's place in the chat (null with none); `repaired` true when that reply holds a repair.
 * → { changeLines: { read, of } | null, helpers: [names] } or null with no reply.
 */
export function selectReplyFacts(read, index, repaired = false) {
  if (!Number.isInteger(index)) return null;
  const lines = replyLines({ 'reply.changes': read('reply.changes', { asOf: index, index }) });
  const helpers = [repaired ? 'Repair' : null, lines?.some(line => line.assist) && !repaired ? 'Assist' : null].filter(Boolean);
  return { changeLines: lines ? { read: lines.filter(line => line.applied).length, of: lines.length } : null, helpers };
}
