// Who moved on with their goal when a story day passed, and how it went. Pure: the same seed, day and people give the same answer, whatever order they come in.
//
// * A draw written before `bands` (below): at most one of each group, by days since you last saw them: 1 to 3, 4 to 20, 21 or more (and anyone last seen before the marks begin). In a group the
//   lowest sha256(seed|day|person).
// * Never: someone present, travelling with you, away on an errand of the story's, dead, the reader's own character, left out by the reader, with
//   no goal, with an open agenda (the story moves them itself), never met, or drawn in the last seven story days.
// * How: headway, setback or done, 5/3/2 in ten; 4/2/4 in the last group. A goal done is not drawn again until it changes.
// * `bands` (a draw made since, owner 21 Dec: picks spread over time): the groups are seen 1 to 7 story days ago, 8 to 30, more than 30 (and anyone last
//   seen before the marks can tell, ages.js), and an empty group's pick goes to the next that has someone left (older first, then the nearest younger:
//   long ago falls back to the middle, then to recent), so three are drawn while three may be; never someone who cannot talk yet (../can-talk.js:
//   when you meet again they show how it went). The odds are the person's own group's.

import { sha256 } from '../../world/hash.js';
import { agoByTurn } from './ages.js';
import { LIMITS, goalKey } from './domain.js';

const REST_DAYS = 7;
const GROUPS = [days => days >= 1 && days <= 3, days => days >= 4 && days <= 20, days => days >= 21];
const ODDS = [[5, 8], [5, 8], [4, 6]];   // (in ten: headway below the first, a setback below the second, else done)
const LONG_AGO = Infinity;
const BANDS = [days => days >= 1 && days <= 7, days => days >= 8 && days <= 30, days => days > 30];
const FALLBACK = [[0, 1, 2], [1, 2, 0], [2, 1, 0]];   // (for each group's pick, the groups it is taken from, in turn)

/** The story days since the reply `turn` (NPC State's count) at `day`, by `marks` ([[turn, day]], oldest first); Infinity before the first mark. */
export function daysSince(turn, marks, day) {
    const mark = marks.findLast(([from]) => from <= turn);
    return mark ? day - mark[1] : LONG_AGO;
}

const barred = person => person.present || person.withYou || person.away || person.dead || person.player || person.leaveOut || person.agenda || !person.seenTurn || !goalKey(person.goal);

// How it went for `one`, of the group `n`.
const drawnRow = (one, n) => {
    const ten = Number.parseInt(one.hash.slice(-8), 16) % 10;
    return { person: one.person, goal: goalKey(one.goal), how: ten < ODDS[n][0] ? 'headway' : ten < ODDS[n][1] ? 'setback' : 'done' };
};

/** The group of someone last seen at the reply `turn` (NPC State's count), on `day`, by `marks` (lives.now.marks), for a draw with `bands`: 0 seen 1 to 7
 * story days ago, 1 seen 8 to 30, 2 more than 30 or before the marks can tell; -1 seen this very day. */
export function bandOf(turn, marks, day) {
    const ago = agoByTurn(turn, marks, day);
    return BANDS.findIndex(inBand => inBand(ago.exact ? ago.days : LONG_AGO));
}

// The draw with `bands`: one a group, an empty group's pick taken from the next one with someone left.
function spread(free, now, day) {
    const banded = free.map(person => ({ ...person, band: bandOf(person.seenTurn, now.marks, day) })).filter(person => person.band >= 0);
    const taken = new Set();
    return FALLBACK.flatMap(order => {
        const one = order.map(band => banded.find(person => person.band === band && !taken.has(person.person))).find(Boolean);
        if (!one) return [];
        taken.add(one.person);
        return [drawnRow(one, one.band)];
    });
}

/**
 * `people`: [{ person, goal, seenTurn, present, withYou, away, dead, player, leaveOut, agenda, talks }]; `lives`: readLives(); `day`: the new story day;
 * `bands`: the draw's spread over time (see above; `talks: false` is left out) → [{ person, goal (its key), how }], at most three.
 */
export function movedOn({ people, lives, day, bands = false }) {
    const { now, rows } = lives;
    const drawn = new Map(rows.map(row => [row.person, row]));
    const free = people.filter(person => {
        const last = drawn.get(person.person);
        return !barred(person) && !(bands && person.talks === false) && !(last && (day - last.day < REST_DAYS || (last.how === 'done' && last.goal === goalKey(person.goal))));
    }).map(person => ({ ...person, days: daysSince(person.seenTurn, now.marks, day), hash: sha256(`${now.seed}|${day}|${person.person}`) })).sort((a, b) => (a.hash < b.hash ? -1 : 1));
    if (bands) return spread(free, now, day);
    return GROUPS.flatMap((inGroup, n) => {
        const one = free.find(person => inGroup(person.days));
        return one ? [drawnRow(one, n)] : [];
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
