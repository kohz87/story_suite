// Whether the You tab shows New character: only while the chat has no character yet. With Skills on, a character is a name or a skill set up
// through character creation (or taught by the story); with Skills off, the skills and their name are not drawn, so the character is the
// reader's own persona sheet (the look the scene holds for them). Pure over the answers it is handed.

/** Whether the scene's own `you` answer (`scene.you`) holds the reader's persona sheet: a look or an outfit written for them. */
export function personaSheetOf(you) {
  return ['look', 'outfit'].some(key => typeof you?.[key] === 'string' && you[key].trim() !== '');
}

/**
 * → true while the chat has no character: `skillsOn` (the Skills feature) decides which answer counts. `name` is the name given at character
 * creation (skills.reader), `skillCount` the number of skills (skills.list), `personaSheet` from personaSheetOf().
 */
export function showNewCharacter({ name = '', skillCount = 0, skillsOn = true, personaSheet = false } = {}) {
  if (!skillsOn) return !personaSheet;
  return !String(name ?? '').trim() && !(Number(skillCount) > 0);
}
