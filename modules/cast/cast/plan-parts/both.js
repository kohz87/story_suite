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

// The second part's marker: "Sought:" (bold, heading or quote marks around it, the colon in or out of the bold), or the prompt's own
// "Question 2 (Sought):" / "Part two:" heading. A bare "Sought" without a colon is not one, and a "Question 2" / "Part two" line counts only
// when it ends after the label (or a "(...)" note) or goes on after a colon or dash, so prose that starts with those words is not one.
const MARKER = /^[\s#>*_-]*(?:(?:question|part)[ \t]*(?:2|two)\b[ \t*_.)]*(?:\([^)\n]*\)[ \t*_]*)?(?:[:–—-][ \t*_]*(.*)|()$)|\(?sought\)?[ \t*_]*\)?[ \t]*:[ \t*_]*(.*))$/gim;
const answered = text => /^\W*(?:[~>!?]|none\b)/im.test(text);

/**
 * The answer cut into its two parts: `{ move, sought }`, each the text of its part or null when that part is missing. It splits at the first
 * marker with an answer before it. With no marker, a `?` line is the sought part. Part one in prose only is an empty answer, as when sent alone.
 */
export function splitBoth(text) {
    const clean = stripThinking(text);
    const all = [...clean.matchAll(MARKER)];
    const found = all.find(m => answered(clean.slice(0, m.index))) ?? all[0];
    if (!found) return { move: answered(clean) ? clean : null, sought: /^\W*\?/m.test(clean) ? clean : null };
    const move = clean.slice(0, found.index);
    const sought = `${found[1] ?? found[2] ?? found[3] ?? ''}\n${clean.slice(found.index + found[0].length)}`;
    return { move: /\S/.test(move) ? move : null, sought: answered(sought) ? sought : null };
}
