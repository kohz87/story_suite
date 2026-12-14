// The job: the named figures of the world a chat reads (`packs.figures`): each lore entry with a `portrait` and `names` whose picture is stored.

const isObject = value => value !== null && typeof value === 'object' && !Array.isArray(value);

/**
 * `list`: the normalized packs a chat reads (installed.js packs()); `urlOf(pack, file)`: the stored picture's URL or null (portraits.js url).
 * → `[{ pack, title, file, names, url }]` in pack and lore order, world packs only; a figure whose picture is not stored (or is gone) is left out,
 * unless `all` (then its `url` is null: NPC State reads every figure's names to record a removed portrait).
 */
export function figuresOf(list, urlOf, { all = false } = {}) {
    const out = [];
    for (const pack of Array.isArray(list) ? list : []) {
        if (pack?.kind !== 'world' || typeof pack.id !== 'string') continue;
        for (const entry of Array.isArray(pack.content?.lore) ? pack.content.lore : []) {
            if (!isObject(entry) || typeof entry.portrait !== 'string' || !Array.isArray(entry.names) || !entry.names.length) continue;
            const url = urlOf(pack.id, entry.portrait);
            if (url || all) out.push({ pack: pack.id, title: String(entry.title ?? ''), file: entry.portrait, names: entry.names.filter(name => typeof name === 'string'), url: url || null });
        }
    }
    return out;
}
