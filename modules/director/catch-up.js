// The catch-up after a long skip (owner 21 Dec): when the reply just before moved the story clock on a month or more, this reply is told once, in the
// pulse's place, to let the time show in passing: someone you know who moved on (a row the background lives drew in the skip, lives/), news of the region
// that reached here in it (the world's own happenings, world.heardHere: its daily step already stepped every day of the skip, on the reply that moved
// the clock; the news named is marked told in ready.news), and what {{user}} built up in that time, only as the story told it. Asked by the pulse
// (world/pulse/effects-parts/command.js) for a step that carries `catchup: 1` (every one written since); nothing for a shorter jump. It also writes the
// notebook's `skip` (the Director's count now), so a made-up secret's clue wait counts the skip (notebook/clues.js). Chosen from the state alone: a
// swipe or a Re-read tells the same.

import { slotValue } from '../../core/slot.js';
import { cutPoints } from '../time/tracker/scene.js';
import { WORLD_BY } from '../world/chronicle/world-daily/news-entries.js';
import { calendarFrom } from '../world/world/known.js';
import { canTalk } from './can-talk.js';
import { goalKey, readLives } from './lives/domain.js';
import { fitted } from './lives/word.js';
import { plainEvent } from './ready/news-words.js';

/** The least jump of the story clock that is caught up: thirty days. */
export const MONTH_MINUTES = 30 * 1440;
const DAY = 1440;
const NEWS = 2;
const HOW = Object.freeze({ headway: 'has come closer', setback: 'has met a setback', done: 'is reached' });
const isInt = value => Number.isSafeInteger(value);
const ask = (query, name, args) => { try { const rows = query(name, args); return Array.isArray(rows) ? rows : []; } catch { return []; } };

// "About 3 years have passed": whole years on the chat's calendar from `from` to `to` (365 days without one); under a year, months of thirty days
// (one at least, eleven at most: the jump is thirty days or more).
function spanText(calendar, from, to) {
    let months = Math.floor((to - from) / DAY / 30);
    let years = Math.floor((to - from) / DAY / 365);
    try {
        const [a, b] = [calendar.fromAbs(from), calendar.fromAbs(to)];
        const count = calendar.config.months.length;
        months = (b.year - a.year) * count + b.month - a.month - (b.day * DAY + b.minutes < a.day * DAY + a.minutes ? 1 : 0);
        years = Math.floor(months / count);
    } catch { /* the plain count above */ }
    // (under a year, months of thirty days: a calendar's short festival months would count as months of their own)
    months = Math.min(11, Math.max(1, Math.floor((to - from) / DAY / 30)));
    return years ? `About ${years === 1 ? 'a year has' : `${years} years have`} passed.` : `About ${months === 1 ? 'a month has' : `${months} months have`} passed.`;
}

// One of the background lives drawn since the day of `from`, not told yet, the goal it was about still theirs, living and able to talk: `{ name, goal, how,
// mark() }` (the row marked told, as the pulse's news of someone marks it), or null (the lives switch off: no rows).
function movedOn(ctx, read, query, from) {
    const { rows, told } = readLives(read('lives'));
    const { npcs = {}, turn = 0 } = read('people') ?? {};
    const open = rows.filter(row => row.day > Math.floor(from / DAY) && !Object.hasOwn(told, row.key) && npcs[row.person] && npcs[row.person].leaveOut !== true
        && goalKey(npcs[row.person].goal) === row.goal && canTalk(npcs[row.person])).reverse();
    if (!open.length) return null;
    const living = new Map(ask(query, 'people.list', {}).filter(row => row.lifeState !== 'deceased').map(row => [row.id, row]));
    const row = open.find(one => living.has(one.person));
    if (!row) return null;
    const mark = () => { (ctx.draft('lives').told ??= {})[row.key] = (isInt(turn) ? turn : 0) + 1; };
    return { name: cutPoints(living.get(row.person).name, 40), goal: npcs[row.person].goal, how: row.how, mark };
}

// At most two happenings of the world whose news reached here within the skip (`from` to `to`), newest first: [{ id, name }], `name` the headline
// the chronicle shows (its summary when it has none), never the id. `ready`: its slice (an event marked there, told or given up, or asked for in this very
// reply `at`, is left out).
function regionNews(query, from, to, ready, at) {
    const marks = ready?.news ?? {};
    const now = slotValue(ready?.now);
    const asked = now?.at === at ? ready?.rows?.[now.row]?.event : undefined;
    const found = [];
    for (const entry of ask(query, 'world.heardHere', {})) {
        if (!WORLD_BY.test(String(entry?.by ?? '')) || entry.tag !== 'fact' || entry.judge === 'pending' || Object.hasOwn(marks, entry.id) || entry.id === asked) continue;
        const when = entry.news === 'ended' ? entry.endsAt : entry.arrivesAt;
        // (an end not heard here yet keeps its first words: the chronicle writes the end's over the summary at once, as ready/events.js knownHere reads it)
        const { name, summary } = plainEvent(entry.news === 'fired' && isInt(entry.endsAt) ? { name: entry.name } : entry);
        const said = cutPoints(name && name !== entry.id ? name : summary, 48);
        if (isInt(when) && when > from && when <= to && said) found.push({ id: String(entry.id ?? ''), name: said, when });
    }
    const out = [];
    for (const one of found.sort((a, b) => b.when - a.when || (a.id < b.id ? -1 : 1))) if (out.length < NEWS && !out.some(other => other.name === one.name)) out.push(one);
    return out;
}

// Marks the news named as told in ready.news (as a told `~ news` line does), so it is not asked for again; only where a switch made the slice (one that
// never asked for anything has none, and asks only for news of the last two weeks).
function markNews(ctx, read, news) {
    const ready = read('ready');
    if (!ready || !news.length) return;
    const turn = slotValue(ready.now)?.turn;
    const draft = ctx.draft('ready');
    draft.news ??= {};
    for (const { id } of news) if (id && !Object.hasOwn(draft.news, id)) draft.news[id] = { s: 'told', turn: isInt(turn) ? turn : 0 };
}

/** The line: the time that passed from story minute `from` to `to` (on `calendar`, makeCalendar's), then two or three things it changed, the person's goal what gives way within `max` characters. */
export function catchUpLine({ from, to, calendar = null, person = null, news = [] }, max) {
    const line = goal => [
        `${spanText(calendar, from, to)} Let it show in passing, nothing explained:`,
        [person ? `${person.name} has moved on (their goal, "${goal}", ${HOW[person.how]})` : '', `news of the region${news.length ? ` (${news.join('; ')})` : ''}`,
            'what {{user}} built up in that time, only as the story told it'].filter(Boolean).join('; '),
    ].join(' ').concat('.');
    return person ? fitted(line, person.goal, max) : line('');
}

/**
 * The catch-up for the reply at `at`: null for a step without `catchup: 1` or a jump (`jump`: the story minutes the reply just before moved the clock,
 * null when unknown) under a month,
 * else `{ line, mark() }`. `tell`: whether the reply may be told it (no fight, no quiet scene; else `line` is '' and only the notebook is marked); `clock`:
 * the story minute now; `max`: the line's room.
 */
export function catchUp({ ctx, query, payload, at, clock, jump, tell, max }) {
    if (payload?.catchup !== 1 || !isInt(clock) || !isInt(jump) || jump < MONTH_MINUTES) return null;
    const read = name => { try { return ctx.read(name) ?? undefined; } catch { return undefined; } };
    const now = slotValue(read('ready')?.now);
    const book = read('notebook');
    // (the Director's count for this very reply, when its step ran for it; a notebook with no made-up secret has no wait to end)
    const ripen = now?.at === at && isInt(now.turn) && Object.keys(book?.made ?? {}).length > 0 ? () => { ctx.draft('notebook').skip = now.turn; } : () => {};
    if (!tell || !query) return { line: '', mark: ripen };
    const person = movedOn(ctx, read, query, clock - jump);
    const news = regionNews(query, clock - jump, clock, read('ready'), at);
    const line = catchUpLine({ from: clock - jump, to: clock, calendar: calendarFrom(query), person, news: news.map(one => one.name) }, max);
    return { line, mark: () => { ripen(); person?.mark(); markNews(ctx, read, news); } };
}
