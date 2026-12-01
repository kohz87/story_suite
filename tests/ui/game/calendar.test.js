import test from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom } from '../../helpers/ui-fake-dom.js';
import { monthRows } from '../../../ui/game/calendar/month-rows.js';
import { buildMonthGrid } from '../../../ui/game/calendar/month-grid.js';
import { comingUpList, todayRecord } from '../../../ui/game/calendar/agenda.js';
import { SET_DATE_COMMAND, buildSetDate } from '../../../ui/game/calendar/set-date.js';
import { buildCalendarPage } from '../../../ui/game/calendar/calendar-page.js';
import { calendarView } from '../../../ui/select/game-calendar.js';

test('monthRows lays days out in weeks of seven, starting on the given weekday', () => {
  const rows = monthRows(2, 30); // a month that starts on a Wednesday, 30 days
  assert.equal(rows.length, 5);
  assert.deepEqual(rows[0], [null, null, 1, 2, 3, 4, 5]);
  assert.equal(rows.flat().filter(d => d !== null).length, 30);
  assert.ok(rows.every(week => week.length === 7));
});

test('monthRows keeps a 28-day February that starts on Monday in four full weeks', () => {
  const rows = monthRows(0, 28);
  assert.equal(rows.length, 4);
  assert.deepEqual(rows[3], [22, 23, 24, 25, 26, 27, 28]);
});

test('monthRows rejects a month length outside 1 to 31', () => {
  assert.throws(() => monthRows(0, 0), RangeError);
  assert.throws(() => monthRows(0, 32), RangeError);
});

test('the month grid draws a button per day, marks today and the picked day, and picks a day on click', () => {
  installFakeDom();
  const picked = [];
  const grid = buildMonthGrid({ firstWeekday: 0, days: 10, today: 4, marks: { 4: 'rec', 7: 'bad', 99: 'info' }, picked: 7 }, { onPick: d => picked.push(d) });
  const days = grid.querySelectorAll('.gcal-day');
  assert.equal(days.length, 10);
  assert.equal(grid.querySelector('.gcal-day.today').dataset.day, '4');
  assert.equal(grid.querySelector('.gcal-day.picked').getAttribute('aria-pressed'), 'true');
  assert.equal(grid.querySelectorAll('.gcal-dot').length, 2);
  days[6].click();
  assert.deepEqual(picked, [7]);
});

test('comingUpList and todayRecord say what is empty, and list what is there', () => {
  installFakeDom();
  assert.equal(comingUpList([]).textContent, 'Nothing is due in the coming days.');
  const list = comingUpList([{ date: '2 Oct', text: 'Escort leaves' }]);
  assert.equal(list.querySelector('.gevent').textContent, 'Escort leaves2 Oct');
  assert.equal(todayRecord(null).dataset.record, 'none');
  const today = todayRecord({ label: '1 Oct, today', lines: [{ time: '11:40', text: 'Registered' }] });
  assert.equal(today.dataset.record, 'today');
  assert.equal(today.querySelector('.gevent-date').textContent, '11:40');
});

test('Set date and time opens a form and sends the picked date and time as one command', () => {
  installFakeDom();
  const sent = [];
  const control = buildSetDate({ now: { date: '2026-10-01', time: '09:00' }, command: (name, payload) => sent.push([name, payload]) });
  const open = control.querySelector('.gset-open');
  const form = control.querySelector('.gsetdate-form');
  assert.equal(form.getAttribute('hidden'), '');
  open.click();
  assert.equal(form.getAttribute('hidden'), null);
  const [date, time] = form.querySelectorAll('input');
  date.value = '2026-10-02';
  form.querySelector('[data-act="set-date-cancel"]').click();
  assert.equal(sent.length, 0);
  open.click();
  date.value = '2026-10-02';
  time.value = '18:30';
  form.querySelector('[data-act="set-date-save"]').click();
  assert.deepEqual(sent, [[SET_DATE_COMMAND, { date: '2026-10-02', time: '18:30' }]]);
});

test('Set date with an empty field says what to pick and sends nothing', () => {
  installFakeDom();
  const sent = [];
  const control = buildSetDate({ command: (name, payload) => sent.push([name, payload]) });
  control.querySelector('.gset-open').click();
  control.querySelector('[data-act="set-date-save"]').click();
  assert.equal(sent.length, 0);
  assert.equal(control.querySelector('[role="status"]').textContent, 'Pick a date and a time.');
});

test('calendarView keeps valid marks and clamps the grid to the month', () => {
  const view = calendarView({ days: 31, firstWeekday: 9, today: 12, marks: { 3: 'warn', 40: 'rec', 5: 'nope' }, picked: 0, upcoming: [{ date: '2 Oct', text: 'Escort' }, null], record: { label: 'Today', lines: [] } });
  assert.equal(view.grid.firstWeekday, 0);
  assert.deepEqual(view.grid.marks, { 3: 'warn' });
  assert.equal(view.grid.picked, null);
  assert.equal(view.grid.today, 12);
  assert.deepEqual(view.upcoming, [{ date: '2 Oct', text: 'Escort' }]);
  assert.equal(calendarView({}).grid.days, 30);
});

test('the Calendar page lays out the grid, the controls and both lists', () => {
  installFakeDom();
  const view = calendarView({ days: 30, today: 1, upcoming: [{ date: '2 Oct', text: 'Escort' }], record: null, now: { date: '2026-10-01', time: '09:00' } });
  const page = buildCalendarPage(view, { command: () => {} });
  assert.equal(page.dataset.page, 'calendar');
  assert.equal(page.querySelectorAll('.gcal-day').length, 30);
  assert.ok(page.querySelector('[data-control="set-date"]'));
  assert.equal(page.querySelector('[data-list="coming-up"]').querySelectorAll('.gevent').length, 1);
});
