// The You tab's view-model: the reader's name, the skill meters and the lasting note. Pure over the answers skills.condition (the Skills gate), skills.list,
// skills.reader and scene.you. The condition itself is the card's, not this tab's.
import { skillMeters } from './you-skills.js';

/** → { skillsOn, name, skills: [meter], always? }; skillsOn is false when the Skills answer is null (Skills off), `always` (what is always true of the reader) is there only once set. */
export function selectYou({ condition = null, skills = [], reader = null, you = null } = {}) {
  const always = typeof you?.always === 'string' ? you.always : '';
  return {
    skillsOn: condition !== null,
    name: typeof reader?.name === 'string' ? reader.name : '',
    skills: skillMeters(skills),
    ...(always ? { always } : {}),
  };
}
