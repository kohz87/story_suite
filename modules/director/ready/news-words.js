// The words that prove a piece of world news was told: five or more letters from the event's own text, compared on their first five, less the words that
// say nothing of the event (its date, the calendar's months and weekdays, the place the scene is in, common words). Nothing is stored; the same event in
// the same scene gives the same words.

import { secretEventsShown } from '../../people/core/core-prompts-capture.js';
import { normalizeCalendar, PRESETS } from '../../time/calendar.js';

const LETTERS = 5;
const AROUND = 400;   // (characters either side of the quote: a telling is one or two lines)
const COMMON = 'about above arrive arrives arrived across after again against ahead almost alone along already also although always among another anything around because become before began begin behind being below beneath beside besides better between beyond bring brought cannot close could doing during early either enough evening every everyone everything first found further given going great heard himself herself itself large later least leave little makes making matter might morning never night nothing number often once other others ourselves outside people place places quite rather really right seems seen several shall should since small someone something soon still taken takes taking than their theirs them themselves then there these thing things think third those though three through today together tomorrow toward towards under until upon usual wanted wants week weeks were what whatever when where whether which while whole whose winter summer spring autumn season without words world would years yesterday young yours ended tries tried village north northern south southern eastern western says said';

// Words an event shares with any scene: one of them alone proves nothing, two different ones do.
const LOOSE = 'begin breaks broken building calls carry changes closes comes crowd draws drops empty falls fires fight flare flared flares floor gather gathers glance goes grows guard guards guild halls hands hears holds house houses large light lights looks meets moves named nights opens passes people posts prices pulls quiet raise raised raises reach reaches return returns rises river rooms seven short shows slows smoke sound speak spread spreads stand stands start starts starting steps stirs stone stood stops stream street streets talks trade trader traders trail tells travel turns voice walks watch water waters weather working worse wounds write years';

const stem = word => Array.from(word).slice(0, LETTERS).join('');
const stemsOf = text => (String(text ?? '').normalize('NFKC').toLowerCase().match(/\p{L}+/gu) ?? []).filter(word => Array.from(word).length >= LETTERS).map(stem);
const COMMON_STEMS = new Set(stemsOf(COMMON));
const LOOSE_STEMS = new Set(stemsOf(LOOSE));

// Whether these stems of an event, found in a quote, prove it: one of the event's own, or two loose ones.
const enough = stems => stems.length > 1 || stems.some(word => !LOOSE_STEMS.has(word));

/**
 * An event's own words, plain: the name without its " · <date>" (news-entries.js writes it) and the dots a cut left, the summary without the "Ended: " the
 * world's own step puts before an end's line (daily/fire.js).
 */
export const plainEvent = event => ({
    name: String(event?.name ?? '').replace(/ · [^·]*$/u, '').replace(/[\s.…]+$/u, '').trim(),
    summary: String(event?.summary ?? '').replace(/^\s*Ended:\s*/u, '').replace(/\s+/g, ' ').trim(),
});

/** The stems that say nothing of an event here: the calendar's months and weekdays (`calendar`: director.calendar's answer) and the words of `place`. */
export function dullWords({ calendar = null, place = '' } = {}) {
    const { months = [], week = [] } = normalizeCalendar(calendar ?? PRESETS.gregorian);
    return new Set([...COMMON_STEMS, ...[...months.map(month => month.name), ...week, place].flatMap(stemsOf)]);
}

/** The stems that prove `event` ({ name, summary?, place? }) was told, less `dull`; [] when it has none, or a single loose one that could prove nothing. */
export function proofWords(event, dull) {
    const { name, summary } = plainEvent(event);
    const words = [...new Set([name, summary, event.place].flatMap(stemsOf))].filter(word => !dull.has(word));
    return enough(words) ? words : [];
}

// The text of `reply` close around `quote` (its longest part, when "..." joins several), letters and digits alone compared; '' when it does not stand there.
function near(quote, reply) {
    const letters = text => { const out = []; let at = 0; for (const sign of String(text ?? '')) { for (const letter of sign.toLowerCase().normalize('NFKC')) if (/[\p{L}\p{N}]/u.test(letter)) out.push([letter, at]); at += sign.length; } return out; };
    const form = pairs => pairs.map(([letter]) => letter);
    const part = String(quote ?? '').normalize('NFKC').split('...').map(text => form(letters(text))).sort((a, b) => b.length - a.length)[0];
    const all = letters(reply);
    const start = part.length ? all.findIndex((_, i) => part.every((letter, k) => all[i + k]?.[0] === letter)) : -1;
    return start < 0 ? '' : String(reply).slice(Math.max(0, all[start][1] - AROUND), all[start + part.length - 1][1] + AROUND);
}

/**
 * Whether `quote` stands in `reply` (eight letters or more, case and punctuation aside, as NPC State checks one) and holds one of `words` that is
 * the event's own (a name, a thing) or two that any scene could have; or the lines close around it hold two, so that a telling in other words counts too.
 * With `words` null (the news was asked for before and passed over) a quote that stands is enough: the narrator may have told it then, and quotes one new detail now. */
export function quoteProves(quote, reply, words) {
    const held = text => [...new Set(stemsOf(text))].filter(word => words.includes(word));
    const around = words ? held(near(quote, reply)) : [];
    if (words && !enough(held(quote)) && !(around.length > 1 && around.some(word => !LOOSE_STEMS.has(word)))) return false;
    return secretEventsShown({ secretEvents: ['news'], secretEventEvidence: { news: quote } }, reply).length > 0;
}
