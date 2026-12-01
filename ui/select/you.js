// The You tab's view-model: the reader's name, the condition block (the sentence and the tags) and the skill meters. Pure over the answers
// skills.condition, skills.list and skills.reader (and the condition sentence the scene gives).
import { conditionBlock } from './you-condition.js';
import { skillMeters } from './you-skills.js';

/** → { skillsOn, name, condition: { sentence, tags }, skills: [meter] }; tags: with Skills off only the other states and gear. */
export function selectYou({ condition = null, sentence = '', skills = [], reader = null, words = null } = {}) {
  // (with Skills off there is no wound or Strain view, but the sentence's other states and gear still show as tags, as the closed card shows them)
  const view = condition ?? { tags: [...(words?.other ?? []).map(text => ({ kind: 'other', text })), ...(words?.gear ?? []).map(text => ({ kind: 'gear', text }))] };
  return {
    skillsOn: condition !== null,
    name: typeof reader?.name === 'string' ? reader.name : '',
    condition: conditionBlock(view, sentence),
    skills: skillMeters(skills),
  };
}
