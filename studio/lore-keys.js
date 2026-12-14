// The job: the names a lore entry is found by: how the story says a place's name, and the ways one name is written. Pure.

const PARTED = /\s+[/·|—–]\s+/; // "Auvoth / Pale Market": the story says the last part

/** "Auvoth / Pale Market" → "Pale Market"; any other name as it is. */
export const lastPart = name => String(name ?? '').split(PARTED).at(-1).trim();

/**
 * A name as a chat may write it, each a key of its own as SillyTavern compares letter for letter: as given, with the straight and the curly apostrophe
 * ("Miller's Rest", "Miller’s Rest"), and with a space for a hyphen between letters ("Flower-Speech Cradle", "Flower Speech Cradle").
 */
export function spellings(name) {
    const text = String(name ?? '').trim();
    const marks = [text, text.replace(/[’‘`]/g, '\''), text.replace(/['‘`]/g, '’')];
    return [...new Set([...marks, ...marks.map(way => way.replace(/(?<=\p{L})[-‐‑](?=\p{L})/gu, ' '))])].filter(Boolean);
}
