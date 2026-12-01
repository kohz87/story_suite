// Builds the month grid: the weekday row, then one button per day. Days with a mark get a dot in its tone ('rec', 'warn', 'info', 'bad'); today is ringed.
import { h } from '../../kit/dom.js';
import { monthRows } from './month-rows.js';

const WEEKDAYS = Object.freeze(['M', 'T', 'W', 'T', 'F', 'S', 'S']);

/**
 * Builds the grid from a model { firstWeekday, days, today (a day number or null), marks ({ [day]: tone }), picked (a day number or null) }.
 * onPick(day) runs when a day is tapped. Returns the grid element.
 */
export function buildMonthGrid(model = {}, { onPick = null } = {}) {
  const { firstWeekday = 0, days = 30, today = null, marks = {}, picked = null } = model;
  const weeks = monthRows(firstWeekday, days);
  const head = WEEKDAYS.map(letter => h('span', { class: 'gcal-wd', 'aria-hidden': 'true' }, letter));
  const cells = weeks.flat().map(day => {
    if (day === null) return h('span', { class: 'gcal-gap', 'aria-hidden': 'true' });
    const tone = marks[day] ?? null;
    return h('button', {
      type: 'button', class: ['gcal-day', day === today ? 'today' : null, day === picked ? 'picked' : null].filter(Boolean).join(' '),
      dataset: { day: String(day), mark: tone },
      'aria-label': `day ${day}${day === today ? ', today' : ''}${tone ? `, ${tone}` : ''}`,
      'aria-pressed': day === picked ? 'true' : 'false',
      onClick: () => onPick?.(day),
    }, h('span', null, String(day)), tone ? h('i', { class: `gcal-dot ${tone}`, 'aria-hidden': 'true' }) : null);
  });
  return h('div', { class: 'gcal-grid', role: 'group', 'aria-label': 'Month' }, head, cells);
}
