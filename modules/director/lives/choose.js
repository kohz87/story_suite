// Who moved on with their goal when a story day passed, and how it went. Pure: the same seed, day and people give the same answer, whatever order they come in.
//
// * At most one of each group, by days since you last saw them: 1 to 3, 4 to 20, 21 or more (and anyone last seen before the marks begin). In a group the
//   lowest sha256(seed|day|person).
// * Never: someone present, travelling with you, away on an errand of the story's, dead, the reader's own character, left out by the reader, with
//   no goal, with an open agenda (the story moves them itself), never met, or drawn in the last seven story days.
// * How: headway, setback or done, 5/3/2 in ten; 4/2/4 in the last group. A goal done is not drawn again until it changes.

import { sha256 } from '../../world/hash.js';
import { LIMITS, goalKey } from './domain.js';

const REST_DAYS = 7;
const GROUPS = [days => days >= 1 && days <= 3, days => days >= 4 && days <= 20, days => days >= 21];
const ODDS = [[5, 8], [5, 8], [4, 6]];   // (in ten: headway below the first, a setback below the second, else done)
const LONG_AGO = Infinity;

/** The story days since the reply `turn` (NPC State's count) at `day`, by `marks` ([[turn, day]], oldest first); Infinity before the first mark. */
export function daysSince(turn, marks, day) {
    const mark = marks.findLast(([from]) => from <= turn);
    return mark ? day - mark[1] : LONG_AGO;
}

const barred = person => person.present || person.withYou || person.away || person.dead || person.player || person.leaveOut || person.agenda || !person.seenTurn || !goalKey(person.goal);

/**
 * `people`: [{ person, goal, seenTurn, present, withYou, away, dead, player, leaveOut, agenda }]; `lives`: readLives(); `day`: the new story day
 * → [{ person, goal (its key), how }], at most three.
 */
export function movedOn({ people, lives, day }) {
    const { now, rows } = lives;
    const drawn = new Map(rows.map(row => [row.person, row]));
    const free = people.filter(person => {
        const last = drawn.get(person.person);
        return !barred(person) && !(last && (day - last.day < REST_DAYS || (last.how === 'done' && last.goal === goalKey(person.goal))));
    }).map(person => ({ ...person, days: daysSince(person.seenTurn, now.marks, day), hash: sha256(`${now.seed}|${day}|${person.person}`) })).sort((a, b) => (a.hash < b.hash ? -1 : 1));
    return GROUPS.flatMap((inGroup, n) => {
        const one = free.find(person => inGroup(person.days));
        if (!one) return [];
        const ten = Number.parseInt(one.hash.slice(-8), 16) % 10;
        return [{ person: one.person, goal: goalKey(one.goal), how: ten < ODDS[n][0] ? 'headway' : ten < ODDS[n][1] ? 'setback' : 'done' }];
    });
}

/**
 * The keys of the rows that go at a draw on `day` which adds `added` (movedOn): one of a day that has not come (the clock went back), another row of someone drawn now, one older than 60 days, a told one past its
 * seven days' rest (kept while it says a goal still held is done), and the oldest over the room. `goalOf(person)`: their goal's key now.
 */
export function rowsToDrop({ lives, added, day, goalOf }) {
    const { rows, told } = lives;
    const again = new Set(added.map(row => row.person));
    const over = row => again.has(row.person) || row.day > day || day - row.day > LIMITS.days
        || (Object.hasOwn(told, row.key) && day - row.day >= REST_DAYS && !(row.how === 'done' && row.goal === goalOf(row.person)));
    const kept = rows.filter(row => !over(row));
    const room = Math.max(0, kept.length + added.length - LIMITS.rows);
    return [...rows.filter(over), ...kept.slice(0, room)].map(row => row.key);
}
