// Which stacks are told and shown as one line with their count summed ("Straight boning knives ×6"): the one rule of the Bag tab's list and the
// narrator's inventory lines. Only what is told or shown: each stack stays as it is. Pure over a listItems row.

import { condText, promptNote } from './prompt-parts/phrases.js';

const low = text => String(text ?? '').trim().toLowerCase();

/**
 * A row's key: things of one kind, name and condition share it, key items apart from the rest. Equipment (each piece is a stack of its own) shares it
 * only with a piece that is the same in all else: its note, description, rarity and whose signature piece it is. Where it lies and who has it
 * are the caller's: rows are compared within one owner and one place.
 */
export function pileKey(row) {
    const piece = row.kind === 'equipment' ? [low(promptNote(row.note)), low(row.desc), row.rarity ?? 'common', row.bound?.who ?? null] : [];
    return JSON.stringify([row.kind, row.key === true, low(row.name), condText(row), ...piece]);
}
