// The split of a look into body and clothes for the natural-language prompt: the plain split, and a sentence that names a garment first ("A Sealwarden
// runner's oilcloth smock … sewn on the chest") or goes on about what they wear and carry is clothes, whatever part of the body it mentions.
import { cleanText } from '../../core/core-text.js';
import { normalizePortraitAppearanceClause, splitPortraitAppearance } from './appearance.js';
import { uniquePortraitParts } from './shared-parts.js';

const GARMENT = /\b(?:(?:work|mourning|riding|house)[- ]?dress|dress|gown|tunic|shirt|blouse|vest|waistcoat|coat|greatcoat|cloak|jacket|jerkin|doublet|robes?|habit|smock|apron|vestments|clothes|clothing|garb|outfit|skirts?|trousers|breeches|pants|shorts|boots|shoes|slippers|sandals|stockings|gloves|gauntlets|hat|cap|hooded cloak|uniform|livery|armou?r|brigandine|breastplate|cuirass|mail|chainmail|leathers|harness|scarf|shawl|veil|sweater|kimono|tabard|surcoat|poncho|overalls|rags)\b/i;
const BODY_OR_AIR = /(?<![\w-])(?:woman|man|girl|boy|person|face|skin|hair|eyes?|ears?|brows?|lashes?|nose|lips?|mouth|cheeks?|jaw|chin|build|figure|frame|bust|chest|hips|waist|shoulders?|arms?|hands?|fingers?|legs?|horns?|wings?|tails?|feathers?|fur|scales?|claws?|scars?|tattoos?|birthmarks?|burns?|freckles|beard|braids?|smile|grin|gaze|look|air|expression|voice|manner|gait|limp|posture)(?![\w-])/i;
const CARRIED = /^(?:an?|the|two|three|four|several|a pair of|one)\s|^(?:around|at|on|in|over|across) (?:her|his|their) (?:neck|throat|belt|back|wrists?|waist|hip|hips|shoulders?|chest|feet|head|hands?|sleeves?)\b/i;
const WORN_LEAD = /^(?:wears?|wearing|dressed in|clad in|outfit\s*:|clothing\s*:)/i;

// What a sentence is about: its words up to the first comma or joining word ("A long, grey cloak with …" reads past its one lone adjective).
const headOf = clause => {
    const pieces = clause.split(/\s*,\s*/);
    const lone = /^(?:an?|the)\s+[\w-]+$/i.test(pieces[0]) && pieces.length > 1;
    return (lone ? pieces.slice(0, 2).join(' ') : pieces[0]).split(/\s(?:with|at|on|in|under|over|across|around|of|cut|sewn|for|that|from|tied|worn|hung|made|beneath|behind|against|too)\s/i)[0];
};

/** { core, clothing } as splitPortraitAppearance gives them with the articles kept, with the clothes sentences it left among the body moved to the clothes. */
export function splitNaturalAppearance(value) {
    const plain = splitPortraitAppearance(value, true);
    const worn = new Set(plain.clothing);
    const core = [];
    const clothing = [];
    let dressed = false;
    for (const clause of cleanText(value, 1800).replace(/\r/g, '').split(/[;\n]+|\.(?:\s+|$)/).map(item => item.trim()).filter(Boolean)) {
        const lead = WORN_LEAD.test(clause);
        const garment = GARMENT.test(headOf(clause)) && !BODY_OR_AIR.test(headOf(clause));
        const carried = dressed && CARRIED.test(clause) && (/^(?:around|at|on|in|over|across)\s/i.test(clause) || !BODY_OR_AIR.test(headOf(clause)));
        const asClothes = normalizePortraitAppearanceClause(clause, true, true);
        const isWorn = lead || garment || carried || worn.has(asClothes);
        dressed ||= lead || garment || worn.has(asClothes);
        const text = isWorn ? asClothes : normalizePortraitAppearanceClause(clause, false, true);
        if (text) (isWorn ? clothing : core).push(text);
    }
    return { core: uniquePortraitParts(core), clothing: uniquePortraitParts(clothing) };
}
