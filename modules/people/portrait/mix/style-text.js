/* The built-in portrait style "Dark Fantasy Mix": its approved text (owner, 13 Dec), the face said by the person's gender, the crop by their age, and its
   short negative list. Pure texts; the preset table and the prompt builder both read them here. */

export const DARK_MIX_THEME = 'dark_fantasy_mix';

const OPENING = [
    'Style: ',
    'dark-fantasy anime illustration that mixes two finishes. ',
    'The face and hair are pure anime: ',
].join('');

const FACE = Object.freeze({
    female: 'soft anime features with smooth, clean skin, a faint blush, a tiny, lightly drawn nose, a small closed mouth, and narrow, half-lidded almond eyes with softly glowing, detailed irises under dark lashes',
    male: 'handsome anime features with a strong jaw under the beard, lightly weathered but cleanly drawn skin, and narrow eyes with softly glowing, detailed irises',
    // No or another gender, and anyone with a child's word or an age under 18: nothing that says a man or a woman, and no beard.
    other: 'clean anime features with smooth, cleanly drawn skin, a small, lightly drawn nose, a closed mouth, and eyes with softly glowing, detailed irises under dark lashes',
});

const FINISH = [
    '; ',
    'hair in many fine, silky, loose strands, some falling across the face. ',
    'Everything else is painted with a richer, semi-realistic finish: ',
    'heavy, worn cloth with deep layered folds and a visible weave, scuffed and creased leather, aged brass with small dull glints, a detailed old background in soft focus. ',
    'The two are tied together by the same thin, dark linework and the same dim, soft light: ',
    'a dusky, atmospheric scene with a light haze in the air and a very fine grain, the shadows deep but not black. ',
    'Colours are brown-led and muted: ',
    'umber, dusty taupe, grey-brown and charcoal, with natural skin. ',
    'Moody and quiet, low contrast; ',
    'gentle light falls on the face, part of it in soft shadow under the hair; ',
    'lamps or candles give small warm glows and a thin rim on the hair. ',
    'Eye-level camera',
].join('');
const CROP = ', seen from the crown of the head to the hips,';
// (someone called a child or under 18 is told of without a word for the body: body-words.js)
const PLAIN_CROP = ', a half-length view from the crown of the head down,';
const ENDING = [
    ' the figure filling the width. ',
    'No bright or glossy finish, no flat cel-shaded clothing, no realistic face, no purple cast, no yellow or sepia cast, no text, no watermark.',
].join('');

/** The style's text for a person: `gender` as normalizeGender writes it, `standing` as portraitAgeStanding does ('adult' or 'minor'). */
export function darkMixStyle(gender = '', standing = 'adult') {
    const face = standing === 'adult' && (gender === 'female' || gender === 'male') ? FACE[gender] : FACE.other;
    return `${OPENING}${face}${FINISH}${standing === 'adult' ? CROP : PLAIN_CROP}${ENDING}`;
}

/** What the style leaves out, for the image models that read a negative prompt. */
export const DARK_MIX_NEGATIVE = 'bright glossy finish, flat cel-shaded clothing, realistic face, purple cast, yellow or sepia cast, text, watermark, bad anatomy, extra limbs, malformed hands, duplicate character';
