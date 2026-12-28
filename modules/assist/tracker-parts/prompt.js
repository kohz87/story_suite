// The tracking model's prompt for one finished reply: the fixed instructions first (for a provider's cache), then the people, then the reply.

import { clip } from '../common.js';

export const TRACKER_HEAD = [
    'You keep the records of an interactive story. The reply below is already written and final: never continue it, retell it or judge it.',
    'Read it and write what it changed for the people in it, their unspoken thoughts and the next choices, as change lines, one per line:',
    'op kind Name[ — text][ | label: value]',
    'op: + new, - gone, ~ changed, ? a choice offered to the reader.',
].join('\n');
export const TRACKER_FOOT = [
    'Write only what the reply shows. When someone hides what they feel, record what the reply lets the reader see, not a guess. Write died, with you: yes or with you: no only when the reply says so plainly.',
    'Write no line for place, time, who is present, items, money, wounds, skills, quests or dice: they are kept elsewhere. Lines under "Already recorded" are done; do not write them again.',
    'Answer with the lines only, between <Changes> and </Changes>. If nothing changed, answer <Changes></Changes>.',
].join('\n');

const REPLY_LIMIT = 24000;
const MESSAGE_LIMIT = 3000;
const part = (title, text) => (String(text ?? '').trim() ? `\n\n${title}\n${String(text).trim()}` : '');

/**
 * `input`: { story, message (the reader's own, before the reply), rules (NPC State's), meters (how feelings are written), grammar (the tracked kinds' lines),
 * dossiers, context (the people it may name), written (raw lines already recorded), persona (replaces {{user}}) }.
 */
export function trackerPrompt(input) {
    const name = String(input.persona ?? '').trim() || 'the player';
    const fixed = [TRACKER_HEAD, input.rules, input.meters, (input.grammar ?? []).map(line => `- ${line}`).join('\n'), TRACKER_FOOT]
        .map(text => String(text ?? '').trim()).filter(Boolean).join('\n\n');
    const live = [
        part('The people as recorded before this reply:', input.dossiers),
        part('Names:', input.context),
        part('Already recorded:', (input.written ?? []).join('\n')),
        part(`What ${name} did or said:`, clip(input.message, MESSAGE_LIMIT)),
        part('The reply:', `"""\n${clip(input.story, REPLY_LIMIT)}\n"""`),
    ].join('');
    return `${fixed}${live}`.replace(/\{\{user\}\}/gi, () => name);
}
