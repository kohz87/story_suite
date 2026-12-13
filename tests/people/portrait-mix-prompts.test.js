// The Dark Fantasy Mix style: the approved text by the person's gender, the rule-built prompt with a general pose and crop, and what is left out for someone who is not clearly an adult.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { buildNpcPortraitPrompts, normalizeNpcRecord } from '../../modules/people/core/core.js';
import { PORTRAIT_THEME_PRESETS } from '../../modules/people/settings/runtime-settings-parts/portrait-preset-constants.js';
import { DEFAULTS } from '../../modules/people/settings/runtime-settings-parts/defaults.js';
import { hasBodyWords } from '../../modules/people/portrait/mix/body-words.js';
import { CAST, castMember } from './helpers/type0-cast.js';

const MIX = PORTRAIT_THEME_PRESETS.dark_fantasy_mix;
const mix = (npc, more = {}) => buildNpcPortraitPrompts(npc, { theme: 'dark_fantasy_mix', stylePositive: MIX.positive, styleNegative: MIX.negative, format: 'hybrid', ...more });
const styleOf = text => text.slice(text.lastIndexOf('Style: dark-fantasy anime'));
const before = text => text.slice(0, text.lastIndexOf('Style: dark-fantasy anime'));
const person = more => ({ name: 'Mira', species: 'human', gender: 'female', age: '30', appearance: 'Human woman, about 160 cm: slender and curvy, a heavy bust. Red hair. Wears a green coat with a lamp at her hip.', ...more });

test('the style sits next to Fantasy Anime, and the default style is still Fantasy Anime', () => {
    assert.deepEqual(Object.keys(PORTRAIT_THEME_PRESETS), ['fantasy_anime', 'dark_fantasy_mix', 'anime_key_visual', 'painterly_fantasy', 'dark_medieval', 'semi_realistic', 'custom']);
    assert.equal(MIX.label, 'Dark Fantasy Mix');
    assert.equal(DEFAULTS.portraitThemePreset, 'fantasy_anime');
});

// The two approved paragraphs (design/portrait-mix/APPROVED.md, "Style, women" and "Style, men"), by their hash.
test('the women\'s and the men\'s style text is the approved one, word for word', () => {
    const hash = text => createHash('sha256').update(text).digest('hex');
    assert.equal(hash(styleOf(mix(person()).positive)), 'f0b62e25c647bc2ea2b6b619718977d6c3c23d73e2a23eaaa50e0713c3d515a4');
    assert.equal(hash(styleOf(mix(person({ gender: 'male', appearance: 'Tall, with brown hair' })).positive)), 'f086ae0b9f5be658bc0a8798a04748fa9143fbbfd73449175e2b629930f16176');
});

test('no gender, another gender and a child get the neutral face, never a beard', () => {
    for (const npc of [person({ gender: '' }), person({ gender: 'nonbinary' }), person({ gender: 'male', age: '12' })]) {
        const text = styleOf(mix({ ...npc, appearance: 'Red hair' }).positive);
        assert.match(text, /^Style: dark-fantasy anime illustration that mixes two finishes\. The face and hair are pure anime: clean anime features/);
        assert.doesNotMatch(text, /beard|blush|half-lidded/);
        assert.ok(text.endsWith('no purple cast, no yellow or sepia cast, no text, no watermark.'));
    }
    assert.equal(styleOf(mix(person({ gender: '' })).positive), MIX.positive, 'the settings show the neutral text');
});

test('the prompt is whole by itself, with the short matching list beside it', () => {
    const made = mix(castMember('Clover Inkwell'));
    assert.ok(made.positive.endsWith('No bright or glossy finish, no flat cel-shaded clothing, no realistic face, no purple cast, no yellow or sepia cast, no text, no watermark.'));
    for (const part of ['bright glossy finish', 'flat cel-shaded clothing', 'realistic face', 'purple cast', 'yellow or sepia cast', 'text', 'watermark', 'bad anatomy', 'extra limbs', 'malformed hands', 'duplicate character']) assert.ok(made.negative.split(', ').includes(part), part);
});

test('the rule-built prompt of an adult has the pose and the crop, in plain prose whatever the prompt format', () => {
    for (const format of ['hybrid', 'tags', 'natural']) {
        const text = before(mix(castMember('Clover Inkwell'), { format }).positive);
        assert.match(text, /^A portrait of a 25-year-old halfling woman, about 110 cm/);
        assert.match(text, /A vertical 9:16 portrait, closely framed from the crown of the head to the hips, the body turned to the side, the face toward the viewer, both arms held clear of the torso/);
        assert.doesNotMatch(text, /upper body, centered composition/);
    }
    assert.match(before(mix(person(), { composition: 'Sitting on a wall' }).positive), /shaping the form\. Sitting on a wall\./, 'the reader\'s own composition is kept');
});

test('someone not clearly an adult has no word for the body\'s shape in the whole prompt or in what the quick model is sent', () => {
    for (const ages of [{ age: '14' }, { age: '611', apparentAge: '12' }, { age: 'ageless' }, { age: '' }, { age: '30', apparentAge: 'looks 9' }, { age: '~19' }]) {
        const made = mix(person({ ...ages, role: 'a curvy dancer, quick on her feet', mood: 'proud of her bust', location: 'the hall, at chest height', portraitPromptPositive: 'narrow waist, a red scarf' }), { useLocation: true, composition: 'hips to crown, by a window' });
        const told = made.positive;
        assert.equal(hasBodyWords(before(told)), false, told);
        assert.doesNotMatch(told, /\b(?:hips?|bust|waist|chest|torso|curvy|slender)\b/i);
        assert.match(told, /A vertical 9:16 portrait in a half-length view, a plain, natural pose/);
        for (const kept of [/red hair/i, /green coat/, /red scarf/, /by a window/]) assert.match(told, kept);
        assert.doesNotMatch(made.description.prompt, /\b(?:hips?|bust|waist|chest|torso|curvy|slender)\b/i);
        assert.notEqual(made.description.standing, 'adult');
    }
    assert.match(mix(person()).positive, /slender and curvy, a heavy bust/, 'an adult is told as the dossier has them');
});

test('a form\'s own look and the pack cast are judged the same way', () => {
    for (const npc of CAST) {
        const made = mix(npc);
        const adult = !['Wisp-on-Glass', 'Elwyn'].includes(npc.name); // ("ageless"; looks "~19")
        assert.equal(made.description.standing === 'adult', adult, npc.name);
        if (!adult) assert.equal(hasBodyWords(before(made.positive)), false, npc.name);
    }
    const form = normalizeNpcRecord({ name: 'Ren', age: '14', gender: 'male', currentForm: 'Wolf', appearanceForms: [{ name: 'Wolf', body: 'own', appearance: 'A broad-chested grey wolf, yellow eyes' }] });
    assert.doesNotMatch(mix(form).positive, /chest/);
});

test('the person\'s own prompt that replaces the automatic one wins, with nothing for the quick model', () => {
    const made = mix(person({ portraitPromptPositive: 'my own words', portraitPromptReplace: true }));
    assert.equal(made.positive, 'my own words');
    assert.equal(made.description, null);
    assert.ok(mix(person({ portraitPromptPositive: 'my own words' })).description.ending.startsWith('my own words. Style: '));
    for (const theme of ['fantasy_anime', 'custom', undefined]) assert.equal(buildNpcPortraitPrompts(person(), { theme }).description, undefined);
});
