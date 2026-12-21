// The made-up secret call's request text: one person's profile, the last two replies, the other made-up secrets (so the new one is of another kind), and the three lines asked for.

export const NOTEBOOK_SYSTEM = 'You help run a story. You write one secret for one person in it: something true about them that they keep to themselves and that the player does not know yet. Answer only with the lines asked for.';

/** The start of the line that lists the other made-up secrets (Model calls hide the whole line: answer.js). */
export const OTHERS_LABEL = 'Other secrets already in this story (write something of a different kind):';
const OTHERS_MAX = 5;
const OTHER_CHARS = 80;

const one = (value, limit) => String(value ?? '').replace(/\s+/gu, ' ').trim().slice(0, limit);
const line = (label, value) => (value ? `${label}: ${value}\n` : '');
// One other secret, quoted, cut at a word to OTHER_CHARS characters with an ellipsis (code points).
function other(text) {
    const points = Array.from(one(text, 1000).replace(/"/gu, "'"));
    if (points.length <= OTHER_CHARS) return `"${points.join('')}"`;
    const head = points.slice(0, OTHER_CHARS - 1).join('');
    const space = head.lastIndexOf(' ');
    return `"${(space > OTHER_CHARS / 2 ? head.slice(0, space) : head).replace(/[\s,;:.\-–—]+$/u, '')}…"`;
}
// The line, or '' when there are none: the last OTHERS_MAX of `others` (texts, in the order made).
const othersLine = others => {
    const list = (Array.isArray(others) ? others : []).filter(text => typeof text === 'string' && text.trim()).slice(-OTHERS_MAX).map(other);
    return list.length ? `${OTHERS_LABEL} ${list.join('; ')}.\n` : '';
};

/**
 * The user text. `person`: { name, role, background, personality, goal, relationshipSummary }; `persona`: the reader's character's name; `story`: the last two
 * replies' story text (change blocks already removed); `others`: the made-up secrets already in the story, in the order made. A line with an empty field is left out.
 */
export function notebookPrompt({ person = {}, persona = '', story = '', others = [] } = {}) {
    const name = one(person.name, 80);
    const you = one(persona, 80) || 'the player';
    const self = one(persona, 80) || '{{user}}';   // (the hook fills {{user}})
    const who = [one(person.role, 200).replace(/\.+$/u, ''), one(person.background, 600)].filter(Boolean).join('. ');
    const lately = String(story ?? '').trim().slice(-2000);
    return `Person: ${name}
${line('Who they are', who)}${line('Personality', one(person.personality, 200))}${line('What they want now', one(person.goal, 160))}${line(`Between them and ${you}`, one(person.relationshipSummary, 300))}${lately ? `What happened lately:\n${lately}\n` : ''}
${othersLine(others)}Write one secret for ${name}.
- It fits everything above and contradicts none of it, and the story has not told it yet.
- It is personal and plain: something they did, lost, owe, hide or fear, that would matter to ${you} if it came out. No hidden royalty, magic or villainy unless the story points there.
- It is about ${name} alone: it does not echo ${self}'s own story, body or troubles.
- It can be told in one or two lines in their own voice.
Then two clues: small things anyone could notice about ${name} in a scene (a habit, an object, a reaction). Each is one present-tense sentence starting with their name, never names the secret's fact, person or place, and has two harmless explanations.

Answer with exactly these three lines:
SECRET: one or two sentences, at most 300 characters
CLUE: one sentence, at most 120 characters
CLUE: one sentence, at most 120 characters`;
}
