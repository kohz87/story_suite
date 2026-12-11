// The job: the picture files a pack names: its cast's portraits and its lore figures' (a lore entry's `portrait`). Pure; reads a pack as
// its file writes it or as the checker keeps it (both hold `content.cast` and `content.lore`).

const named = list => (Array.isArray(list) ? list : []).map(record => record?.portrait).filter(name => typeof name === 'string' && name);

/** The portrait files the cast names, in cast order, each once: what a card may carry. */
export const castPortraitNames = pack => [...new Set(named(pack?.content?.cast))];

/** Every picture file the pack names: the cast's in cast order, then the lore figures' in lore order, each once (a file both name is one file): what an import stores and a zip carries. */
export const packPortraitNames = pack => [...new Set([...named(pack?.content?.cast), ...named(pack?.content?.lore)])];
