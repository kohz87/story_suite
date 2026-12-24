/* What a new look line keeps of the body it does not restate (rule mark keepsBody; owner, 12 Dec: dressing two people took their build out of their
   look, and a clothes-only line blanked a companion's whole Look). Clothes and passing states are always the new line's; a part of the body stays until
   the line describes that part; a scar or a lost arm is added. A line that says they grew, or gives another age, is the whole look (owner, 3 Dec). */
import { appearanceText } from './appearance-text.js';
import { agesIn } from './appearance-physical-parts/age-said.js';
import { PERSON, lookPieces, meets, partsOf } from './keep-body-parts.js';

const GREW = /\b(?:grown|grew)\s+(?:up|older|taller|into|to\s+(?:an?\s+)?(?:wom[ae]n|m[ae]n|adult))\b|(?<!\bno )\b(?:taller|older|younger|aged|matured|longer-limbed)\b/i;
const PLAIN_PERSON = /^(?:(?:an?|the|same)\s+)?(?:young\s+)?(?:woman|girl|man|boy|lad|lass|maiden|youth)$/i;
const OLD = /\b(?:old|elderly|aged|aging|ageing|middle-aged|grey-haired)\b/i;
// (rule mark `yearsOld`: the "old" of "eighteen-year-old" is a number of years, not old age)
const YEARS_OLD = /\byears?[- ]old\b/gi;
const YOUNG = /\b(?:young|youth|girl|boy|lad|lass|maiden|child)\b/i;
const NAMED = { hair: /\b(?:[a-z]+-)+haired\s+/gi, eyes: /\b(?:[a-z]+-)+eyed\s+/gi, skin: /\b(?:[a-z]+-)+skinned\s+/gi };
// (rule mark `bodyKept`; owner, 25 Dec: "twenty-year-old" over a pack person's look that states no age wiped it, though they are twenty) the age a line says is no other age when it is about
// the one the look or the dossier (`ages`) gives, or none is given; never for a child, who changes with the years.
const CHILD = /\b(?:girl|boy|child|kid|infant|baby|toddler|teen(?:ager)?|newborn|hatchling)\b/i;
function sameAge(held, said, ages) {
    const known = [...agesIn(held), ...ages.map(age => Number(/\d+/.exec(String(age ?? ''))?.[0] ?? NaN)).filter(Number.isFinite)];
    if (CHILD.test(held) || said.some(age => age < 18)) return false;
    return !known.length || said.some(age => known.some(one => one >= 18 && Math.abs(one - age) <= 2));
}
const upper = text => text.replace(/^[a-z]/, letter => letter.toUpperCase());
// (a sentence stays a sentence; ";" parts a form's body from its clothes, so it is written in a Look only)
const joined = (pieces, own = false) => pieces.map((piece, at) => `${at ? (piece.sep === '; ' && !own ? ', ' : piece.sep) : ''}${piece.text}`).join('');
const isBody = piece => piece.type === 'kind' || piece.type === 'body';

// The body pieces of a held look, without the styling and repeats an earlier line left among them ("copper hair", then "copper hair in a braid").
function heldBody(look, own) {
    const out = [];
    if (own) return lookPieces(look, { held: 'look' }).filter(isBody);
    for (const piece of lookPieces(look, { held: 'mixed' }).filter(isBody)) {
        const how = piece.late && piece.type === 'body' && piece.parts.length ? meets(piece, out.filter(old => old.type === 'body')) : '';
        if (how !== 'style' && how !== 'same') out.push(piece);
    }
    return out;
}

/** A look as { body, rest }: its body words, and its clothes and passing states ('' for either when it has none). */
export function splitBody(look) {
    const pieces = lookPieces(look, { held: 'mixed' });
    if (pieces.every(isBody)) return { body: appearanceText(look), rest: '' };
    return { body: upper(joined(pieces.filter(isBody))), rest: joined(pieces.filter(piece => !isBody(piece))) };
}

/**
 * The look line `said` over the body in `held` (a Look when `own`, or a form's whole look), as { body, rest, changed } (`rest`: clothes and passing states;
 * `changed`: the line says something new of the body), or null when the line is the whole look: nothing is held, it says they grew or another age, or
 * `aged` (the line also gives another age they look). `ages`: the dossier's own ages under the rule mark `bodyKept`, else null. The last parts of the held body give way when body and rest are longer than `max`.
 */
export function keepBody(held, said, { aged = false, own = false, max = 800, yearsOld = false, ages = null } = {}) {
    const line = appearanceText(said);
    const old = heldBody(held, own);
    if (!line || !old.length || aged) return null;
    const all = lookPieces(line, { gear: ages !== null });
    if (all.some(piece => piece.type !== 'clothes' && GREW.test(piece.text))) return null;
    const was = agesIn(held);
    const now = [...agesIn(line)];
    if (now.length && !now.some(age => was.has(age)) && !(ages && sameAge(held, now, ages))) return null;
    const kind = old.find(piece => piece.type === 'kind');
    const person = kind && PERSON.test(kind.text) ? kind.text : '';
    const told0 = all.find(piece => piece.type === 'kind' && PERSON.test(piece.text))?.text ?? '';
    // ("Old man" over "Young man" is another age)
    const old0 = text => OLD.test(yearsOld ? text.replace(YEARS_OLD, '') : text);
    if (person && told0 && ((old0(told0) && YOUNG.test(person)) || (YOUNG.test(told0) && old0(person)))) return null;
    const fresh = all.filter(piece => !(piece.type === 'kind' && person && PLAIN_PERSON.test(piece.text)));
    const parts = old.filter(piece => piece.type === 'body');
    const whole = fresh.some(piece => piece.type === 'kind');
    // (it says what they are and every part held: a whole new look, in its own words)
    const saidParts = new Set(fresh.flatMap(piece => piece.parts));
    if (whole && parts.every(piece => piece.parts.length && piece.parts.every(part => saidParts.has(part)))) {
        // (under `bodyKept` in its own words still, with the clothes apart: a pack person's Look was left blank)
        return ages && told0 && !all.every(isBody) ? { body: upper(joined(all.filter(isBody), own)), rest: joined(all.filter(piece => !isBody(piece))), changed: true } : null;
    }
    // (words of no part this reader knows, "frost on her cuffs", are only for now, unless the line also says what they are)
    const told = fresh.map(piece => (piece.type === 'body' ? { ...piece, how: piece.parts.length || whole ? meets(piece, parts) : 'style' } : piece));
    const retold = told.filter(piece => piece.how === 'retold');
    // ("Tall woman" says her height too)
    const replaced = new Set(told.flatMap(piece => (piece.how === 'replaces' ? piece.parts : piece.type === 'kind' ? partsOf(piece.text) : [])));
    const heals = told.filter(piece => piece.how === 'heals');
    const gone = new Set([...retold.map(next => parts.findLast(piece => meets(next, [piece]) === 'retold')), ...parts.filter(piece => heals.some(next => meets(next, [piece]) === 'heals'))]);
    // ("a copper-haired woman" whose hair is said anew is "a woman")
    const bare = piece => ({ ...piece, text: ['hair', 'eyes', 'skin'].filter(part => replaced.has(part)).reduce((text, part) => text.replace(NAMED[part], ''), piece.text) });
    const kept = old.filter(piece => (piece.type === 'kind' ? !whole : !piece.parts.some(part => replaced.has(part)) && !gone.has(piece))).map(piece => (piece.type === 'kind' ? bare(piece) : piece));
    const added = told.filter(piece => piece.type === 'kind' || ['replaces', 'adds', 'retold'].includes(piece.how));
    const rest = told.filter(piece => piece.type === 'clothes' || piece.type === 'passing' || piece.how === 'style' || piece.how === 'heals');
    if (!added.length && !gone.size) return { body: upper(joined(old, own)), rest: joined(rest), changed: false };
    if (!kept.length) return { body: rest.length ? upper(joined(added)) : line, rest: joined(rest), changed: true };
    const order = [...added.filter(piece => piece.type === 'kind'), ...kept, ...added.filter(piece => piece.type !== 'kind')];
    const room = () => joined(order, own).length + joined(rest).length + 2 <= max;
    for (let at = order.length - 1; at > 0 && !room(); at -= 1) if (kept.includes(order[at])) order.splice(at, 1);
    return { body: upper(joined(order, own)), rest: joined(rest), changed: true };
}

/** The whole text of a form's look after the line `said` (the line itself when it is the whole look). */
export function keptFormLook(held, said, options = {}) {
    const got = keepBody(held, said, options);
    return got ? [got.body, got.rest].filter(Boolean).join('; ') : said;
}
