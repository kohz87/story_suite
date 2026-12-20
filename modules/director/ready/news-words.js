// The words that prove a piece of world news was told: five or more letters from the event's own text, compared on their first five, less the words that
// say nothing of the event (its date, the calendar's months and weekdays, the place the scene is in, common words). Nothing is stored; the same event in
// the same scene gives the same words.

import { secretEventsShown } from '../../people/core/core-prompts-capture.js';
import { normalizeCalendar, PRESETS } from '../../time/calendar.js';

const LETTERS = 5;
const COMMON = 'about above arrive arrives arrived across after again against ahead almost alone along already also although always among another anything around because become before began begin behind being below beneath beside besides better between beyond bring brought cannot close could doing during early either enough evening every everyone everything first found further given going great heard himself herself itself large later least leave little makes making matter might morning never night nothing number often once other others ourselves outside people place places quite rather really right seems seen several shall should since small someone something soon still taken takes taking than their theirs them themselves then there these thing things think third those though three through today together tomorrow toward towards under until upon usual wanted wants week weeks were what whatever when where whether which while whole whose winter summer spring autumn season without words world would years yesterday young yours ended tries tried village north northern south southern eastern western says said';

const stem = word => Array.from(word).slice(0, LETTERS).join('');
const stemsOf = text => (String(text ?? '').normalize('NFKC').toLowerCase().match(/\p{L}+/gu) ?? []).filter(word => Array.from(word).length >= LETTERS).map(stem);
const COMMON_STEMS = new Set(stemsOf(COMMON));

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

/** The stems that prove `event` ({ name, summary?, place? }) was told, less `dull`; [] when it has none. */
export function proofWords(event, dull) {
    const { name, summary } = plainEvent(event);
    return [...new Set([name, summary, event.place].flatMap(stemsOf))].filter(word => !dull.has(word));
}

/** Whether `quote` stands in `reply` (eight letters or more, case and punctuation aside, as NPC State checks one) and holds one of `words`. */
export function quoteProves(quote, reply, words) {
    if (!stemsOf(quote).some(word => words.includes(word))) return false;
    return secretEventsShown({ secretEvents: ['news'], secretEventEvidence: { news: quote } }, reply).length > 0;
}
