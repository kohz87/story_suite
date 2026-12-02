// The You tab's view-model: the reader's name and the skill meters. Pure over the answers skills.condition (the Skills gate), skills.list and
// skills.reader. The condition itself is the card's, not this tab's.
import { skillMeters } from './you-skills.js';

/** → { skillsOn, name, skills: [meter] }; skillsOn is false when the Skills answer is null (Skills off). */
export function selectYou({ condition = null, skills = [], reader = null } = {}) {
  return {
    skillsOn: condition !== null,
    name: typeof reader?.name === 'string' ? reader.name : '',
    skills: skillMeters(skills),
  };
}
