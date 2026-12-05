// The classifier's prompt: its static head and the reader's message cut into it.

import { clip } from '../common.js';

// The classifier's whole prompt stays within this many tokens (chars/4): the static head below plus
// the reader's message, cut to MESSAGE_LIMIT characters.
export const PROMPT_BUDGET = 600;
export const MESSAGE_LIMIT = 800;

// (owner, 5 Dec: the roll is for a try that could fail where failing matters, and each difficulty word says what it means)
// The same text for every message of every chat, first in the prompt, so a provider's prompt cache
// can keep it; only the reader's message (last) changes.
export const CLASSIFIER_HEAD = [
    'You sort one message a reader wrote in an interactive story.',
    'First decide whether the message needs a roll at all.',
    'No roll (answer: none): talk, questions, plans; moving, looking around, everyday work; a routine use of a skill the reader has; anything with little at stake or time to do it right; an outcome the message already settles.',
    'Roll only a try that could fail, where failing matters, and answer with exactly one line:',
    '? check <skill> — <what is attempted> | dc: fair|normal|hard|very hard|near impossible',
    '<skill> is one or two plain words, such as stealth, persuasion, athletics, perception, lore.',
    'Pick dc from the task, not who tries it (their skill is added later):',
    'fair: a small risk (slip past a dozing guard)',
    'normal: an ordinary risky try (pick a plain lock, sneak past an alert guard, strike a trained fighter)',
    'hard: real danger, a skilled opponent or bad conditions (a shot in a gale, lie to a suspicious captain)',
    'very hard: a feat few could do (leap a rooftop gap under fire)',
    'near impossible: almost never works (talk a dragon out of its hoard)',
    'Answer with that one line only.',
    '',
    'The message:',
].join('\n');

/** The classifier's prompt for the reader's `message`: the static head, the reader's own skills (when any), then the message. */
export function classifierPrompt(message, skills = []) {
    const own = (Array.isArray(skills) ? skills : []).map(name => clip(String(name), 40)).filter(Boolean);
    const mine = own.length ? `The reader's own skills (name one of these as <skill> when it is what the action uses): ${own.join(', ')}\n` : '';
    return `${CLASSIFIER_HEAD}\n${mine}"""\n${clip(message, MESSAGE_LIMIT)}\n"""`;
}
