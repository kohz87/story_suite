// The tracking model's prompt for one finished reply: the fixed instructions first (for a provider's cache), then the people, then the reply.

import { clip } from '../common.js';
import { mapPrompt } from './map.js';
import { movesPrompt } from './moves.js';
import { thingsPrompt } from './things.js';

const TRACKER_HEAD = [
    'You keep the records of an interactive story. The reply below is already written and final: never continue it, retell it or judge it.',
    'Read it and write what it changed for the people in it, their unspoken thoughts and the next choices, as change lines, one per line:',
    'op kind Name[ — text][ | label: value]',
    'op: + new, - gone, ~ changed, ? a choice offered to the reader.',
].join('\n');
const TRACKER_FOOT = [
    'Write only what the reply shows. When someone hides what they feel, record what the reply lets the reader see, not a guess. Write died, with you: yes or with you: no only when the reply says so plainly.',
    'Write no line for place, time, who is present, items, money, wounds, skills, quests or dice: they are kept elsewhere (items only when the end of this message asks for them). Lines under "Already recorded" are done; do not write them again.',
    'Answer with the lines only, between <Changes> and </Changes>. If nothing changed, answer <Changes></Changes>.',
].join('\n');

// (while it keeps the items and mounts too)
const TRACKER_FOOT_ITEMS = TRACKER_FOOT.replace('items, money, wounds, skills, quests or dice: they are kept elsewhere (items only when the end of this message asks for them).', 'money, wounds, skills, quests or dice: they are kept elsewhere.').replace('for place, time,', 'for the scene moving, time,');
const TRACKER_HEAD_ITEMS = TRACKER_HEAD.replace(' and the next choices, as change lines', ', the next choices, and the items and mounts it changed, as change lines');

// (after the reply, only while choices are asked for: read far above it, a light model often left them out)
const TRACKER_CHOICES = 'Last, always write 2 to 4 ? choice lines: your own short suggestions for what {{user}} could do next. They need not be in the reply, and are due even when nothing else changed.';
const ANSWER = 'Answer with the lines only, between <Changes> and </Changes>.';

const REPLY_LIMIT = 24000;
const MESSAGE_LIMIT = 3000;
const isChoice = line => /^\s*\?\s*choice\b/i.test(String(line ?? ''));
const part = (title, text) => (String(text ?? '').trim() ? `\n\n${title}\n${String(text).trim()}` : '');

/**
 * `input`: { story, message (the reader's own, before the reply), rules (NPC State's), meters (how feelings are written), grammar (the tracked kinds' lines),
 * things (the Bag's rows, moves.js, when the things a reply moved are asked for; else null), all (everything the party has, things.js, while this model keeps the items and mounts; else null), map (the scene's place and those near it, map.js; else null), dossiers, context (the people it may name), expecting (names known to be with young), written (raw lines already recorded), persona (replaces {{user}}) }.
 */
export function trackerPrompt(input) {
    const name = String(input.persona ?? '').trim() || 'the player';
    const fixed = [input.all ? TRACKER_HEAD_ITEMS : TRACKER_HEAD, input.rules, input.meters, (input.grammar ?? []).map(line => `- ${line}`).join('\n'), input.all ? TRACKER_FOOT_ITEMS : TRACKER_FOOT]
        .map(text => String(text ?? '').trim()).filter(Boolean).join('\n\n');
    const live = [
        part('The people as recorded before this reply:', input.dossiers),
        part('Names:', input.context),
        part('Known to be with young already:', (input.expecting ?? []).join(', ')),
        part('Already recorded:', (input.written ?? []).join('\n')),
        part(`What ${name} did or said:`, clip(input.message, MESSAGE_LIMIT)),
        part('The reply:', `"""\n${clip(input.story, REPLY_LIMIT)}\n"""`),
        part('', input.all ? thingsPrompt(input.all) : input.things ? movesPrompt(input.things) : '').replace(/^\n+/, '\n\n'),
        part('', input.map ? mapPrompt(input.map) : '').replace(/^\n+/, '\n\n'),
        part('', choicesMissing(input.grammar, input.written) ? TRACKER_CHOICES : '').replace(/^\n+/, '\n\n'),
    ].join('');
    return `${fixed}${live}`.replace(/\{\{user\}\}/gi, () => name);
}

/** True while choices are asked for (their grammar line is there) and none of `lines` is one. */
export function choicesMissing(grammar, lines) {
    return (grammar ?? []).some(isChoice) && !(lines ?? []).some(isChoice);
}

/** The second, small ask for the choices alone, when the first answer left them out. `input`: { story, message, grammar, persona }. */
export function choicesPrompt(input) {
    const name = String(input.persona ?? '').trim() || 'the player';
    return [TRACKER_HEAD.split('\n')[0], `- ${(input.grammar ?? []).find(isChoice) ?? ''}`, ANSWER,
        part(`What ${name} did or said:`, clip(input.message, MESSAGE_LIMIT)).trim(),
        part('The reply:', `"""\n${clip(input.story, REPLY_LIMIT)}\n"""`).trim(), TRACKER_CHOICES,
    ].filter(Boolean).join('\n\n').replace(/\{\{user\}\}/gi, () => name);
}
