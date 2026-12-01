// The You tab's view-model: the reader's name, the condition block (the sentence and the tags) and the skill meters. Pure over the answers
// skills.condition, skills.list and skills.reader (and the condition sentence the scene gives).
import { conditionBlock } from './you-condition.js';
import { skillMeters } from './you-skills.js';

/** → { skillsOn, name, condition: { sentence, tags }, skills: [meter] }; `condition` null while Skills is off (no tags, the sentence only). */
export function selectYou({ condition = null, sentence = '', skills = [], reader = null } = {}) {
  return {
    skillsOn: condition !== null,
    name: typeof reader?.name === 'string' ? reader.name : '',
    condition: conditionBlock(condition, sentence),
    skills: skillMeters(skills),
  };
}
