// The one mood a person's three axes make together (owner, 28 Dec): 27 combinations of low / middle / high feeling, energy and control, with the strength
// of the furthest axis, and the reason it is about. The story model and the dossier read these, never the numbers.
import { hasOwn } from './shared-checks.js';
import { neutralMood, normalizeMood } from './state.js';
import { UNRATED } from './word-apply.js';
import { storedMoodWord } from './words.js';

// STATES[feeling][energy], each { low, middle, high } control.
const row = (low, middle, high) => Object.freeze([low, middle, high]);
export const MOOD_STATES = Object.freeze([
    Object.freeze([row('hopeless', 'gloomy', 'cold'), row('hurt', 'unhappy', 'resentful'), row('frightened', 'agitated', 'angry')]),
    Object.freeze([row('worn out', 'tired', 'composed'), row('unsure', 'neutral', 'confident'), row('nervous', 'restless', 'determined')]),
    Object.freeze([row('comforted', 'content', 'relaxed'), row('touched', 'happy', 'proud'), row('giddy', 'excited', 'triumphant')]),
]);

/** The mood in words: "a little angry" (the furthest axis at 1), "angry" (2), "very angry" (3); "neutral" with all three at 0. */
export function moodState(mood) {
    const m = normalizeMood(mood) ?? neutralMood();
    const word = MOOD_STATES[Math.sign(m.v) + 1][Math.sign(m.a) + 1][Math.sign(m.d) + 1];
    const size = Math.max(Math.abs(m.v), Math.abs(m.a), Math.abs(m.d));
    return size === 1 ? `a little ${word}` : size === 3 ? `very ${word}` : word;
}

/** What the mood is about, in the story's words ('' when no reason was given). A cause written before the axes moved ("now curt — why") gives its reason only. */
export function moodReason(mood) {
    const cause = typeof mood?.cause === 'string' ? mood.cause.trim() : '';
    if (/^now /.test(cause)) { const why = cause.split(' — ').slice(1).join(' — '); return why === UNRATED ? '' : why; }
    const event = /^(?:trust dropped|betrayed|rested|felt safe)(?:: (.+))?$/.exec(cause);
    return event ? event[1] ?? event[0] : cause;
}

/** The dossier's mood word: a word the old list did not know, while the axes say nothing, is still the word the story gave. */
export function moodShown(mood) {
    const state = moodState(mood);
    return state === 'neutral' && hasOwn(mood ?? {}, 'cause') && String(mood.cause).endsWith(UNRATED) ? storedMoodWord(mood) || state : state;
}
