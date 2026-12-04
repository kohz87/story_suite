import test from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom } from '../../helpers/ui-fake-dom.js';
import { monthRows } from '../../../ui/game/calendar/month-rows.js';
import { buildMonthGrid } from '../../../ui/game/calendar/month-grid.js';
import { comingUpList, dayRecord } from '../../../ui/game/calendar/agenda.js';
import { activeEditWindow, assertInEditWindow, editWindowButton } from '../helpers/edit-window.js';
import { SET_DATE_COMMAND, buildSetDate } from '../../../ui/game/calendar/set-date.js';
import { buildCalendarPage } from '../../../ui/game/calendar/calendar-page.js';
import { calendarModel } from '../../../ui/select/game-calendar.js';
import { buildGame } from '../../../ui/fixtures/game.js';

const tick = () => new Promise(resolve => { setImmediate(resolve); });

test('monthRows lays days out in weeks, starting on the given column, with the calendar\'s own week length', () => {
  const rows = monthRows(2, 30);
  assert.equal(rows.length, 5);
  assert.deepEqual(rows[0], [null, null, 1, 2, 3, 4, 5]);
  assert.ok(rows.every(week => week.length === 7));
  assert.ok(monthRows(4, 30, 10).every(week => week.length === 10));
  assert.equal(monthRows(0, 28).length, 4);
  assert.throws(() => monthRows(0, 0), RangeError);
});

test('the month grid draws a button per day, the neighbours faint, marks today and event days, and picks a day', () => {
  installFakeDom();
  const picked = [];
  const grid = buildMonthGrid({ firstWeekday: 2, days: 10, daysBefore: 30, today: 4, marks: [4, 7, 99], picked: 7 }, { onPick: d => picked.push(d) });
  const days = grid.querySelectorAll('.gcal-day');
  assert.equal(days.length, 10);
  assert.deepEqual(grid.querySelectorAll('.gcal-gap').map(g => g.textContent), ['29', '30', '1', '2']);
  assert.equal(grid.querySelector('.gcal-day.today').dataset.day, '4');
  assert.equal(grid.querySelector('.gcal-day.picked').getAttribute('aria-pressed'), 'true');
  assert.equal(grid.querySelectorAll('.gcal-day.event').length, 2);
  days[6].click();
  assert.deepEqual(picked, [7]);
});

test('Coming up and a day\'s record say what is empty, and list what is there', () => {
  installFakeDom();
  assert.equal(comingUpList([]).textContent, 'Nothing is due in the coming days.');
  assert.equal(comingUpList([{ date: '2 Oct', text: 'Escort leaves' }]).querySelector('.gline').textContent, 'Escort leaves2 Oct');
  assert.equal(dayRecord([]).dataset.record, 'none');
  assert.equal(dayRecord([{ time: '11:40', text: 'Registered' }]).querySelector('.gside-note').textContent, '11:40');
});

const MONTHS = [{ name: 'Goldwane', length: 30 }, { name: 'Reaping', length: 28 }];
const NOW = { year: 611, month: 2, day: 5, minutes: 9 * 60 + 5 };

test('Set date and time opens in the edit window and sends the picked day on the story\'s own calendar as the director.clock command', async () => {
  installFakeDom();
  const sent = [];
  const control = buildSetDate({ months: MONTHS, now: NOW, command: (name, payload) => { sent.push([name, payload]); return { ok: true }; } });
  assert.equal(activeEditWindow(), null);
  control.querySelector('.gset-open').click();
  const [day, , time] = activeEditWindow().querySelectorAll('input');
  assertInEditWindow(day);
  assert.equal(time.value, '09:05');
  day.value = '12';
  time.value = '18:30';
  editWindowButton('save').click();
  await tick();
  assert.equal(SET_DATE_COMMAND, 'director.clock');
  assert.deepEqual(sent, [['director.clock', { year: 611, month: 2, day: 12, minutes: 1110 }]]);
  assert.equal(activeEditWindow(), null);
});

test('Cancel and Escape send nothing; Set date refuses a day the month does not have and shows why the engine refused', async () => {
  installFakeDom();
  const sent = [];
  const control = buildSetDate({ months: MONTHS, now: NOW, command: (name, payload) => { sent.push(payload); return { ok: false, message: 'No story clock yet.' }; } });
  control.querySelector('.gset-open').click();
  editWindowButton('cancel').click();
  assert.equal(activeEditWindow(), null);
  control.querySelector('.gset-open').click();
  const [day] = activeEditWindow().querySelectorAll('input');
  day.value = '29';
  editWindowButton('save').click();
  await tick();
  assert.equal(sent.length, 0);
  assert.equal(activeEditWindow().querySelector('.ew-err').textContent, 'That month has days 1 to 28.');
  day.value = '28';
  editWindowButton('save').click();
  await tick();
  assert.equal(activeEditWindow().querySelector('.ew-err').textContent, 'No story clock yet.');
  assert.equal(sent.length, 1);
});

test('the calendar model comes from the journal and the clock, and is null without a calendar', () => {
  const journal = {
    calendar: { months: [{ name: 'Goldwane', length: 30, firstWeekday: 2, year: 611 }], weekdays: [{ short: 'M' }, { short: 'T' }], era: 'CY', today: { month: 0, day: 5 } },
    days: [{ month: 0, day: 5, happened: ['Signed on'], quests: { taken: ['The escort'], done: [] } }],
    upcoming: [{ month: 0, day: 9, date: 'Goldwane 9', name: 'Muster' }],
  };
  const model = calendarModel(journal, { parts: { year: 611, month: 1, day: 5, minutes: 600 } });
  assert.deepEqual(model.records['0-5'].map(l => l.text), ['Signed on', 'Took: The escort']);
  assert.deepEqual(model.events, [{ year: 611, month: 0, day: 9, date: 'Goldwane 9', text: 'Muster' }]);
  assert.deepEqual(model.now, { year: 611, month: 1, day: 5, minutes: 600 });
  assert.equal(calendarModel({}, null), null);
});

test('the Calendar page: month heading, grid, Coming up and today\'s record; ‹ › and Year change the month shown', () => {
  installFakeDom();
  const memo = {};
  const page = buildCalendarPage(buildGame().calendar, { memo });
  assert.equal(page.querySelector('.gh').textContent, 'October 611');
  assert.equal(page.querySelectorAll('.gcal-day').length, 31);
  assert.equal(page.querySelector('[data-list="coming-up"]').querySelectorAll('.gline').length, 4);
  assert.match(page.textContent, /1 Oct, today/);
  assert.ok(page.querySelector('[data-control="set-date"]'));
  page.querySelector('[data-step="1"]').click();
  assert.equal(page.querySelector('.gh').textContent, 'November 611');
  assert.doesNotMatch(page.textContent, /today/);
  page.querySelector('[data-view="year"]').click();
  page.querySelectorAll('.gyear-month')[0].click();
  assert.equal(page.querySelector('.gh').textContent, 'January 611');
  assert.equal(memo.month, 0);
});

test('with no calendar the page says when it opens', () => {
  installFakeDom();
  assert.match(buildCalendarPage(null).textContent, /when the story has a date/);
});

const YEARS = {
  calendar: { months: [{ name: 'October', length: 31, firstWeekday: 2, year: 611 }, { name: 'November', length: 30, firstWeekday: 5, year: 611 }, { name: 'December', length: 31, firstWeekday: 0, year: 611 }], weekdays: [], era: '', today: { month: 0, day: 1 } },
  // (the Journal's days run newest first)
  days: [
    { month: 0, day: 1, date: 'October 1, 611', happened: ['611: Signed on'] },
    { month: 0, day: 1, date: 'CY 610, October 1', happened: ['610: Left home'] },
    { month: 1, day: 3, date: 'November 3, 610', happened: ['610: First snow'] },
  ],
  upcoming: [
    { month: 1, day: 14, date: 'November 14, 612', name: 'Hatch day', group: 'later' },
    { month: 1, day: 20, date: 'November 20, 611', name: 'Muster', group: 'later' },
  ],
};

test('another year\'s record never stands in for this year\'s: records and marks are the shown year\'s', () => {
  installFakeDom();
  const model = calendarModel(YEARS, { parts: { year: 611, month: 1, day: 1, minutes: 0 } });
  assert.deepEqual(model.records, { '0-1': [{ time: '', text: '611: Signed on' }] });
  assert.deepEqual(model.events.map(e => e.year), [612, 611]);
  const page = buildCalendarPage(model, { memo: {} });
  assert.match(page.querySelector('[data-record="day"]').textContent, /611: Signed on/);
  assert.equal(page.querySelector('[data-record="day"] .gside-note'), null, 'no empty time column');
  page.querySelector('[data-step="1"]').click();
  assert.deepEqual(page.querySelectorAll('.gcal-day.event').map(d => d.dataset.day), ['20'], 'next year\'s hatch day is not marked on this November');
  assert.equal(page.querySelector('[data-list="coming-up"]').querySelectorAll('.gline').length, 2, 'Coming up still lists both');
});

test('the month arrows stop at the ends of the year shown', () => {
  installFakeDom();
  const memo = {};
  const page = buildCalendarPage(calendarModel(YEARS, { parts: { year: 611, month: 1, day: 1, minutes: 0 } }), { memo });
  const arrow = by => page.querySelector(`[data-step="${by}"]`);
  assert.equal(arrow(-1).hasAttribute('disabled'), true);
  arrow(1).click();
  arrow(1).click();
  assert.equal(page.querySelector('.gh').textContent, 'December 611');
  assert.equal(arrow(1).hasAttribute('disabled'), true);
  arrow(1).click();
  assert.equal(memo.month, 2);
});

test('a coming date that names no year is next year\'s when it is behind today', () => {
  const journal = { ...YEARS, calendar: { ...YEARS.calendar, today: { month: 1, day: 10 } }, days: [], upcoming: [
    { month: 0, day: 4, date: 'October 4', name: 'a', group: 'later' }, { month: 2, day: 4, date: 'December 4', name: 'b', group: 'later' }, { month: 1, day: 2, date: 'November 2', name: 'c', group: 'late' },
  ] };
  assert.deepEqual(calendarModel(journal, { parts: { year: 611, month: 2, day: 10, minutes: 0 } }).events.map(e => e.year), [612, 611, 611]);
});

test('a day\'s record also lists that day\'s world lines and the news that ended on it, once each', () => {
  const journal = {
    calendar: { months: [{ name: 'Goldwane', length: 30, firstWeekday: 0, year: 611 }], weekdays: [], era: 'CY', today: { month: 0, day: 5 } },
    days: [{ month: 0, day: 5, happened: ['Signed on'], world: ['Raids on the frontier road', 'Signed on'] }],
    news: [
      { id: 'a', title: 'Raids on the frontier road', state: 'resolved', updatedText: 'Goldwane 5, 611' },
      { id: 'b', title: 'Toll keeper killed', state: 'resolved', updatedText: 'Goldwane 3, 611' },
      { id: 'c', title: 'Fair', state: 'ongoing', updatedText: 'Goldwane 3, 611' },
    ],
  };
  const model = calendarModel(journal, null);
  assert.deepEqual(model.records['0-5'].map(l => l.text), ['Signed on', 'Raids on the frontier road']);
  assert.deepEqual(model.records['0-3'].map(l => l.text), ['Toll keeper killed']);
});
