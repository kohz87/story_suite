/* The words that tell a body's shape (bust, hips, waist, curvy, slender and the like): finding them in a text, and taking them out with the phrase they
   stand in. Used for everyone called a child or under 18, on what is sent to the quick model, on its answer, and on the rule-built prompt. */

const PLACE = 'hips?|waists?|waistlines?|chests?|breasts?|busts?|bosoms?|thighs?|torsos?|bell(?:y|ies)|stomachs?|tumm(?:y|ies)|midriffs?|buttocks?|pelvis|bod(?:y|ies)';
const SHAPE = new RegExp(String.raw`\b(?:${PLACE}|bust(?:y|ed|line)|breasted|chested|hipped|waisted|cleavage|d[ée]collet(?:age|é)|necklines?|butt|backside|rump|derri[eè]re|navel|abdomen|abs|groin|crotch|loins|nipples?|curv(?:y|es|aceous|ier)|voluptuous|buxom|hourglass|shapel(?:y|ier|iness)|well-endowed|endowed|physiques?|builds?|built|figured|bodied|silhouettes?|nud(?:e|ity)|naked|undressed|unclothed|topless|sexy|sexual(?:ly)?|sensual(?:ly)?|seductive(?:ly)?|sultry|flirt\w*|coquettish|seduc\w*|arous\w*|lust\w*|wanton|nubile|allur(?:e|ing)|erotic|provocative(?:ly)?|suggestive(?:ly)?|lingerie|negligee|underwear|undergarments?|bra|bikini|swimsuit|corset(?:ed|s)?|bustiers?|bodices?|garters?|thong|panties|skimpy|sheer|see-through|thicc|plunging|low-cut|skin-?tight|(?:form|close|tight)-fitting|figure-hugging|cling(?:s|ing)|revealing|scant(?:y|ily)|muscular|muscled|brawny|burly|stocky|petite|plump|chubby|willowy|lithe|lanky|svelte|scrawny|skinny|long-legged|leggy|boob(?:s|ies)?|tit(?:s|ties)|ass(?:es)?|arse|booty|bum|nips|mammar(?:y|ies)|bosomy|chesty|cleavages|decollete|womanly|womanhood|well[- ]developed|developed early|(?:well-)?proportion(?:s|ed)|pear-shaped|hour-glass|curvature|statuesque|zaftig|rubenesque|top-heavy|ample assets|athletic|toned|perky|supple(?! leather)|coltish|budding|heaving|hip-?bones?|ribs|ribcage|\w+-framed|flat as a board|cup size|double[- ]d|[a-h]{1,3}[- ]cups?|\d\d-\d\d-\d\d|crop top|mini-?skirt|short skirts?|skirt is short|cut low|night(?:gown|dress|ie)|loincloth|see through|transparent|translucent (?:silk|cloth|dress|gown|fabric)|panty|half-dressed|barely dressed|undress|off-(?:the-)?shoulder|hug(?:s|ging) (?:her|him|his|their|them|the))\b`, 'i');
const SUGGESTED = /\b(?:(?:firm|round|rounded|pert|plump) (?:rear|behind|bottom)|(?:her|his|their) (?:bottom|rear)|(?:cinched|waspish|narrow|slim|slender|tiny) middle|swell(?:s|ing)? (?:of|under|beneath)|stacked(?=\s*(?:[,.;]|$))|long legs|bared? skin|tight(?:ly)?[- ](?:laced|dress|gown|skirt|shirt|top|bodice|trousers|clothes)|wet (?:clothes|dress|gown|shirt|cloth))\b|^\s*fit\s*$/i;
const SHAPED_PART = /\b(?:broad|narrow|wide|slim|slender|slight|bare)(?:[- ]|, )?(?:shoulder(?:s|ed)?|back|legs?|limbs)\b|\bslit high\b|\b(?:\w+-boned)\b/i;
const OWN_FORM = /\b(?:her|his|their|its)(?: own)? (?:body|figure|frame|form|curves|shape)\b|\b(?:full|trim|fine|good|lush|curvy|soft|pretty|beautiful|lovely|attractive|graceful|delicate|young|strong|toned|fit|womanly|girlish|feminine|mature|athletic|ample|slender|slim|thin|slight|narrow|small|large|heavy|lean|tall|short|tiny)(?: an?)?[- ](?:figure|frame|body|form)\b/i;
const ADJECTIVES = 'thin|lean|slight|slim|slender|wiry|gaunt|stout|lush|heavyset|bony|rangy|frail|sturdy';
const SHAPED_PERSON = new RegExp(String.raw`\b(?:${ADJECTIVES}|curved|rounded|full)(?:,? (?:and |but )?[\w-]+){0,2} (?:woman|man|girl|boy|person|youth|lad|lass|lady|child|teen(?:ager)?|maiden|maid|elf|dwarf|human|halfling|fairy|neck|limbs?|arms?|legs?)\b`, 'i');
const ONLY_SHAPE = new RegExp(`^(?:(?:${ADJECTIVES}|rounded|and|but|very|quite|rather|so|almost|too|a|pale|fair|dark|graceful|little|small|tall|short|tiny|large|big|soft|strong|still)\\s*)+$`, 'i');
const HAS_ADJECTIVE = new RegExp(`\\b(?:${ADJECTIVES}|rounded)\\b`, 'i');

const tidyPiece = piece => piece.replace(/^[\s"'“”(]+|[\s"'“”).!?]+$/g, '').replace(/^(?:she|he|they|it) (?:is|are|looks?|seems?)\s+/i, '');
const shapely = piece => SHAPE.test(piece) || SUGGESTED.test(piece) || SHAPED_PART.test(piece) || OWN_FORM.test(piece) || SHAPED_PERSON.test(piece)
    || (HAS_ADJECTIVE.test(piece) && ONLY_SHAPE.test(tidyPiece(piece)));
const piecesOf = text => String(text ?? '').split(/[,;:.!?\n()]+/);

/** Whether a text tells of a body's shape. */
export const hasBodyWords = text => shapely(String(text ?? '')) || piecesOf(text).some(shapely);

// "hair to the waist", "a lamp at her hip": the place on the body goes, the thing stays.
const LENGTH = /\b(?:hip|waist|chest|thigh|bust)-(?:length|long|deep)\b/gi;
const AT_PLACE = new RegExp(String.raw`\s*\b(?:all the way |down |low |high |tight |drawn )?(?:to|past|below|above|over|across|around|round|at|on|from|against|about|under|beneath|near|between)\s+(?:(?:the|her|his|their|its|one|each|both)\s+)?(?:(?:left|right|near|far|other)\s+)?(?:${PLACE})\b(?:\s+and\s+(?:(?:the|her|his|their)\s+)?(?:${PLACE}|shoulders?|back|arms?|legs?)\b)?`, 'gi');
// What a cut phrase may still be about; a rest with none of these ("a soft and") says nothing.
const KEEPS = /\b(?:woman|man|girl|boy|person|youth|child|hair|curls?|braids?|ponytail|plaits?|locks|eyes?|face|skin|freckles?|freckled|ears?|nose|lips?|mouth|smile|cheeks?|jaw|chin|brows?|beard|scars?|marks?|tattoos?|horns?|wings?|tail|scales?|hands?|fingers?|dress|gown|robe|coat|cloak|smock|shirt|tunic|vest|waistcoat|jacket|doublet|harness|boots?|gloves?|apron|hood|veil|belt|strap|lamp|lantern|satchel|bag|sword|knife)\b/i;
const BARE_SIZE = /^(?:(?:an?|very|so|and)\s+)*(?:large|heavy|full|big|small|round|rounded|soft|firm|high|broad|wide|narrow|tiny|ample|generous|modest|flat|long)$/i;

function cutPiece(piece) {
    if (!shapely(piece)) return piece;
    const kept = piece.split(/\s+(?=(?:with|and|but|yet)\s)/i).filter(part => !shapely(part) && KEEPS.test(part));
    return kept.join(' ').replace(/^(?:and|but|yet)\s+/i, '').trim();
}

function cutSentence(sentence) {
    if (!hasBodyWords(sentence)) return sentence;
    const end = /[.!?;]+$/.exec(sentence)?.[0] ?? '';
    const pieces = sentence.slice(0, sentence.length - end.length).split(/\s*[,:]\s+/);
    const out = [];
    for (const piece of pieces) {
        const kept = cutPiece(piece);
        // ("large, heavy, high bust": the sizes before a cut piece were its own)
        if (kept !== piece) while (out.length && BARE_SIZE.test(out.at(-1))) out.pop();
        if (kept) out.push(kept);
    }
    const text = out.join(', ').replace(/^(?:and|but|with|yet)\s+/i, '').trim();
    if (!text || hasBodyWords(text)) return '';
    return (/^[A-Z]/.test(sentence) ? text.charAt(0).toUpperCase() + text.slice(1) : text) + end;
}

/** `text` with every phrase that tells of a body's shape taken out; what is left has none (`hasBodyWords` is false for it). A text without any is given back as it is. */
export function dropBodyWords(text) {
    const value = String(text ?? '');
    if (!hasBodyWords(value)) return value;
    const placed = value.replace(LENGTH, 'long').replace(AT_PLACE, '');
    const out = placed.split(/(?<=[.!?;])\s+|\n+/).map(cutSentence).filter(Boolean).join(' ').replace(/\s+([,.;])/g, '$1').replace(/([.!?]);/g, '$1').replace(/\s+/g, ' ').trim();
    return hasBodyWords(out) ? '' : out;
}
