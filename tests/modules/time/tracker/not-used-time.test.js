// The receipt data a time line adds (modules/time/tracker/not-used-time.js): the not-used record with its reason, the moved entry,
// the Changes line, and the words of a read line that were passed over.

import { test } from 'node:test';
import assert from 'node:assert/strict';

import { PRESETS, makeCalendar } from '../../../../modules/time/calendar.js';
import { timeNotUsedData, unreadReason } from '../../../../modules/time/tracker/not-used-time.js';

const calendar = makeCalendar(PRESETS.gregorian);
const at = (year, month, day, minutes = 0) => calendar.toAbs({ year, month: month - 1, day, minutes });

test('a line that was cut says why, and a stretch that moved the date says by how much', () => {
    const from = at(2023, 6, 5, 600);
    const to = at(2023, 7, 5, 600);
    assert.deepEqual(timeNotUsedData({ calendar, line: '! time +30d', reason: '"+453d" moves the story time more than 30 days at once; it moved 30 days.', from, to }), {
        notUsed: { line: '! time +30d', reason: '"+453d" moves the story time more than 30 days at once; it moved 30 days.' },
        moved: { days: 30, text: 'moved 30 days: June 5, 2023, 10:00 am → July 5, 2023, 10:00 am' },
        card: { line: 'moved 30 days: June 5, 2023, 10:00 am → July 5, 2023, 10:00 am', detail: '"+453d" moves the story time more than 30 days at once; it moved 30 days.' },
    });
});

test('no reason: only the moved entry; nothing to say: an empty object', () => {
    const from = at(2023, 6, 5, 600);
    const text = 'moved 1 day: June 5, 2023, 10:00 am → June 6, 2023, 10:00 am';
    assert.deepEqual(timeNotUsedData({ calendar, line: '! time +1d', from, to: from + 1440 }), { moved: { days: 1, text }, card: { line: text } });
    const notUsed = { line: '~ time June 3', reason: 'The clock never goes back.' };
    assert.deepEqual(timeNotUsedData({ calendar, ...notUsed, refused: true }), { notUsed, card: { line: notUsed.line, detail: notUsed.reason, refused: true } });
    assert.deepEqual(timeNotUsedData({ calendar, ...notUsed }), { notUsed, card: { line: notUsed.line, detail: notUsed.reason } }, 'a line read in part was applied');
    assert.deepEqual(timeNotUsedData({ calendar, line: '~ 3 pm', from, to: from }), {});
});

test('the words a read line passed over are named; weekdays, parts of the day and filler are not', () => {
    const reason = words => unreadReason(calendar, words, calendar.parse(words, { reference: at(2023, 6, 5) }));
    assert.equal(reason('+3 eons at 6 pm'), '"+3 eons" was not read; the time was read from "6 pm" alone.');
    assert.equal(reason('July 3, 2023, Tuesday, 6 pm'), '"6 pm" was not read; the time was read from "July 3, 2023" alone.', 'a time the date reader did not join');
    for (const words of ['Tuesday, June 6, 2023, 6 pm', 'the 6th of June, at dusk', 'later that evening', '6:15 am in the morning', '**Tue, June 6** at 6 pm', '<June 6, 2023, 01:30 pm>']) assert.equal(reason(words), '', words);
    assert.equal(unreadReason(calendar, 'tomorrow at 8 am', calendar.parse('tomorrow at 8 am', { reference: 0 }), true), '');
    assert.match(unreadReason(calendar, 'tomorrow at 8 am', calendar.parse('tomorrow at 8 am', { reference: 0 })), /^"tomorrow" was not read/);
    assert.equal(unreadReason(calendar, 'anything', null), '');
});
