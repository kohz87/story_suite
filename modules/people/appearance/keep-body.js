/* What a new look line keeps of the body it does not restate (rule mark keepsBody; owner, 12 Dec: dressing two people took their build out of their
   look, and a clothes-only line blanked a companion's whole Look). Clothes and passing states are always the new line's; a part of the body stays until
   the line describes that part; a scar or a lost arm is added. A line that says they grew, or gives another age, is the whole look (owner, 3 Dec). */
import { appearanceText } from './appearance-text.js';
import { agesIn } from './appearance-physical-parts/age-said.js';
import { PERSON, lookPieces, meets, partsOf } from './keep-body-parts.js';

const GREW = /\b(?:grown|grew)\s+(?:up|older|taller|into|to\s+(?:an?\s+)?(?:wom[ae]n|m[ae]n|adult))\b|\b(?:taller|older|younger|aged|matured|longer-limbed)\b/i;
const PLAIN_PERSON = /^(?:(?:an?|the|same)\s+)?(?:[a-z-]+\s+)?(?:woman|girl|man|boy|lad|lass|maiden|youth)$/i;
const upper = text => text.replace(/^[a-z]/, letter => letter.toUpperCase());
const joined = pieces => pieces.map(piece => piece.text).join(', ');
const isBody = piece => piece.type === 'kind' || piece.type === 'body';

/** The body words of a look, its clothes and passing states left out ('' when it has none). */
export function bodyOf(look) {
    const pieces = lookPieces(look, { lead: true });
    return pieces.every(isBody) ? appearanceText(look) : upper(joined(pieces.filter(isBody)));
}

/**
 * The look line `said` over the body in `held` (a Look, or a form's whole look), as { body, rest, changed } (`rest`: clothes and passing states; `changed`: the line says something new of the body), or null when the
 * line is the whole look: nothing is held, it says they grew or another age, or `aged` (the line also gives another age they look).
 * The oldest parts of the body give way when body and rest are longer than `max`.
 */
export function keepBody(held, said, { aged = false, max = 800 } = {}) {
    const line = appearanceText(said);
    const old = lookPieces(held, { lead: true }).filter(isBody);
    if (!line || !old.length || aged || GREW.test(line)) return null;
    const was = agesIn(held);
    const now = [...agesIn(line)];
    if (now.length && !now.some(age => was.has(age))) return null;
    let fresh = lookPieces(line);
    const kind = old.find(piece => piece.type === 'kind');
    const isPlain = piece => piece.type === 'kind' && kind && PERSON.test(kind.text) && PLAIN_PERSON.test(piece.text);
    fresh = fresh.filter(piece => !isPlain(piece));
    const parts = old.filter(piece => piece.type === 'body');
    // (it says what they are and every part held: a whole new look, in its own words)
    const saidParts = new Set(fresh.flatMap(piece => piece.parts));
    if (fresh.some(piece => piece.type === 'kind') && parts.every(piece => piece.parts.length && piece.parts.every(part => saidParts.has(part)))) return null;
    // (words of no part this reader knows, "frost on her cuffs", are only for now, unless the line also says what they are)
    const whole = fresh.some(piece => piece.type === 'kind');
    const told = fresh.map(piece => (piece.type === 'body' ? { ...piece, how: piece.parts.length || whole ? meets(piece, parts) : 'style' } : piece));
    // ("Tall woman" says her height too)
    const replaced = new Set(told.flatMap(piece => (piece.how === 'replaces' ? piece.parts : piece.type === 'kind' ? partsOf(piece.text) : [])));
    const kept = old.filter(piece => (piece.type === 'kind' ? !told.some(next => next.type === 'kind') : !piece.parts.some(part => replaced.has(part))));
    const added = told.filter(piece => piece.type === 'kind' || piece.how === 'replaces' || piece.how === 'adds');
    const rest = told.filter(piece => piece.type === 'clothes' || piece.type === 'passing' || piece.how === 'style');
    if (!added.length) return { body: upper(joined(old)), rest: joined(rest), changed: false };
    if (!kept.length) return rest.length ? { body: upper(joined(added)), rest: joined(rest), changed: true } : { body: line, rest: '', changed: true };
    const order = [...added.filter(piece => piece.type === 'kind'), ...kept, ...added.filter(piece => piece.type !== 'kind')];
    while (order.length > 1 && joined(order).length + joined(rest).length + 2 > max) order.splice(order.findLastIndex(piece => kept.includes(piece)) > 0 ? order.findLastIndex(piece => kept.includes(piece)) : order.length - 1, 1);
    return { body: upper(joined(order)), rest: joined(rest), changed: true };
}

/** The whole text of a form's look after the line `said` (the line itself when it is the whole look). */
export function keptFormLook(held, said, options = {}) {
    const got = keepBody(held, said, options);
    if (!got) return said;
    return [got.body, got.rest].filter(Boolean).join('; ');
}
