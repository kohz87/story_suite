// Story Director v2, part **cast**: one planner call for two questions due on the same reply (the cast's moves or judge, and a kind of person sought).

import { SOUGHT_SYSTEM, SYSTEM } from './prompts.js';
import { stripThinking } from './read.js';

// Only the second question's rules are added to the cast's: the first paragraph of the sought prompt is what the joined one says in its own words.
const SOUGHT_RULES = SOUGHT_SYSTEM.slice(SOUGHT_SYSTEM.indexOf('## Rules\n') + '## Rules\n'.length);

const BOTH_SYSTEM = `${SYSTEM}

## A second question: a kind of person
The second question asks only whether {{user}} is looking for a KIND of person that one of the people listed under it fits. These rules are for it alone:
${SOUGHT_RULES}`;

const BOTH_END = 'Answer in two parts. Part one answers question 1 (its lines, or none). Then write a line that says only "Sought:" and under it answer question 2 (its line, or none). Write both parts, even when the answer is none.';

/** The one request for two questions: `move` is the cast's `{ system, prompt }`, `sought` the sought call's. */
export function bothRequest(move, sought) {
    const prompt = ['Two questions follow. Answer both.', '', '## Question 1: the cast', move.prompt, '', '## Question 2: a kind of person', sought.prompt, '', BOTH_END].join('\n');
    return { system: BOTH_SYSTEM, prompt };
}

const MARKER = /^[\s#>*_-]*sought\s*:[\s*_]*(.*)$/im;
const answered = text => /^\W*(?:[~>!?]|none\b)/im.test(text);

/** The answer cut into its two parts: `{ move, sought }`, each the text of its part or null when that part is missing (no `Sought:` line, or nothing under a part). */
export function splitBoth(text) {
    const clean = stripThinking(text);
    const found = MARKER.exec(clean);
    const move = found ? clean.slice(0, found.index) : clean;
    const sought = found ? `${found[1]}\n${clean.slice(found.index + found[0].length)}` : '';
    return { move: answered(move) ? move : null, sought: found && answered(sought) ? sought : null };
}
