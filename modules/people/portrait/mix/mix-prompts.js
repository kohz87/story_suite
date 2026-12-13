/* The Dark Fantasy Mix prompts of one person: the rule-built prompt (always plain prose, with a general pose and crop), and what the quick model needs to
   write the picture description that takes its place. Gets the person with the look they show now; `build` is the plain prompt builder it stands on. */
import { cleanText } from '../../core/core-text.js';
import { normalizeGender } from '../../core/core-identity.js';
import { DEFAULT_PORTRAIT_COMPOSITION } from '../core-portrait-parts/style-defaults.js';
import { PORTRAIT_COMPOSITION_PROMPT_LIMIT, PORTRAIT_NPC_PROMPT_LIMIT } from '../core-portrait-parts/limits-formats.js';
import { portraitAgeStanding } from './age-standing.js';
import { dropBodyWords, hasBodyWords } from './body-words.js';
import { describeRequest } from './describe-request.js';
import { darkMixStyle } from './style-text.js';

const POSE = 'A vertical 9:16 portrait, closely framed from the crown of the head to the hips, the body turned to the side, the face toward the viewer, both arms held clear of the torso, soft light shaping the form';
const PLAIN_POSE = 'A vertical 9:16 portrait in a half-length view, a plain, natural pose, the face toward the viewer, soft light';

const TEXTS = ['appearance', 'role', 'mood', 'location', 'species', 'race', 'age', 'apparentAge', 'personality', 'portraitPromptPositive'];
// The person told without a word for the body's shape; a child is told as a boy or a girl.
function plainPerson(npc, gender, standing) {
    const out = { ...npc };
    for (const field of TEXTS) if (typeof out[field] === 'string') out[field] = dropBodyWords(out[field]);
    if (hasBodyWords(out.name)) out.name = '';
    if (standing === 'minor' && gender) out.gender = gender === 'male' ? 'boy' : 'girl';
    return out;
}

/** → { positive, negative, format, replaceAutomatic, description }: `description` is null when the person's own prompt replaces the automatic one, else { system, prompt, standing, ending }. */
export function buildDarkMixPrompts(rawNpc, options, build) {
    const plainOptions = { ...options, theme: '' };
    const extra = cleanText(rawNpc.portraitPromptPositive ?? rawNpc.portrait_prompt_positive, PORTRAIT_NPC_PROMPT_LIMIT);
    if (Boolean(rawNpc.portraitPromptReplace ?? rawNpc.portrait_prompt_replace) && extra) return { ...build(rawNpc, plainOptions), description: null };
    const gender = normalizeGender(rawNpc.gender ?? rawNpc.sex);
    const standing = portraitAgeStanding(rawNpc);
    const adult = standing === 'adult';
    const named = { ...rawNpc, portraitPromptPositive: extra };
    const npc = adult ? named : plainPerson(named, gender, standing);
    const stylePositive = darkMixStyle(gender, standing);
    // The reader's own composition is kept after the style's pose; the default one ("upper body, centered") would fight it.
    const own = cleanText(options.composition ?? '', PORTRAIT_COMPOSITION_PROMPT_LIMIT);
    const said = own && own !== DEFAULT_PORTRAIT_COMPOSITION ? (adult ? own : dropBodyWords(own)) : '';
    const composition = [adult ? POSE : PLAIN_POSE, said].filter(Boolean).join('. ');
    const prompts = build(npc, { ...plainOptions, format: 'natural', composition, stylePositive });
    const request = describeRequest(npc, { standing, gender: npc.gender === 'boy' || npc.gender === 'girl' ? npc.gender : gender, mood: options.useMood !== false ? npc.mood : '', place: options.useLocation === true ? npc.location : '' });
    const last = [said, npc.portraitPromptPositive].map(text => String(text ?? '').trim()).filter(Boolean).map(text => (/[.!?]$/.test(text) ? text : `${text}.`));
    return { ...prompts, description: { ...request, standing, ending: [...last, stylePositive].join(' ') } };
}
