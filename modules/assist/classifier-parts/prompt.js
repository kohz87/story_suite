// The classifier's prompt: its static head, the reader's skills and the companions here, and the reader's message cut into it.

import { clip } from '../common.js';
import { sceneLine } from './scene-line.js';

// The classifier's whole prompt stays within this many tokens (chars/4): the static head below, the companions' line (cut to
// COMPANIONS_CHARS), the story-just-before line (its quote is shortened first) and the reader's message, cut to MESSAGE_LIMIT characters.
export const PROMPT_BUDGET = 950;
export const MESSAGE_LIMIT = 800;
const COMPANIONS_CHARS = 440;
const COMPANION_SKILLS = 8;
// The reader's own skills (up to 40 names) are cut to whole names within this many characters, so the prompt stays within PROMPT_BUDGET.
const SKILLS_CHARS = 420;

// (owner, 5 Dec: the roll is for a try that could fail where failing matters, and each difficulty word says what it means)
// The same text for every message of every chat, first in the prompt, so a provider's prompt cache
// can keep it; only the reader's message (last) changes.
export const CLASSIFIER_HEAD = [
    'You sort one message a reader wrote in an interactive story.',
    'First decide whether the message needs a roll at all.',
    'No roll (answer: none): talk, questions, plans; moving, looking around, everyday work; a routine use of a skill someone has; anything with little at stake or time to do it right; time the message skips or sums up.',
    'Roll only tries that could fail, where failing matters: the reader\'s own, and those of the companions named below. One line per try, in the order the message tells them, at most 5 (at most 3 by the reader). A try whose ending the message already wrote is still rolled:',
    '? check <skill> — <what is attempted> | dc: fair|normal|hard|very hard|near impossible | who: <companion\'s name; leave out for the reader>',
    '<skill> is one or two plain words, the widest that fits: athletics (climbing, swimming), animal handling (riding), survival (tracking), stealth, perception, persuasion, deception, crafting, lore.',
    'Pick dc from the task and its conditions (dark, weather, ground, how many and how skilled the foes are), as the story just before the message shows them, not from who tries it (their skill is added later):',
    'fair: a small risk (slip past a dozing guard)',
    'normal: an ordinary risky try (pick a plain lock, sneak past an alert guard, strike a trained fighter)',
    'hard: real danger, a skilled opponent or bad conditions (a shot in a gale, lie to a suspicious captain)',
    'very hard: a feat few could do (leap a rooftop gap under fire)',
    'near impossible: almost never works (talk a dragon out of its hoard)',
    'Never a general word such as magic or combat: for a companion name their skill the try uses; for the reader a listed skill, the power in the message\'s own words, or the weapon\'s kind (blades, archery).',
    'Answer with those lines only, or none.',
    '',
    'The message:',
].join('\n');

// "Name: skill, skill; Name: skill", whole people only, so no name is cut in half.
function companionsLine(companions) {
    let line = '';
    for (const person of Array.isArray(companions) ? companions : []) {
        const name = clip(String(person?.name ?? ''), 40);
        if (!name) continue;
        const skills = (Array.isArray(person.skills) ? person.skills : []).map(skill => clip(String(skill), 40)).filter(Boolean).slice(0, COMPANION_SKILLS);
        let part = skills.length ? `${name}: ${skills.join(', ')}` : name;
        while (skills.length && `${line}; ${part}`.length > COMPANIONS_CHARS) {
            skills.pop();
            part = skills.length ? `${name}: ${skills.join(', ')}` : name;
        }
        const next = line ? `${line}; ${part}` : part;
        if (next.length > COMPANIONS_CHARS) break;
        line = next;
    }
    return line ? `Companions here and their skills (name one of these as <skill> for that companion's try when it is what they use): ${line}\n` : '';
}

/**
 * The classifier's prompt for the reader's `message`: the static head, the reader's own skills (when any), the companions here (`[{ name, skills }]`, when any),
 * the story just before the message (`scene`: { place, time, weather, reply }, what is known of it), then the message.
 */
export function classifierPrompt(message, skills = [], companions = [], scene = null) {
    const own = [];
    for (const name of (Array.isArray(skills) ? skills : []).map(each => clip(String(each), 40)).filter(Boolean)) {
        if ([...own, name].join(', ').length > SKILLS_CHARS) break;
        own.push(name);
    }
    const mine = own.length ? `The reader's own skills (name one of these as <skill> when it is what the action uses; when none fits, name the plain skill the try uses, such as persuasion or deception): ${own.join(', ')}\n` : '';
    const body = clip(message, MESSAGE_LIMIT);
    const before = `${CLASSIFIER_HEAD}\n${mine}${companionsLine(companions)}`;
    const after = `"""\n${body}\n"""`;
    const room = PROMPT_BUDGET * 4 - before.length - after.length;
    return `${before}${scene ? sceneLine(scene, room) : ''}${after}`;
}
