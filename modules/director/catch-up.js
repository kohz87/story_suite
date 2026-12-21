// The catch-up after a long skip (owner 21 Dec): when the story clock went on a month or more since the world pulse's last reply, that reply is told once,
// in the pulse's place, to let the time show in passing: someone you know who moved on (a row the background lives drew in the skip, lives/), news of the
// region that reached here in it (the world's own happenings, world.heardHere: its daily step already stepped every day of the skip, on the reply that
// moved the clock), and what {{user}} built up in that time, only as the story told it. Asked by the pulse (world/pulse/effects-parts/command.js) for a step
// that carries `catchup: 1` (every one written since); nothing for a shorter jump. It also writes the notebook's `skip` (the Director's count now), so a
// made-up secret's clue wait counts the skip (notebook/clues.js). Chosen from the state alone: a swipe or a Re-read tells the same.

import { slotValue } from '../../core/slot.js';
import { cutPoints } from '../time/tracker/scene.js';
import { WORLD_BY } from '../world/chronicle/world-daily/news-entries.js';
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

// "About 3 years have passed", by whole years from a year on, else by months of thirty days.
function spanText(minutes) {
    const days = Math.floor(minutes / DAY);
    const years = Math.floor(days / 365);
    const months = Math.floor(days / 30);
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

// The names of at most two happenings of the world whose news reached here within the skip (`from` to `to`), newest first.
function regionNews(query, from, to) {
    const names = [];
    for (const entry of ask(query, 'world.heardHere', {})) {
        if (!WORLD_BY.test(String(entry?.by ?? '')) || entry.tag !== 'fact' || entry.judge === 'pending') continue;
        const at = entry.news === 'ended' ? entry.endsAt : entry.arrivesAt;
        const name = cutPoints(plainEvent(entry).name, 48);
        if (!isInt(at) || at <= from || at > to || !name || names.includes(name)) continue;
        names.push(name);
        if (names.length === NEWS) break;
    }
    return names;
}

/** The line: the time that passed, then two or three things it changed, the person's goal what gives way within `max` characters. */
export function catchUpLine({ minutes, person = null, news = [] }, max) {
    const line = goal => [
        `${spanText(minutes)} Let it show in passing, nothing explained:`,
        [person ? `${person.name} has moved on (their goal, "${goal}", ${HOW[person.how]})` : '', `news of the region${news.length ? ` (${news.join('; ')})` : ''}`,
            'what {{user}} built up in that time, only as the story told it'].filter(Boolean).join('; '),
    ].join(' ').concat('.');
    return person ? fitted(line, person.goal, max) : line('');
}

/**
 * The catch-up for the reply at `at`: null for a step without `catchup: 1` or a jump (`jump`: story minutes since the pulse's last reply) under a month,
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
    const line = catchUpLine({ minutes: jump, person, news: regionNews(query, clock - jump, clock) }, max);
    return { line, mark: () => { ripen(); person?.mark(); } };
}
