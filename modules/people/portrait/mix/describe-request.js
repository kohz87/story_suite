/* The quick model's request for a written picture description (the Dark Fantasy Mix style), and the reading of its answer. For someone who is not clearly
   an adult neither the request nor an accepted answer holds a word about the body's shape. */
import { cleanText } from '../../core/core-text.js';
import { hasBodyWords } from './body-words.js';

const COMMON = [
    'You write one picture description from a person\'s dossier, for a program that paints it.',
    'Write 90 to 170 words of plain prose in English: one paragraph, no headings, no lists, no quotation marks, and not the person\'s name.',
    'Say only what a picture can show. Leave out habits, history, voice, smells, abilities, and anything they usually do or used to do. Give no number for height or weight: say tall, short or tiny instead.',
    'Add nothing the dossier does not support, except the pose, the light and a fitting place.',
];
const ENDING = [
    'Say nothing about the art style, the colours of the picture, the camera or the quality: that is added after your text.',
    'Answer with the description only. Begin with "A vertical 9:16 portrait of".',
];
const ADULT = [
    'In this order: who they are (age, kind, what they do); their build; the pose; the light; the clothes; skin, eyes, hair and face; what is behind them.',
    'The build gets a sentence of its own, before the clothes, with the shape of the body as the dossier tells it and no more than it tells.',
    'The pose suits the person: the body is turned to the side and the face toward the viewer, both arms are held clear of the torso, and each hand does something simple with a thing they own. Closely framed, the body fills the picture and the hips are cropped by its bottom edge. The light falls so that it shapes the form.',
    'They are dressed as the dossier says.',
];
const PLAIN = [
    'In this order: who they are (age, kind, what they do); the pose; the light; the clothes; skin, eyes, hair and face; what is behind them.',
    'Describe the face, the hair, the clothes and the place only. Say nothing about the shape or size of the body, and do not name parts of it between the shoulders and the knees, not even to say where a strap or a belt sits.',
    'The pose is plain and natural: standing or sitting, the face toward the viewer, the hands at rest or holding a thing they own. A half-length view in soft, even light.',
    'They are fully dressed in simple, loose clothes as the dossier says.',
];

/** `person`: the resolved dossier (already without body words when `standing` is not 'adult') → { system, prompt }. */
export function describeRequest(person = {}, { standing = 'unknown', gender = '', mood = '', place = '' } = {}) {
    const adult = standing === 'adult';
    const age = [cleanText(person.apparentAge, 80) && `looks ${cleanText(person.apparentAge, 80).replace(/^looks?\s+/i, '')}`, cleanText(person.age, 80) && `is ${cleanText(person.age, 80)}`].filter(Boolean).join(', ');
    const rows = [
        ['Age', age || 'not known; do not guess one'],
        ['Gender', gender || cleanText(person.gender ?? person.sex, 40)],
        ['Kind', cleanText(person.species ?? person.race, 160)],
        ['What they do', cleanText(person.role, 240)],
        ['Look and clothes', cleanText(person.appearance, 3600)],
        ['Mood now', adult ? cleanText(mood, 240) : ''],
        ['Where they are now', cleanText(place, 300)],
        ['Temper (for the face and the pose only, never to be told)', adult ? cleanText(person.personality, 400) : ''],
    ];
    return {
        system: [...COMMON, ...(adult ? ADULT : PLAIN), ...ENDING].join('\n'),
        prompt: `The dossier:\n${rows.filter(([, value]) => value).map(([label, value]) => `${label}: ${value}`).join('\n')}\n\nWrite the description.`,
    };
}

const MIN_WORDS = 40;
const MAX_WORDS = 240;
const HEIGHT = /,?\s*\b(?:(?:and|is|stands|standing|at)\s+)?(?:(?:about|around|roughly|barely|nearly|some|only|just|almost)\s+)?\d+(?:[.,]\d+)?\s*-?(?:cm|centimet(?:er|re)s?|m|met(?:er|re)s?|ft|feet|foot|inch(?:es)?)\b(?:[- ](?:tall|high))?(?:\s*\d+\s*(?:in|inch(?:es)?)\b)?/gi;
const FEET = /,?\s*\b(?:(?:and|is|stands|standing|at)\s+)?(?:(?:about|around|roughly|barely|nearly|only|just|almost)\s+)?\d\s*['’′]\s*\d{1,2}\s*(?:["”″]|'')?(?:\s*tall)?/g;
const countWords = text => text.split(/\s+/).filter(Boolean).length;

/** The model's answer → { ok: true, text } (one clean paragraph) or { ok: false, why: 'empty' | 'body' }. */
export function readDescription(answer, { standing = 'unknown' } = {}) {
    let text = String(answer ?? '').replace(/<think(?:ing)?>[\s\S]*?<\/think(?:ing)?>/gi, ' ').replace(/```[a-z]*/gi, ' ').replace(/[*_#]{1,3}/g, '');
    const begins = text.search(/\bA vertical 9:16 portrait of\b/i);
    text = (begins > 0 ? text.slice(begins) : text.replace(/^\s*(?:here(?: is|'s)[^\n:]*|(?:the )?(?:picture )?description|prompt)\s*:\s*/i, ''));
    // (a style sentence of its own: the style follows anyway)
    text = text.replace(/\s(?:Art )?Style:[\s\S]*$/i, '').replace(/\s+/g, ' ').trim().replace(/^["“]+|["”]+$/g, '').replace(HEIGHT, '').replace(FEET, '').replace(/\s+([,.;])/g, '$1').trim();
    // An answer cut off mid-sentence, or one that runs on, ends at its last whole sentence.
    const sentences = text.match(/[^.!?]+[.!?]+["”)]?(?=\s|$)/g) ?? [];
    let kept = '';
    for (const sentence of sentences) {
        if (kept && countWords(kept) + countWords(sentence) > MAX_WORDS) break;
        kept += sentence;
    }
    text = kept.trim();
    if (countWords(text) < MIN_WORDS) return { ok: false, why: 'empty' };
    if (standing !== 'adult' && hasBodyWords(text)) return { ok: false, why: 'body' };
    return { ok: true, text };
}
