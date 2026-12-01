// The moved-days entry (modules/time/tracker/moved-days.js): whole days across a day boundary, the plain text, and no entry when the
// date did not move forward.

import { test } from 'node:test';
import assert from 'node:assert/strict';

import { PRESETS, makeCalendar } from '../../../../modules/time/calendar.js';
import { movedNote } from '../../../../modules/time/tracker/moved-days.js';

const calendar = makeCalendar(PRESETS.gregorian);
const at = (year, month, day, minutes = 0) => calendar.toAbs({ year, month: month - 1, day, minutes });

test('a move across days gives the whole days and the two dates as the hero writes them', () => {
    const from = at(2023, 6, 5, 18 * 60 + 30);
    const to = at(2024, 6, 5, 6 * 60 + 15);
    assert.deepEqual(movedNote(calendar, from, to), { days: 366, text: 'moved 366 days: June 5, 2023, 6:30 pm → June 5, 2024, 6:15 am' });
});

test('one day is singular; a move that ends at midnight counts the day it ends on', () => {
    assert.deepEqual(movedNote(calendar, at(2023, 6, 5, 23 * 60), at(2023, 6, 6, 60)), { days: 1, text: 'moved 1 day: June 5, 2023, 11:00 pm → June 6, 2023, 1:00 am' });
    assert.equal(movedNote(calendar, at(2023, 6, 5, 60), at(2023, 6, 6, 0)).days, 1);
    assert.equal(movedNote(calendar, at(2023, 6, 5, 0), at(2023, 6, 5, 1439)), null, 'the same day');
});

test('no entry when the date did not move forward, or a time is missing', () => {
    const day = at(2023, 6, 5, 600);
    assert.equal(movedNote(calendar, day, day), null);
    assert.equal(movedNote(calendar, day + 1440, day), null, 'a move back');
    assert.equal(movedNote(calendar, null, day), null);
    assert.equal(movedNote(calendar, day, undefined), null);
    assert.equal(movedNote(calendar, 1.5, day), null);
});
