import test from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom } from '../../helpers/ui-fake-dom.js';
import { monthRows } from '../../../ui/game/calendar/month-rows.js';
import { buildMonthGrid } from '../../../ui/game/calendar/month-grid.js';
import { comingUpList, dayRecord } from '../../../ui/game/calendar/agenda.js';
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

test('Set date and time sends the picked day on the story\'s own calendar as the director.clock command', async () => {
  installFakeDom();
  const sent = [];
  const control = buildSetDate({ months: MONTHS, now: NOW, command: (name, payload) => { sent.push([name, payload]); return { ok: true }; } });
  const open = control.querySelector('.gset-open');
  const form = control.querySelector('.gsetdate-form');
  assert.equal(form.hasAttribute('hidden'), true);
  open.click();
  assert.equal(form.hasAttribute('hidden'), false);
  const [day, , time] = form.querySelectorAll('input');
  assert.equal(time.value, '09:05');
  day.value = '12';
  time.value = '18:30';
  form.querySelector('[data-act="set-date-save"]').click();
  await tick();
  assert.equal(SET_DATE_COMMAND, 'director.clock');
  assert.deepEqual(sent, [['director.clock', { year: 611, month: 2, day: 12, minutes: 1110 }]]);
  assert.equal(form.hasAttribute('hidden'), true);
});

test('Set date refuses a day the month does not have and shows why the engine refused', async () => {
  installFakeDom();
  const sent = [];
  const control = buildSetDate({ months: MONTHS, now: NOW, command: (name, payload) => { sent.push(payload); return { ok: false, message: 'No story clock yet.' }; } });
  control.querySelector('.gset-open').click();
  const [day] = control.querySelectorAll('input');
  const save = control.querySelector('[data-act="set-date-save"]');
  day.value = '29';
  save.click();
  await tick();
  assert.equal(sent.length, 0);
  assert.equal(control.querySelector('[role="status"]').textContent, 'That month has days 1 to 28.');
  day.value = '28';
  save.click();
  await tick();
  assert.equal(control.querySelector('[role="status"]').textContent, 'No story clock yet.');
});

test('the calendar model comes from the journal and the clock, and is null without a calendar', () => {
  const journal = {
    calendar: { months: [{ name: 'Goldwane', length: 30, firstWeekday: 2, year: 611 }], weekdays: [{ short: 'M' }, { short: 'T' }], era: 'CY', today: { month: 0, day: 5 } },
    days: [{ month: 0, day: 5, happened: ['Signed on'], quests: { taken: ['The escort'], done: [] } }],
    upcoming: [{ month: 0, day: 9, date: 'Goldwane 9', name: 'Muster' }],
  };
  const model = calendarModel(journal, { parts: { year: 611, month: 1, day: 5, minutes: 600 } });
  assert.deepEqual(model.records['0-5'].map(l => l.text), ['Signed on', 'Took: The escort']);
  assert.deepEqual(model.events, [{ month: 0, day: 9, date: 'Goldwane 9', text: 'Muster' }]);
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
  assert.match(page.textContent, /1 October, today/);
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
