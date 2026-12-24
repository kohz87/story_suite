/* Reads a look into pieces for keep-body.js: what they are ('kind': "Young woman of about eighteen"), a part of the body ('body', with the parts it
   names), clothes or gear ('clothes'), and a passing state or pose ('passing': blood, ash, a folded wing). Pure word lists; nothing is reworded. */
import { HAIR_DESCRIPTOR } from './appearance-physical.js';

const GARMENT = /\b(?:cloth(?:es|ing)|outfit|attire|uniform|rags|garb|dress(?:es)?|gowns?|robes?|cloaks?|capes?|coats?|jackets?|jerkins?|doublets?|shirts?|blouses?|tunics?|kirtles?|smocks?|shifts?|chemises?|bodices?|corsets?|vests?|waistcoats?|skirts?|petticoats?|trousers|pants|breeches|leggings|hose|stockings?|socks?|wraps?|loincloths?|boots?|shoes?|clogs|pattens|sandals?|slippers?|gloves?|mittens?|gauntlets?|hats?|caps?|hoods?|hooded|helmets?|helms?|masks?|veils?|crowns?(?! of (?:antlers|horns|thorns))|circlets?|armou?r|mail|chainmail|breastplates?|pauldrons?|greaves|cuirass|surcoats?|tabards?|livery|aprons?|scar(?:f|ves)|shawls?|mantles?|kimonos?|sari|togas?|furs|pelts?|belts?|sash(?:es)?|harness(?:es)?|collars?|jewel(?:s|ry|lery)?|necklaces?|pendants?|bracelets?|earrings?|ribbons?|blankets?|bedrolls?|sword|blade|staff|spear|bow|quiver|daggers?|knife|shield|bag|satchel|pack|linen|silk|silken|wool|woollen|woolen|cotton|velvet|satin|buckskins?|saddle|bridle|barding|manacles|shackles|goggles|spectacles|eyepatch|bandana|kerchief|turban|tiara|diadem|brooch|amulet|canvas|oilskin|leathers?|lace)\b/i;
const PASSING = /\b(?:blood(?![- ]red)|blood(?:ied|y|stained)|bleeding|bandag(?:e|es|ed)|splint(?:ed)?|sling|ash(?![- ]?(?:blonde?|brown|grey|gray|coloured|colored))|soot|dust(?:ed|y)?|mud(?:dy|died)?|dirt(?:y|ied)?|grim(?:e|y)|sweat(?:y|ing)?|tears|tear-streaked|(?:smoke|steam)\s+(?:at|from|curling|rising|around)|flush(?:ed|ing)?|blush(?:es|ing)?|dark circles|shadows under|shak(?:es|ing|y)|trembl(?:es|ing)|shiver(?:s|ing)|bruis(?:e|es|ed)|wet|damp|soaked|drenched|dripping|smeared|smudged|splattered|spattered|stained|goosebumps|disheveled|dishevelled|exhausted|weary|tired|(?<!(?:crooked|lopsided|gap-toothed) )smil(?:e|es|ing)|half[- ]shut|red-rimmed|puffy|from crying|grinning|frowning|hold(?:s|ing)|carr(?:y|ies|ying)|naked|nude|undressed|unclothed)\b/i;
// (a stuff or a stain that only describes a part of the body: "velvet fur", "hooded eyes", "ink-stained fingers")
const LIKENESS = /\b(?:hooded|velvet|silk(?:en)?|satin|wool|leather|(?:[a-z]+-)?stained)\s+(?=(?:[a-z-]+\s+)?(?:teeth|cobra|snake|crow|seal|fur|hair|mane|eyes|eyelids|lids|skin|fingers?|hands|wings|scales|feathers|ears|lips)\b)/gi;
const STUFF_HUE = /\b(?:wool|silk|linen|leather|canvas|blood|ash|soot|dust|mud|blade)-(?=[a-z])/gi;
const NAKED = /^((?:(?:stark|half)[- ])?(?:naked|nude|undressed|unclothed))\s+(?=\S)/i;
const LASTING = /\b(?:lost|missing|severed|amputated|(?:torn|cut|hacked|sheared|bitten) off|maimed|crippled|broken|snapped|chipped|notched|gone|blind(?:ed)?)\b/i;
const HEALED = /\b(?:healed|mended|regrown|restored|(?:whole|sound) again)\b/i;
// (a broken limb mends; a broken horn does not)
const BROKEN_LIMB = /\b(?:arms?|wrists?|elbows?|legs?|ankles?|knees?|ribs?|hands?|fingers?|foot|feet|toes?)\b.*\bbroken\b|\bbroken\b.*\b(?:arms?|wrists?|elbows?|legs?|ankles?|knees?|ribs?|hands?|fingers?|foot|feet|toes?)\b/i;
// (a part of the body, then what it is doing now: "wings folded", "tail over its nose"; "folded leathery wings" is how they are made)
const POSE = /\b(?:hair|eyes?|wings?|tail|scales?|ears?|horns?|claws?|talons?|fangs?|hands?|arms?|legs?|paws?|feet|fur|feathers|plumes|crest|head|neck|jaws?|lips?|shoulders?)\s+(?:(?:still|now|half|tightly|loosely|tied|pulled)\s+)?(?:torn|folded|spread|flared|furled|tucked|curled|coiled|raised|lowered|clenched|crossed|bared|parted|pinned|flattened|dulled|closed|open|wide|narrowed|downcast|glowing|loose|unbound|tied|braided|bound|back|up|down|over|around|across|against|hidden|buried|pressed|resting|hanging)\b/i;
// (rule mark `bodyKept`; owner, 25 Dec: "crooked chest-badge" and "a steel pry-hook at her hip" took the place of a chest and hips) gear that names a part of the body, and a
// pose or a blush, which are only for now.
const GEAR = /\b(?:(?:knee|elbow|shoulder|shin)[- ]?pads?|(?:fore)?arm[- ]guards?|(?:wrist|shin|neck|hand|finger|chest)[- ]guards?|bracers?|vambraces?|badges?|visors?|bandoliers?|straps?|tool-?belts?|[a-z]+-hooks?|holsters?|quivers?|lanterns?|coil of rope|plates? strapped)\b(?![- ]scars?)/i;
const FOR_NOW = /^(?:(?:now|still)\s+)?(?:sitting|seated|standing|kneeling|lying|leaning|crouch(?:ed|ing)|perched|slumped|sprawled|curled up|huddled|wrapped)\b|\b(?:red|reddened|pink|scarlet|crimson|burning|flaming)\s+(?:ears|cheeks|face)\b/i;
export const PERSON = /\b(?:woman|girl|man|boy|lad|lass|maiden|youth|child|person|lady|gentleman)\b/i;
const KIND = /\b(?:dragon(?:et)?|drakeling|drake|wyrm|serpent|snake|cobra|viper|beast|hatchling|fledgling|juvenile|wolf|fox|cat|hound|dog|horse|bear|bird|hawk|eagle|owl|creature|elf|dwarf|orc|goblin|halfling|fairy|spirit)\b|-(?:sized|foot|feet|high)\b/i;
const CUT_HAIR = /\b(?:cropped|shaved|shaven|bald|buzzed|shorn|cut|trimmed|dyed|bleached|singed|burned|burnt|grown|regrown)\b/i;
const EYE_LOOK = /\b(?:amber|hazel|sapphire|emerald|ruby|diamond|violet|slit|slitted|gold-slit|round|almond|mismatched|milky|clouded|blind|glassy|bright|dark|pale|light)\b/i;

// The body's parts, each with the words that name it; the first rows win (hair "to her waist" is hair, a scar "on her chin" a scar).
const ALONE = [['hair', /\b(?:hair|haired|braids?|ponytails?|pigtails|bangs|mane|bald|head shaved|shave[dn] head)\b/i], ['mark', /\b(?:scars?|tattoos?|birthmarks?|moles?|brand)\b/i], ['eyes', /\b(?:eyes?|eyed|irises|iris|pupils)\b/i],
    ['skin', /\b(?:skin|skinned|complexion|freckles?|freckled)\b/i], ['tail', /\btails?\b/i], ['wings', /\b(?:wings?|wingspan|wing-quills)\b/i]];
const PARTS = [['chest', /\b(?:breasts?|bust|bosom|chest|busty|buxom)\b/i], ['waist', /\bwaist\b/i], ['hips', /\bhips?\b/i], ['thighs', /\bthighs?\b/i], ['shoulders', /\bshoulder(?:s|ed)?\b/i],
    ['back', /\b(?:bent|broad|straight|bowed|hunched|crooked) back\b|\bhunchback(?:ed)?\b/i], ['belly', /\b(?:belly|paunch|torso|ribs)\b/i],
    ['legs', /\b(?:legs?|legged|knees?)\b/i], ['arms', /\b(?:arms?|elbows?|forearms?)\b/i], ['hands', /\b(?:hands?|fingers?|knuckles)\b/i], ['feet', /\b(?:feet|foot(?![- ](?:tall|long|wide|high|wing))|toes)\b/i], ['neck', /\b(?:neck|necked|throat)\b/i],
    ['cheeks', /\b(?:cheeks?|cheekbones?|cheeked)\b/i], ['jaw', /\b(?:jaws?|jawline|jawed|chin)\b/i], ['nose', /\b(?:nose|snout|muzzle|beak)\b/i], ['lips', /\b(?:lips?|mouth)\b/i], ['brow', /\b(?:brows?|eyebrows?|forehead)\b/i],
    ['face', /\b(?:face|faced|facial|features)\b/i], ['beard', /\b(?:beard|bearded|clean-shaven|beardless|moustache|mustache|stubble)\b/i], ['teeth', /\b(?:teeth|fangs?|tusks?)\b/i], ['claws', /\b(?:claws?|talons?|nails)\b/i], ['paws', /\bpaws?\b/i], ['ears', /\bears?\b/i],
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

// (what never belongs to a held body, however it was written)
const STRICT = /\b(?:blood(?![- ]red)|blood(?:ied|y|stained)|bleeding|bandag(?:e|es|ed)|splint(?:ed)?|mud(?:dy|died)?|sweat(?:y|ing)?|tears|wet|soaked|drenched|dripping|shaking|trembling|shivering|holding|carrying|naked|nude|undressed|unclothed)\b/i;
const UNDER_EYES = /\b(?:circles|shadows|bags|rings|smudges)\b.*\beyes\b/i;
const strip = text => text.replace(LIKENESS, '').replace(STUFF_HUE, '');

// `held`: 'look' (a stored Look: all of it is the body), 'mixed' (a form's look before its first ";", body and clothes), or '' (a line of the story).
const typeOf = (said, first, held, gear) => {
    const text = strip(said);
    const kind = PERSON.test(text) || (first && KIND.test(text) && !ALONE.some(([, words]) => words.test(text)));
    if (held === 'look') return NAKED.test(`${text} x`) ? 'passing' : kind || first ? 'kind' : 'body';
    if (GARMENT.test(text) || (gear && GEAR.test(text))) return 'clothes';
    const parts = partsOf(text);
    if (!held && BROKEN_LIMB.test(text)) return 'passing';
    if (LASTING.test(text) && parts.length) return 'body';
    // (hair or eyes with their colour or cut are the body's, however they are worn now: "long brown hair braided tight", "tired grey eyes")
    if (UNDER_EYES.test(text)) return 'passing';
    if ((parts[0] === 'hair' && (HAIR_DESCRIPTOR.test(text) || CUT_HAIR.test(text))) || (parts[0] === 'eyes' && (HAIR_DESCRIPTOR.test(text) || EYE_LOOK.test(text)))) return 'body';
    if ((held ? STRICT : PASSING).test(text) || (gear && !held && FOR_NOW.test(text))) return 'passing';
    if (kind) return 'kind';
    if (!parts.length) return '';
    return !held && POSE.test(text) ? 'passing' : 'body';
};

const halvesOf = part => { const halves = part.split(/\s+and\s+/i); return halves.length > 1 && halves.every(half => partsOf(half).length && (/\s/.test(half.trim()) || ALONE.some(([, words]) => words.test(half)))) ? halves : [part]; };

// One comma piece, cut where its clothes start and where a person's "with …" or an "and" starts another part.
function cutPiece(raw, first) {
    const out = [];
    for (const bit of raw.split(WORN)) {
        const last = out.at(-1);
        if (last && (!GARMENT.test(bit) || GARMENT.test(last))) out[out.length - 1] = `${last} ${bit}`; else out.push(bit);
    }
    return out.flatMap(bit => {
        const worn = GARMENT.test(strip(bit));
        if (worn) {
            // ("in a blue dress with copper hair and amber eyes": what follows the dress is the body's)
            const at = bit.search(/\s+with\s+/i);
            const tail = at > 0 ? bit.slice(at).replace(/^\s+with\s+/i, '') : '';
            return tail && partsOf(tail).length && !GARMENT.test(tail) && !PASSING.test(tail) ? [bit.slice(0, at), ...halvesOf(tail)] : at > 0 && (PERSON.test(bit.slice(0, at)) || KIND.test(bit.slice(0, at))) && !GARMENT.test(bit.slice(0, at)) ? [bit.slice(0, at), tail] : [bit];
        }
        if (PASSING.test(bit.replace(LIKENESS, ''))) return [bit];
        const [head, ...rest] = bit.split(/\s+with\s+/i);
        const split = rest.length && partsOf(rest.join(' with ')).length && (PERSON.test(head) || first || partsOf(head).length) ? [head, rest.join(' with ')] : [bit];
        return split.flatMap(halvesOf);
    });
}

// ("Long, straight silver hair", "a thin, crooked nose": a lone describing word goes with the next piece)
const alone = text => /^(?:(?:an?|the|very)\s+)*[a-z'-]+$/i.test(text) && !partsOf(text).length && ![GARMENT, PASSING, PERSON, KIND, LASTING].some(words => words.test(text));
const tidy = piece => piece.replace(LEAD, '').replace(/[.!?]+$/, '').trim();
function rawPieces(clause) {
    const out = [];
    for (const piece of clause.split(/\s*,\s*/).map(tidy).filter(Boolean)) {
        if (out.length && alone(out.at(-1)) && !/^(?:in|wearing|dressed|clad|wrapped|under)\b/i.test(piece)) out[out.length - 1] += `, ${piece}`; else out.push(piece);
    }
    return out.flatMap(piece => { const bare = NAKED.exec(piece); return bare ? [bare[1], piece.slice(bare[0].length)] : [piece]; });
}

/**
 * The pieces of a look in order: [{ text, type: 'kind' | 'body' | 'clothes' | 'passing', parts, sep, late }] (`sep`: what stood before it; `late`: after a form's first ";"). `held`: '' for a line
 * of the story (`gear`: under the rule mark `bodyKept`), 'look' for a stored Look (all body), 'mixed' for a form's look (body first, then after a ";" what an earlier line left).
 */
export function lookPieces(look, { held = '', gear = false } = {}) {
    const out = [];
    let begun = false;
    let mode = held;
    let sep = '';
    for (const bit of String(look ?? '').split(/(\s*;\s*|(?<=[.!?])\s+)/)) {
        if (/^\s*;?\s*$/.test(bit)) {
            sep = bit.includes(';') ? '; ' : bit ? '. ' : sep;
            if (mode === 'mixed' && bit.includes(';')) mode = '';
            continue;
        }
        rawPieces(bit).forEach((raw, index) => {
            const start = !begun;
            (mode === 'look' && !start ? halvesOf(raw) : cutPiece(raw, start)).forEach((text, at) => {
                const first = start && at === 0;
                const before = out.at(-1)?.type;
                const article = /^(?:an?|the)\s/i.test(text);
                // (an unknown piece goes with the one before it in its clause; "a …" after a body part in a line is gear)
                const unknown = () => {
                    if (first) return held || article ? 'kind' : 'passing';
                    if (index === 0 && at === 0) return mode ? 'body' : 'passing';
                    if (before === 'kind') return 'body';
                    return before === 'body' && article && !mode ? 'clothes' : before;
                };
                const type = typeOf(text, first, mode, gear) || unknown();
                // ("Naked young woman": what they are comes after the bare word)
                if (!(first && NAKED.test(`${text} x`))) begun = true;
                out.push({ text, type, late: held === 'mixed' && !mode, parts: type === 'body' ? partsOf(text) : [], sep: index === 0 && at === 0 && out.length ? sep : ', ' });
            });
        });
    }
    return out;
}

// The figure and face give way only to a word of shape, size or colour; what they do or suffer now ("chest heaving", "a cut across her chest") is passing.
const FORMED = /\b(?:full(?:er)?|heavy|heavier|large|larger|small|smaller|big|bigger|ample|generous|modest|huge|massive|tiny|broad|wide|narrow|slim|slender|thin|thick|lean|long|short|round(?:ed)?|oval|square|heart-shaped|sharp|pointed|hooked|curved|curvy|flat|firm|strong|muscular|muscled|sinewy|fine|delicate|high|soft|plump|bony|gaunt|hollow|sunken|angular|chisell?ed|crooked|straight|bent|bowed|hunched|barbed|leathery|feathered|webbed|finned|stubby|ruddy|rosy|freckled|callused|scarred|tattooed|clean-shaven|beardless|bearded)\b/i;
const SUFFERS = /\b(?:cuts?|wounds?|wounded|gash(?:es|ed)?|scratch(?:es|ed)?|graze[sd]?|arrow|heaving|limping|bare|on (?:her|his|their|its)|(?:her|his|their|its) (?:hands?|arms?) (?:on|around|over))\b/i;
const FIXED_PARTS = new Set(['hair', 'eyes', 'mark', 'skin', 'scales', 'fur']);

const wordsOf = text => new Set(String(text).toLowerCase().split(/[^a-z]+/).filter(word => word.length > 2 && !['length', 'her', 'his', 'the', 'their', 'and', 'with', 'down'].includes(word)));
const within = (small, big) => [...wordsOf(small)].every(word => wordsOf(big).has(word));

// (a scar on the same cheek, an arm already lost: the same mark said again)
const placesOf = text => PARTS.filter(([, words]) => words.test(text)).map(([key]) => key);
const again = (piece, old) => (piece.parts[0] === 'mark' ? old.parts[0] === 'mark' && placesOf(piece.text).join() === placesOf(old.text).join() : LASTING.test(piece.text) && LASTING.test(old.text) && old.parts.some(part => piece.parts.includes(part)));

/** How a new body piece meets the held ones: 'same' (says nothing new), 'style' (hair tied back, eyes closed: passing), 'adds' (a scar, a lost arm), 'retold' (one of those in new words), 'heals' (a loss is made good) or 'replaces'. */
export function meets(piece, held) {
    const same = held.filter(old => old.parts.some(part => piece.parts.includes(part)));
    if (same.some(old => within(piece.text, old.text))) return 'same';
    if (HEALED.test(piece.text) && piece.parts[0] !== 'mark') return same.some(old => LASTING.test(old.text)) ? 'heals' : 'style';
    if (held.some(old => again(piece, old))) return 'retold';
    if (piece.parts[0] === 'mark' || LASTING.test(piece.text)) return 'adds';
    // ("amber eyes red from crying", "blood in her copper hair")
    const hues = [HAIR_DESCRIPTOR, EYE_LOOK].flatMap(words => piece.text.match(new RegExp(words.source, 'gi')) ?? []);
    if (PASSING.test(piece.text) && ['hair', 'eyes'].includes(piece.parts[0]) && hues.some(word => same.some(old => within(word, old.text)))) return 'style';
    if (piece.parts[0] === 'hair' && same.length && !CUT_HAIR.test(piece.text)) {
        const said = piece.text.match(new RegExp(HAIR_DESCRIPTOR.source, 'gi')) ?? [];
        if (said.every(word => same.some(old => within(word, old.text)))) return 'style';
    }
    if (piece.parts[0] === 'eyes' && same.length) {
        const said = [...(piece.text.match(new RegExp(HAIR_DESCRIPTOR.source, 'gi')) ?? []), ...(piece.text.match(new RegExp(EYE_LOOK.source, 'gi')) ?? [])];
        if (said.every(word => same.some(old => within(word, old.text)))) return 'style';
    }
    if (!FIXED_PARTS.has(piece.parts[0]) && piece.parts.length && (SUFFERS.test(piece.text) || (same.length && !FORMED.test(piece.text) && !HAIR_DESCRIPTOR.test(piece.text)))) return 'style';
    return 'replaces';
}
