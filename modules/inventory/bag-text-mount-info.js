// What a story mount's header says after its number in the Bag's text: its description, then an animal's age last, as an item's line has its note and its
// weight: "[Inventory > You > Sleet | 40 | dapple-grey filly | age: 4 years]", "[… | 40 | | age: 4 years]" with no description. Pure.

import { MAX_DESC } from '../scene/mounts-parts/caps-told.js';
import { parseAge } from '../scene/mounts-parts/age-words.js';
import { cleanName } from '../scene/names.js';

const tidy = text => String(text ?? '').replace(/\s+/g, ' ').trim();
const AGE = /^age\s*:/i;
// (a description that reads as an age or as the word "base" is written with a bar after it, so it is read as a description again)
const READS_ELSE = /^(?:age\s*:.*|base)$/i;

/** The end of a mount's header: " | desc | age: 4 years", '' for a mount with neither. */
export function mountInfoText({ desc = '', age = '' } = {}) {
  const said = tidy(desc).replace(/\|/g, '/');
  if (age) return ` | ${said ? `${said} ` : ''}| age: ${age}`;
  return said ? ` | ${said}${READS_ELSE.test(said) ? ' |' : ''}` : '';
}

/** The header's `fields` after its number → `{ desc, age }` ('' for none), or `{ message }` when one is wrong. `roomy`: a line the Bag wrote itself. */
export function readMountInfo(fields, { roomy = false } = {}) {
  const last = tidy(fields.at(-1));
  const aged = AGE.test(last);
  const desc = tidy((aged || (last === '' && fields.length > 1) ? fields.slice(0, -1) : fields).join('/'));
  const age = aged ? tidy(last.replace(AGE, '')) : '';
  if (!roomy && [...desc].length > MAX_DESC) return { message: `a mount's description is at most ${MAX_DESC} characters.` };
  if (!roomy && age && !parseAge(age)) return { message: 'an animal\'s age is like age: 4 years, age: 19 months or age: about 6.' };
  return { desc, age };
}

/** The `mounts.edit` payloads of the story mounts whose header (one with its number) says another description or age than it opened with; '' clears one. */
export function mountInfoEdits(before, parsed) {
  const now = new Map([...parsed.carriers.values()].filter(row => row.story && row.explicit).map(row => [row.story, row.info]));
  return [...before.carriers.values()].filter(row => row.story && now.has(row.story)).map(row => {
    const changed = ['desc', 'age'].filter(field => (now.get(row.story)?.[field] ?? '') !== (row.info?.[field] ?? ''));
    return { mount: row.story, ...Object.fromEntries(changed.map(field => [field, now.get(row.story)?.[field] ?? ''])) };
  }).filter(edit => Object.keys(edit).length > 1);
}

/** The line errors of the headers that describe what is no mount of the story's: only those have a description or an age there. */
export const strayInfo = parsed => [...parsed.carriers.values()].filter(row => !row.story && (row.info?.desc || row.info?.age))
  .map(row => ({ line: row.line, message: `Line ${row.line}: only a mount or cart of the story has a description or an age in its header, and ${cleanName(row.name)} is none.` }));
