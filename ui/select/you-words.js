// The free words of the reader's condition for the You tab's tags: the other states (blue) and the worn-down gear (grey). They are the tags the story
// gave (`scene.you.tags`, tones blue and grey) or, with none, the condition sentence with its lead words (wounds, Strain) taken off and cut at each ";" and ",".
import { stripLead } from '../../modules/skills/condition-lead.js';

const text = value => (typeof value === 'string' ? value.trim() : '');

/** `you` is the scene's `scene.you` answer, `lead` the lead words skills.condition gives → { other: [words], gear: [words] }. */
export function freeWords(you, lead = []) {
  const given = (Array.isArray(you?.tags) ? you.tags : []).filter(tag => tag && typeof tag === 'object');
  const wanted = tone => given.filter(tag => tag.tone === tone).map(tag => text(tag.text)).filter(Boolean);
  if (given.length) return { other: wanted('blue'), gear: wanted('grey') };
  const free = stripLead(text(you?.condition), Array.isArray(lead) ? lead : []);
  return { other: free.split(/[;,]/u).map(text).filter(Boolean), gear: [] };
}
