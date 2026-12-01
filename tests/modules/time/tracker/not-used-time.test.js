// The receipt data a time line adds (modules/time/tracker/not-used-time.js): the not-used record with its reason, and the moved entry.

import { test } from 'node:test';
import assert from 'node:assert/strict';

import { PRESETS, makeCalendar } from '../../../../modules/time/calendar.js';
import { timeNotUsedData } from '../../../../modules/time/tracker/not-used-time.js';

const calendar = makeCalendar(PRESETS.gregorian);
const at = (year, month, day, minutes = 0) => calendar.toAbs({ year, month: month - 1, day, minutes });

test('a line that was cut says why, and a stretch that moved the date says by how much', () => {
    const from = at(2023, 6, 5, 600);
    const to = at(2023, 7, 5, 600);
    assert.deepEqual(timeNotUsedData({ calendar, line: '! time +30d', reason: '"+453d" moves the story time more than 30 days at once; it moved 30 days.', from, to }), {
        notUsed: { line: '! time +30d', reason: '"+453d" moves the story time more than 30 days at once; it moved 30 days.' },
        moved: { days: 30, text: 'moved 30 days: June 5, 2023, 10:00 am → July 5, 2023, 10:00 am' },
    });
});

test('no reason: only the moved entry; nothing to say: an empty object', () => {
    const from = at(2023, 6, 5, 600);
    assert.deepEqual(timeNotUsedData({ calendar, line: '! time +1d', from, to: from + 1440 }), { moved: { days: 1, text: 'moved 1 day: June 5, 2023, 10:00 am → June 6, 2023, 10:00 am' } });
    assert.deepEqual(timeNotUsedData({ calendar, line: '~ time June 3', reason: 'The clock never goes back.' }), { notUsed: { line: '~ time June 3', reason: 'The clock never goes back.' } });
    assert.deepEqual(timeNotUsedData({ calendar, line: '~ 3 pm', from, to: from }), {});
});
