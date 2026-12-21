// What the world pulse tells of background lives, in the place of a roll (world/pulse/effects-parts/word.js asks): someone here again after the world moved on
// for them, or word of someone absent through a person here who has a tie to them. Each row is told once; one whose goal has changed since is never told.

import { cutPoints, flat } from '../../time/tracker/scene.js';
import { goalKey, readLives } from './domain.js';
import { canTalk } from '../can-talk.js';

const DAY = 1440;
const GOAL_CHARS = 90;
const WORD_DAYS = 3;          // (word travels: an absent person's news is at least this old)
const HOW = Object.freeze({ headway: 'has come closer', setback: 'has met a setback', done: 'is reached' });
const ABSENT = new Set(['setback', 'done']);

/** `line(words)` whole within `max` characters: the quoted words (a goal, a memory) are what gives way. */
export function fitted(line, goal, max) {
    const words = flat(goal).replace(/"/g, "'").replace(/[\s.,;:!]+$/, '');
    const whole = cutPoints(words, GOAL_CHARS);
    const over = line(whole).length - max;
    return over > 0 ? line(cutPoints(words, Math.max(12, whole.length - over))) : line(whole);
}

/** The line for someone here again. */
export const hereLine = ({ name, goal, how }, max) => fitted(words => `${name}, now here, has been busy since you last saw them. Their goal, "${words}", ${HOW[how]}. Show it in passing, in one thing they say, carry or do; nobody explains it at length.${how === 'done' ? ' Then write their next goal as a change line.' : ''}`, goal, max);

/** The line for word of someone absent, told by `teller`. */
export const absentLine = ({ name, goal, how, teller }, max) => fitted(words => `${teller} has had word of ${name}, who is not here. ${name}'s goal, "${words}", ${HOW[how]}. ${teller} mentions it in one line; ${name} does not appear.`, goal, max);

/** The word for this reply: `{ kind, line, mark() }` or null. `clock`: the story minutes; `payload.lives`: 1 while the switch is on. */
export function personNews({ ctx, query, payload, clock, kind, max }) {
    if (payload?.lives !== 1 || !query) return null;
    const read = name => { try { return ctx.read(name) ?? {}; } catch { return {}; } };
    const { rows, told } = readLives(read('lives'));
    const { npcs = {}, turn = 0 } = read('people');
    const open = rows.filter(row => !Object.hasOwn(told, row.key) && npcs[row.person] && npcs[row.person].leaveOut !== true && goalKey(npcs[row.person].goal) === row.goal).reverse();
    if (!open.length) return null;
    const people = new Map((query('people.list', {}) ?? []).filter(row => row.lifeState !== 'deceased').map(row => [row.id, row]));
    const word = (row, line, extra = {}) => ({ kind, line: line({ name: cutPoints(people.get(row.person).name, 40), goal: npcs[row.person].goal, how: row.how, ...extra }, max), mark: () => { (ctx.draft('lives').told ??= {})[row.key] = turn + 1; } });
    const back = open.find(row => people.get(row.person)?.present);
    if (back) return word(back, hereLine);
    const old = open.filter(row => ABSENT.has(row.how) && people.has(row.person) && Number.isSafeInteger(clock) && Math.floor(clock / DAY) - row.day >= WORD_DAYS);
    if (!old.length) return null;
    const ties = query('people.ties', {}) ?? [];
    for (const row of old) {
        const others = new Set(ties.flatMap(({ aId, bId }) => (aId === row.person ? [bId] : bId === row.person ? [aId] : [])));
        // (`talk: 1`, a reply written since: a teller can talk, ../can-talk.js)
        const teller = [...people.values()].find(person => person.present && others.has(person.id) && (payload.talk !== 1 || canTalk(npcs[person.id])));
        if (teller) return word(row, absentLine, { teller: cutPoints(teller.name, 40) });
    }
    return null;
}
