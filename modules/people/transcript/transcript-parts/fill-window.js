// The story a new person's fill-in is sent: the reply that brought them in with the message before it and anything newer, or from where the recent window first names them.
import { cleanMessage } from './shared-clean.js';
import { activeChat } from './gate.js';
import { readContext, readScanDepth } from './source.js';

// Their whole name in any letter case, or one of its longer words written as a name.
function namesThem(line, names) {
    const low = line.toLowerCase();
    const words = new Set(line.split(/[^\p{L}\p{N}'’-]+/u));
    return names.some(name => low.includes(name.toLowerCase()) || name.split(/\s+/).some(word => word.length > 3 && /^\p{Lu}/u.test(word) && words.has(word)));
}

/** `names`: the people asked about; `reply`: the index of the reply that brought them in; `limit`: the recent window it never goes past. All of that window when the reply is no longer in it. */
export function fillTranscript(limit, { names = [], reply = null } = {}) {
    const chat = activeChat(readContext().chat || []);
    const count = Math.max(2, Math.min(30, Number(limit ?? readScanDepth()) || 6));
    const lines = [];
    for (let i = chat.length - 1; i >= 0 && lines.length < count; i -= 1) {
        const line = chat[i] && !chat[i].is_system ? cleanMessage(chat[i]) : '';
        if (line) lines.unshift({ i, line, user: chat[i].is_user === true });
    }
    const all = list => list.map(item => item.line).join('\n');
    const theirs = lines.findIndex(item => item.i === reply);
    if (theirs < 0) return all(lines);
    const exchange = theirs > 0 && lines[theirs - 1].user ? theirs - 1 : theirs;
    const wanted = names.map(name => String(name ?? '').trim()).filter(Boolean);
    const named = lines.findIndex(item => namesThem(item.line, wanted));
    return all(lines.slice(named < 0 ? exchange : Math.min(named, exchange)));
}
