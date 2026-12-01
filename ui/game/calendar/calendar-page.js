// Builds the Calendar page: the month grid and Set date and time on the left; Coming up and today's record on the right (one column on a phone).
import { h } from '../../kit/dom.js';
import { pageHead, sectionLabel } from '../page-head.js';
import { buildMonthGrid } from './month-grid.js';
import { comingUpList, todayRecord } from './agenda.js';
import { buildSetDate } from './set-date.js';

/** Builds the page from a calendarView() model; ctx = { command(name, payload), onPick(day)? }. */
export function buildCalendarPage(view = {}, ctx = {}) {
  const grid = view.grid ?? {};
  const month = buildMonthGrid(grid, { onPick: day => ctx.onPick?.(day) });
  return h('section', { class: 'gpage gcal-page', dataset: { page: 'calendar' } },
    pageHead('Calendar', 'The month, what is coming, and the day you are on.'),
    h('div', { class: 'gcal-cols' },
      h('div', { class: 'gcal-col' }, month, buildSetDate({ now: view.now ?? {}, command: ctx.command ?? null })),
      h('div', { class: 'gcal-col' },
        sectionLabel('Coming up'), comingUpList(view.upcoming ?? []),
        sectionLabel("Today's record"), todayRecord(view.record ?? null))));
}
