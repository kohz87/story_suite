// What the newest story reply did, for Diagnostics › This reply: how many of its change lines were read, and which helpers wrote lines for it.

import { replyLines } from './chat.js';

// The change lines of that reply the engine turned away (it keeps them as problems, each with the line it did not use), each counted once.
const turnedAway = (problems, index, shown) => new Set(problems.filter(item => item?.index === index && typeof item.line === 'string' && /was not used/.test(String(item.message))).map(item => item.line).filter(line => !shown.has(line))).size;

/**
 * `read(name, args)` asks the sdk; `index` is the newest story reply's place in the chat (null with none); `repaired` true when that reply holds a repair; `problems` the turn's raw problem items.
 * → { changeLines: { read, of } | null, helpers: [names] } or null with no reply.
 */
export function selectReplyFacts(read, index, repaired = false, problems = []) {
  if (!Number.isInteger(index)) return null;
  const lines = replyLines({ 'reply.changes': read('reply.changes', { asOf: index, index }) });
  const helpers = [repaired ? 'Repair' : null, lines?.some(line => line.assist) && !repaired ? 'Assist' : null].filter(Boolean);
  const away = turnedAway(problems, index, new Set((lines ?? []).map(line => line.line)));
  return { changeLines: lines || away ? { read: (lines ?? []).filter(line => line.applied).length, of: (lines ?? []).length + away } : null, helpers };
}
