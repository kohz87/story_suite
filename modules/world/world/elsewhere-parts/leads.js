// The World screen's Leads data: the hooks the player has heard of, newest first.

import { lineKey } from '../../changes.js';
import { agoText, calendarFrom, cut, hiddenNames, namesHidden, nowFrom, queryOf, tryQuery } from '../known.js';
import { lapseOf } from './lapse-date.js';
import { isRecord } from './shared-guards.js';

const SUMMARY_CHARS = 160;
const DAY = 1440;

const isInt = value => Number.isSafeInteger(value);
const dayOf = minutes => Math.floor(minutes / DAY);

/** How many story days ago `minutes` was, as text ("today", "yesterday", "3 days ago"), or '' when unknown or in the future. */
const ageOf = (now, minutes) => (isInt(now) && isInt(minutes) && now >= minutes ? agoText(dayOf(now) - dayOf(minutes)) : '');

/** The hooks the player has heard of, newest first (`heard` is the hook's summary; see the header for the filter). */
export function leadsOf(state, tools) {
    const query = queryOf(tools);
    const now = nowFrom(query, state);
    const hidden = hiddenNames(state);
    const calendar = calendarFrom(query);
    const fromDefault = tryQuery(query, 'director.time', {}, null)?.fromDefault === true;
    const threads = isRecord(state?.domains?.director?.threads) ? Object.values(state.domains.director.threads).filter(isRecord) : [];
    // The threads a reply's own line wrote (a "+ hook" the story told): the planner's threads come from its own commands, never from a reply.
    let receipts = [];
    try { receipts = typeof tools?.receipts === 'function' ? tools.receipts() ?? [] : []; } catch { receipts = []; }
    const told = new Set(receipts.map(entry => entry?.receipt ?? entry).filter(r => isRecord(r) && (r.type === 'capture.hook' || r.type === 'capture.quest') && r.cause !== 'ui').map(r => r.data?.thread).filter(Boolean));
    const out = [];
    for (const thread of threads) {
        // A planner offer or a thread the arc planner made stays hidden; a hook a reply's line wrote is a lead even after the planner took it into an arc
        // (its Next line, the planner's words, is never shown).
        if (thread.kind !== 'hook' || thread.status !== 'active' || thread.ended) continue;
        if ((thread.offer || thread.track?.arc) && !told.has(thread.id)) continue;
        const name = cut(thread.key, 80);
        // (a summary that names someone or something the player must not see yet is left out, not the lead: they heard of the lead itself)
        const said = cut(thread.summary, SUMMARY_CHARS);
        if (!name || hidden.behind.has(lineKey(name)) || namesHidden(name, hidden.words)) continue;
        const heard = namesHidden(said, hidden.words) ? '' : said;
        const at = isInt(thread.track?.created?.time) ? thread.track.created.time : null;
        out.push({
            id: cut(thread.id, 80),
            name,
            heard,
            heardAgo: ageOf(now, at),
            where: cut(thread.fields?.where ?? thread.fields?.place, 80),
            giver: cut(thread.fields?.giver, 80),
            reward: cut(thread.fields?.reward, 80),
            ...lapseOf(thread, { calendar, now, fromDefault }),
            at,
        });
    }
    return out
        .sort((a, b) => (b.at ?? -Infinity) - (a.at ?? -Infinity) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
        .map(({ at, ...item }) => item);
}
