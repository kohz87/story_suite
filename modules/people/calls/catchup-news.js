/* NPC State catch-up evidence (role: catchup-news). Pure: which people a reply gives the quiet Refresh something to read about. A person has news when the
   reply's story text, or the NPC State lines it was read from, name them (their name, any one word of it, or an aka name: whole words, any case; a name written in a script without spaces matches as plain text). The picker (catchup-pick.js) passes
   over a person already Refreshed who has had no news since. */

const escape = text => text.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&');
const SPACELESS = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}\p{Script=Thai}]/u;   // (no spaces between words: no word edges to check)
const named = (label, source) => new RegExp(SPACELESS.test(label) ? escape(label) : `(?<![\\p{L}\\p{N}])${escape(label)}(?![\\p{L}\\p{N}])`, 'iu').test(source);

/** Every string value inside `value` (lines, fields, nested), as a list: the text to search, without JSON's escapes. */
export function stringsIn(value, found = []) {
    if (typeof value === 'string') found.push(value);
    else if (value && typeof value === 'object') for (const item of Object.values(value)) stringsIn(item, found);
    return found;
}

/** The ids of the people (records with id, name, aliases) that any of `texts` names. Archived people are left out. */
export function newsIds(npcs, texts) {
    const source = (Array.isArray(texts) ? texts : [texts]).filter(item => typeof item === 'string' && item).join('\n');
    if (!source) return [];
    const ids = [];
    for (const npc of Array.isArray(npcs) ? npcs : []) {
        if (!npc?.id || npc.archived) continue;
        const names = [npc.name, ...(Array.isArray(npc.aliases) ? npc.aliases : [])].map(name => (typeof name === 'string' ? name.trim() : '')).filter(Boolean);
        // (a person called by any one word of their name is named too: a first name, or the name after a title; a word two people share names
        // both, and over-matching only falls back to the old Refresh)
        const labels = [...names, ...names.flatMap(name => name.split(/\s+/u))];
        if (labels.some(label => named(label, source))) ids.push(npc.id);
    }
    return ids;
}
