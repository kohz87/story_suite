// The receipt data a time line adds (modules/time/tracker/not-used-time.js): the not-used record with its reason, and the words of a read line that were passed over.

import { test } from 'node:test';
import assert from 'node:assert/strict';

import { PRESETS, makeCalendar } from '../../../../modules/time/calendar.js';
import { timeNotUsedData, unreadReason } from '../../../../modules/time/tracker/not-used-time.js';

const calendar = makeCalendar(PRESETS.gregorian);
const at = (year, month, day, minutes = 0) => calendar.toAbs({ year, month: month - 1, day, minutes });

test('a line that was cut, not used or read in part keeps its line and why; nothing to say: an empty object', () => {
    const notUsed = { line: '~ time June 3', reason: 'The clock never goes back.' };
    assert.deepEqual(timeNotUsedData(notUsed), { notUsed });
    assert.deepEqual(timeNotUsedData({ ...notUsed, refused: true }), { notUsed, lineRefused: true });
    assert.deepEqual(timeNotUsedData({ line: '~ 3 pm' }), {});
});

test('the words a read line passed over are named; weekdays beside a date, parts of the day beside a time and filler are not', () => {
    const reason = words => unreadReason(calendar, words, calendar.parse(words, { reference: at(2023, 6, 5) }));
    assert.equal(reason('+3 eons at 6 pm'), '"+3 eons" was not read; the time was read from "6 pm" alone.');
    assert.equal(reason('July 3, 2023, Tuesday, 6 pm'), '"6 pm" was not read; the time was read from "July 3, 2023" alone.', 'a time the date reader did not join');
    for (const words of ['Tuesday, June 6, 2023, 6 pm', 'the 6th of June, at dusk', 'later that evening', '6:15 am in the morning', '**Tue, June 6** at 6 pm', '<June 6, 2023, 01:30 pm>']) assert.equal(reason(words), '', words);
    assert.equal(unreadReason(calendar, 'tomorrow at 8 am', calendar.parse('tomorrow at 8 am', { reference: 0 }), { nextDay: true }), '');
    assert.match(unreadReason(calendar, 'day after tomorrow at 8 am', calendar.parse('day after tomorrow at 8 am', { reference: 0 }), { nextDay: true }), /^"after tomorrow" was not read/);
    assert.match(unreadReason(calendar, 'tomorrow at 8 am', calendar.parse('tomorrow at 8 am', { reference: 0 })), /^"tomorrow" was not read/);
    assert.equal(unreadReason(calendar, 'anything', null), '');
});

test('parts of the day are named when no time of day was read, and a clock time is quoted whole', () => {
    const reason = words => unreadReason(calendar, words, calendar.parse(words, { reference: at(2023, 6, 5) }));
    assert.equal(reason('July 2, 2023, late evening'), '"late evening" was not read; the time was read from "July 2, 2023" alone.');
    assert.equal(reason('July 2, 2023 (Tuesday), 9:00 AM'), '"9:00 AM" was not read; the time was read from "July 2, 2023" alone.');
    const landed = at(2023, 6, 6, 1080);   // a Tuesday
    const bare = words => unreadReason(calendar, words, calendar.parse(words, { reference: landed }), { landed });
    assert.equal(bare('Tuesday 6 pm'), '', 'the line landed on the day it names');
    assert.equal(bare('Tue, 6 pm'), '');
    assert.match(bare('Friday 6 pm'), /^"Friday" was not read/, 'another day was passed over');
});
