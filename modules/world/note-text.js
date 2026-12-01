// Story Director: the note's fixed text (pure).
//
// Change instruction, Pacing, encounter, NPC-plans and While away cues. Moved out of note.js;
// note.js re-exports every public name.
// Public face: re-exports its parts.

export { changeInstruction, npcPlansOnly } from './note-text-parts/instruction.js';
export { pacing, pacingNoChanges, encounterCue } from './note-text-parts/pacing.js';
export { awayCue, awayRecord, awayArrival, awayDeadline } from './note-text-parts/away.js';
