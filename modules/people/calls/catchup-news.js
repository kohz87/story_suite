/* NPC State catch-up evidence (role: catchup-news). Pure: which people a reply gives the quiet Refresh something to read about. A person has news when the
   reply's story text, or the NPC State lines it was read from, name them (their name or an aka name, whole words, any case). The picker (catchup-pick.js) passes
   over a person already Refreshed who has had no news since. */

const escape = text => text.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&');

/** The ids of the people (records with id, name, aliases) that any of `texts` names. Archived people are left out. */
export function newsIds(npcs, texts) {
    const source = (Array.isArray(texts) ? texts : [texts]).filter(item => typeof item === 'string' && item).join('\n');
    if (!source) return [];
    const ids = [];
    for (const npc of Array.isArray(npcs) ? npcs : []) {
        if (!npc?.id || npc.archived) continue;
        const names = [npc.name, ...(Array.isArray(npc.aliases) ? npc.aliases : [])].map(name => (typeof name === 'string' ? name.trim() : '')).filter(Boolean);
        if (names.some(name => new RegExp(`(?<![\\p{L}\\p{N}])${escape(name)}(?![\\p{L}\\p{N}])`, 'iu').test(source))) ids.push(npc.id);
    }
    return ids;
}
