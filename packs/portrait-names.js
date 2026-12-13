// The job: the picture files a pack names: its cast's portraits, their forms' and its lore figures' (a lore entry's `portrait`). Pure; reads a pack as
// its file writes it or as the checker keeps it (both hold `content.cast` and `content.lore`).

const named = list => (Array.isArray(list) ? list : []).map(record => record?.portrait).filter(name => typeof name === 'string' && name);
// Each person's own picture, then the ones of their forms (`forms[n].portrait`).
const castNamed = list => (Array.isArray(list) ? list : []).flatMap(person => [...named([person]), ...named(person?.forms)]);

/** The portrait files the cast names, their forms' among them, in cast order, each once: what a card may carry. */
export const castPortraitNames = pack => [...new Set(castNamed(pack?.content?.cast))];

/** Every picture file the pack names: the cast's (each person's, then their forms') in cast order, then the lore figures' in lore order, each once (a file both name is one file): what an import stores and a zip carries. */
export const packPortraitNames = pack => [...new Set([...castNamed(pack?.content?.cast), ...named(pack?.content?.lore)])];
