// Builds the Calendar page: the month's heading with Set date and time and the month / year switch; the month grid on the left, Coming up and the picked day's record on the right (one column on a phone).
import { h } from '../../kit/dom.js';
import { button } from '../../kit/controls.js';
import { sectionLabel } from '../page-head.js';
import { buildMonthGrid } from './month-grid.js';
import { comingUpList, dayRecord } from './agenda.js';
import { buildSetDate } from './set-date.js';
import { shortMonth } from '../../select/game-calendar.js';

const COMING = 6;

/** Builds the page from a calendarModel() model (null: no clock yet); ctx = { command(name, payload), memo (the month, view and picked day shown) }. */
export function buildCalendarPage(model = null, ctx = {}) {
  const root = h('section', { class: 'gpage gcal-page', dataset: { page: 'calendar' } });
  if (!model) {
    root.append(h('div', { class: 'ghead' }, h('h3', { class: 'gh' }, 'Calendar')), h('p', { class: 'ghint' }, 'The calendar opens when the story has a date.'));
    return root;
  }
  const memo = ctx.memo ?? {};
  const { months, today } = model;
  memo.month ??= today.month;
  memo.view ??= 'month';
  const setDate = buildSetDate({ months, now: model.now, command: ctx.command, windowCtx: ctx.window ?? {} });

  // The page holds one year (its weekday columns, records and marks are that year's), so the arrows stop at its ends.
  const inYear = model.events.filter(e => (e.year ?? model.year) === model.year);
  function step(by) {
    memo.month = Math.max(0, Math.min(months.length - 1, memo.month + by));
    memo.day = null;
    draw();
  }
  const mode = (id, words) => button({ label: words, pressed: memo.view === id, dataset: { view: id }, onClick: () => { memo.view = id; draw(); } });
  const arrow = (by, mark, words) => button({ label: mark, ariaLabel: words, disabled: !months[memo.month + by], dataset: { step: String(by) }, onClick: () => step(by) });

  function yearGrid() {
    return h('div', { class: 'gbox gyear', role: 'group', 'aria-label': 'Year' }, months.map((m, i) => button({
      label: m.name, className: ['gyear-month', i === today.month ? 'today' : null, inYear.some(e => e.month === i) ? 'event' : null].filter(Boolean).join(' '),
      onClick: () => { memo.month = i; memo.day = null; memo.view = 'month'; draw(); },
    })));
  }

  function draw() {
    const index = memo.month;
    const month = months[index];
    const isNow = index === today.month;
    const day = memo.day ?? (isNow ? today.day : null);
    const grid = memo.view === 'year' ? yearGrid() : buildMonthGrid({
      weekdays: model.weekdays, firstWeekday: month.firstWeekday, days: month.length, daysBefore: index > 0 ? months[index - 1].length : months.at(-1).length,
      today: isNow ? today.day : null, picked: memo.day ?? null, marks: inYear.filter(e => e.month === index).map(e => e.day),
    }, { onPick: d => { memo.day = d; draw(); } });
    const dayEvents = day === null ? [] : inYear.filter(e => e.month === index && e.day === day).map(e => ({ time: '', text: e.text }));
    const lines = day === null ? [] : [...(model.records[`${index}-${day}`] ?? []), ...(isNow && day === today.day ? [] : dayEvents)];
    root.replaceChildren(
      h('div', { class: 'gcal-top' },
        h('h3', { class: 'gh' }, `${month.name} ${model.year}`), setDate,
        h('div', { class: 'gseg gcal-nav', role: 'group', 'aria-label': 'Calendar view' }, arrow(-1, '‹', 'The month before'), mode('month', 'Month'), mode('year', 'Year'), arrow(1, '›', 'The month after'))),
      h('div', { class: 'gcols' },
        h('div', { class: 'gcol' }, grid),
        h('div', { class: 'gcol' },
          sectionLabel('Coming up'), comingUpList(model.events.slice(0, COMING)),
          day === null ? null : sectionLabel(`${day} ${shortMonth(month.name)}${isNow && day === today.day ? ', today' : ''}`),
          day === null ? null : dayRecord(lines))));
  }
  draw();
  return root;
}
