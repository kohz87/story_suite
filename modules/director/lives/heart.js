// A change of heart (a beat of the world pulse): one person the lives draw drew, whose goal has stood ten story days or more, lets it go for a reason from
// inside: wants of their own, someone they are tied to, or the setback they met. The narrator writes the new goal as a change line; nothing here changes it.
// How long a goal has stood is read from the draw's own rows (the day a row of that goal was first drawn), never guessed. One whose goal is reached is not asked
// (its news asks for the next goal already), nor one whose news is not told yet (a new goal would take it away). Told once for each goal.

import { beatKey } from './beats-marks.js';
import { heartLine } from './beats-lines.js';
import { goalKey } from './domain.js';

const STOOD_DAYS = 10;

/** The beat for this reply, `{ kind, line, mark() }` or null. `view`: beatView(). `max`: the line's room. */
export function changeOfHeart(view, kind, max) {
    if (!view) return null;
    const { npcs, lives, day } = view;
    // (a person has one row at a time: a draw drops the one before)
    const held = lives.rows.filter(row => row.how !== 'done' && Object.hasOwn(lives.told, row.key) && day - (row.since ?? row.day) >= STOOD_DAYS && view.shown(row.person) && goalKey(npcs[row.person].goal) === row.goal)
        .map(row => ({ row, key: beatKey('h', row.person, row.goal) }))
        .filter(one => !view.told(one.key));
    const first = view.inOrder(held, one => one.row.person)[0];
    if (!first) return null;
    const { person } = first.row;
    const tied = [...view.tiedTo(person)].filter(id => id !== person && view.shown(id)).sort();
    const whys = ['wants', ...(tied.length ? ['tie'] : []), ...(first.row.how === 'setback' ? ['lived'] : [])];
    const n = Number.parseInt(first.hash.slice(-4), 16);
    const why = whys[n % whys.length];
    const other = why === 'tie' ? view.name(tied[n % tied.length]) : '';
    return view.word(kind, first.key, heartLine({ name: view.name(person), goal: npcs[person].goal, why, other, present: view.byId.get(person)?.present === true }, max));
}
