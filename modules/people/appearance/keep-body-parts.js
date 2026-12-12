/* Reads a look into pieces for keep-body.js: what they are ('kind': "Young woman of about eighteen"), a part of the body ('body', with the parts it
   names), clothes or gear ('clothes'), and a passing state or pose ('passing': blood, ash, a folded wing). Pure word lists; nothing is reworded. */
import { HAIR_DESCRIPTOR } from './appearance-physical.js';

const GARMENT = /\b(?:cloth(?:es|ing)|outfit|attire|uniform|rags|garb|dress(?:es)?|gowns?|robes?|cloaks?|capes?|coats?|jackets?|jerkins?|doublets?|shirts?|blouses?|tunics?|kirtles?|smocks?|shifts?|chemises?|bodices?|corsets?|vests?|waistcoats?|skirts?|petticoats?|trousers|pants|breeches|leggings|hose|stockings?|socks?|wraps?|loincloths?|boots?|shoes?|clogs|pattens|sandals?|slippers?|gloves?|mittens?|gauntlets?|hats?|caps?|hoods?|hooded|helmets?|helms?|masks?|veils?|crowns?|circlets?|armou?r|mail|chainmail|breastplates?|pauldrons?|greaves|cuirass|surcoats?|tabards?|livery|aprons?|scar(?:f|ves)|shawls?|mantles?|kimonos?|sari|togas?|furs|pelts?|belts?|sash(?:es)?|harness(?:es)?|collars?|jewel(?:s|ry|lery)?|necklaces?|pendants?|bracelets?|earrings?|ribbons?|blankets?|bedrolls?|sword|blade|staff|spear|bow|quiver|daggers?|knife|shield|bag|satchel|pack|linen|silk|silken|wool|woollen|woolen|cotton|velvet|satin|buckskins?|canvas|oilskin|leathers?|lace)\b/i;
const PASSING = /\b(?:blood(?![- ]red)|blood(?:ied|y|stained)|bleeding|bandag(?:e|es|ed)|splint(?:ed)?|sling|ash(?![- ]?(?:blonde?|brown|grey|gray|coloured|colored))|soot|dust(?:ed|y)?|mud(?:dy|died)?|dirt(?:y|ied)?|grim(?:e|y)|sweat(?:y|ing)?|tears|tear-streaked|(?:smoke|steam)\s+(?:at|from|curling|rising|around)|flush(?:ed|ing)?|blush(?:es|ing)?|dark circles|shadows under|shak(?:es|ing|y)|trembl(?:es|ing)|shiver(?:s|ing)|bruis(?:e|es|ed)|wet|damp|soaked|drenched|dripping|smeared|smudged|splattered|spattered|stained|goosebumps|disheveled|dishevelled|exhausted|weary|tired|smil(?:e|es|ing)|grinning|frowning|hold(?:s|ing)|carr(?:y|ies|ying)|naked|nude|undressed|unclothed)\b/i;
const LASTING = /\b(?:lost|missing|severed|amputated|maimed|crippled|broken|snapped|chipped|notched|gone|blind(?:ed)?|regrown)\b/i;
// (a part of the body, then what it is doing now: "wings folded", "tail over its nose"; "folded leathery wings" is how they are made)
const POSE = /\b(?:hair|eyes?|wings?|tail|scales?|ears?|horns?|claws?|talons?|fangs?|hands?|arms?|legs?|paws?|feet|fur|feathers|plumes|crest|head|neck|jaws?|lips?|shoulders?)\s+(?:(?:still|now|half|tightly|loosely|tied|pulled)\s+)?(?:torn|folded|spread|flared|furled|tucked|curled|coiled|raised|lowered|clenched|crossed|bared|parted|pinned|flattened|dulled|closed|open|wide|narrowed|downcast|glowing|loose|unbound|tied|braided|bound|back|up|down|over|around|across|against|hidden|buried|pressed|resting|hanging)\b/i;
export const PERSON = /\b(?:woman|girl|man|boy|lad|lass|maiden|youth|child|person|lady|gentleman)\b/i;
const KIND = /\b(?:dragon(?:et)?|drakeling|drake|wyrm|serpent|beast|hatchling|fledgling|juvenile|wolf|fox|cat|hound|dog|horse|bear|bird|hawk|eagle|owl|creature|elf|dwarf|orc|goblin|halfling|fairy|spirit)\b|-(?:sized|foot|feet|high)\b/i;
const CUT_HAIR = /\b(?:cropped|shaved|shaven|bald|buzzed|shorn|cut|trimmed|dyed|bleached|singed)\b/i;
const EYE_LOOK = /\b(?:amber|hazel|sapphire|emerald|ruby|diamond|violet|slit|slitted|gold-slit|round|almond|mismatched|milky|clouded|blind|glassy|bright|dark|pale|light)\b/i;

// The body's parts, each with the words that name it; the first rows win (hair "to her waist" is hair, a scar "on her chin" a scar).
const ALONE = [['hair', /\b(?:hair|haired|braids?|ponytails?|pigtails|bangs|mane|bald|head shaved)\b/i], ['mark', /\b(?:scars?|tattoos?|birthmarks?|moles?|brand)\b/i], ['eyes', /\b(?:eyes?|eyed|irises|iris|pupils)\b/i],
    ['skin', /\b(?:skin|skinned|complexion|freckles?|freckled)\b/i], ['tail', /\btails?\b/i], ['wings', /\b(?:wings?|wingspan|wing-quills)\b/i]];
const PARTS = [['chest', /\b(?:breasts?|bust|bosom|chest|busty|buxom)\b/i], ['waist', /\bwaist\b/i], ['hips', /\bhips?\b/i], ['thighs', /\bthighs?\b/i], ['shoulders', /\bshoulder(?:s|ed)?\b/i],
    ['legs', /\b(?:legs?|legged|knees?)\b/i], ['arms', /\b(?:arms?|elbows?|forearms?)\b/i], ['hands', /\b(?:hands?|fingers?|knuckles)\b/i], ['feet', /\b(?:feet|foot(?![- ](?:tall|long|wide|high|wing))|toes)\b/i], ['neck', /\b(?:neck|necked|throat)\b/i],
    ['cheeks', /\b(?:cheeks?|cheekbones?|cheeked)\b/i], ['jaw', /\b(?:jaws?|jawline|jawed|chin)\b/i], ['nose', /\b(?:nose|snout|muzzle|beak)\b/i], ['lips', /\b(?:lips?|mouth)\b/i], ['brow', /\b(?:brows?|eyebrows?|forehead)\b/i],
    ['face', /\b(?:face|faced|facial|features)\b/i], ['beard', /\b(?:beard|bearded|moustache|mustache|stubble)\b/i], ['teeth', /\b(?:teeth|fangs?|tusks?)\b/i], ['claws', /\b(?:claws?|talons?|nails)\b/i], ['paws', /\bpaws?\b/i], ['ears', /\bears?\b/i],
    ['horns', /\b(?:horns?|antlers?|crest(?:-plumes)?)\b/i], ['fur', /\b(?:fur|feathers|plumage)\b/i], ['scales', /\bscales\b/i]];
const SHAPE = [['build', /\b(?:build|frame|figure|physique|muscular|muscled|slender|slim|lean|lithe|stocky|stout|petite|curvy|lanky|burly|brawny|willowy|wiry|gaunt|rangy|plump)\b/i], ['height', /\b(?:tall|short|height|towering|diminutive|statuesque)\b/i]];
const LEAD = /^(?:(?:and|with|has|still|now)\s+)+/i;
// (where the clothes start inside a piece: "copper hair tucked under the hood", "Young woman in a red gown")
const WORN = /\s+(?=(?:dressed|clad|garbed|wrapped|bundled|wearing|in|under|beneath|inside|into|over)\s)/i;

/** The parts of the body a piece names ('build' and 'height' only when it names no other). */
export function partsOf(piece) {
    const alone = ALONE.find(([, words]) => words.test(piece));
    if (alone) return [alone[0]];
    const parts = PARTS.filter(([, words]) => words.test(piece)).map(([key]) => key);
    return parts.length ? parts : SHAPE.filter(([, words]) => words.test(piece)).map(([key]) => key);
}

const typeOf = (text, first) => {
    if (GARMENT.test(text)) return 'clothes';
    if (LASTING.test(text) && partsOf(text).length) return 'body';
    if (PASSING.test(text)) return 'passing';
    if (PERSON.test(text) || (first && KIND.test(text) && !ALONE.some(([, words]) => words.test(text)))) return 'kind';
    if (!partsOf(text).length) return '';
    return POSE.test(text) ? 'passing' : 'body';
};

// One comma piece, cut where its clothes start and where a person's "with …" or an "and" starts another part.
function cutPiece(raw, first) {
    const out = [];
    for (const bit of raw.split(WORN)) {
        const last = out.at(-1);
        if (last && (!GARMENT.test(bit) || GARMENT.test(last))) out[out.length - 1] = `${last} ${bit}`; else out.push(bit);
    }
    return out.flatMap(bit => {
        if (GARMENT.test(bit) || PASSING.test(bit)) return [bit];
        const [head, ...rest] = bit.split(/\s+with\s+/i);
        const split = rest.length && partsOf(rest.join(' with ')).length && (PERSON.test(head) || first || partsOf(head).length) ? [head, rest.join(' with ')] : [bit];
        return split.flatMap(part => { const halves = part.split(/\s+and\s+/i); return halves.length > 1 && halves.every(half => /\s/.test(half.trim()) && partsOf(half).length) ? halves : [part]; });
    });
}

/** The pieces of a look in order: [{ text, type: 'kind' | 'body' | 'clothes' | 'passing', parts }]. An unknown piece goes with the one before it (a leading one is what they are when `lead`, else passing). */
export function lookPieces(look, { lead = false } = {}) {
    const raws = String(look ?? '').split(/\s*[;,]\s*|(?<=[.!?])\s+/).map(piece => piece.replace(LEAD, '').replace(/[.!?]+$/, '').trim()).filter(Boolean);
    const out = [];
    raws.forEach((raw, index) => cutPiece(raw, index === 0).forEach((text, at) => {
        const first = index === 0 && at === 0;
        const article = /^(?:an?|the)\s/i.test(text);
        const type = typeOf(text, first) || (first ? (lead || article ? 'kind' : 'passing') : out.at(-1).type === 'kind' ? 'body' : out.at(-1).type);
        out.push({ text, type, parts: type === 'body' ? partsOf(text) : [] });
    }));
    return out;
}

const wordsOf = text => new Set(String(text).toLowerCase().split(/[^a-z]+/).filter(word => word.length > 2 && !['length', 'her', 'his', 'the', 'their', 'and', 'with', 'down'].includes(word)));
const within = (small, big) => [...wordsOf(small)].every(word => wordsOf(big).has(word));

/** How a new body piece meets the held ones: 'same' (says nothing new), 'style' (hair tied back, eyes closed: passing), 'adds' (a scar, a lost arm) or 'replaces'. */
export function meets(piece, held) {
    const same = held.filter(old => old.parts.some(part => piece.parts.includes(part)));
    if (same.some(old => within(piece.text, old.text))) return 'same';
    if (piece.parts[0] === 'mark' || LASTING.test(piece.text)) return 'adds';
    if (piece.parts[0] === 'hair' && same.length && !CUT_HAIR.test(piece.text)) {
        const said = piece.text.match(new RegExp(HAIR_DESCRIPTOR.source, 'gi')) ?? [];
        if (said.every(word => same.some(old => within(word, old.text)))) return 'style';
    }
    if (piece.parts[0] === 'eyes' && same.length) {
        const said = [...(piece.text.match(new RegExp(HAIR_DESCRIPTOR.source, 'gi')) ?? []), ...(piece.text.match(new RegExp(EYE_LOOK.source, 'gi')) ?? [])];
        if (said.every(word => same.some(old => within(word, old.text)))) return 'style';
    }
    return 'replaces';
}
