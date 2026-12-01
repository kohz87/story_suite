// Builds the month grid: the weekday row, then one button per day, with the neighbouring months' days drawn faint. Today is filled; a day with an event is underlined.
import { h } from '../../kit/dom.js';
import { monthRows } from './month-rows.js';

/**
 * Builds the grid from { weekdays: [letter], firstWeekday, days, daysBefore (the month before's length; 0: leave the cells empty),
 * today (a day number or null), marks (day numbers with an event), picked (a day number or null) }. onPick(day) runs when a day is tapped.
 */
export function buildMonthGrid(model = {}, { onPick = null } = {}) {
  const { weekdays = ['M', 'T', 'W', 'T', 'F', 'S', 'S'], firstWeekday = 0, days = 30, daysBefore = 0, today = null, marks = [], picked = null } = model;
  const week = weekdays.length || 7;
  const cells = monthRows(firstWeekday, days, week).flat();
  const lead = cells.findIndex(day => day === 1);
  const marked = new Set(marks);
  const head = weekdays.map(letter => h('span', { class: 'gcal-wd', 'aria-hidden': 'true' }, letter));
  const body = cells.map((day, index) => {
    if (day === null) {
      const outside = index < lead ? (daysBefore ? daysBefore - lead + index + 1 : '') : index - lead - days + 1;
      return h('span', { class: 'gcal-gap', 'aria-hidden': 'true' }, String(outside));
    }
    const mark = marked.has(day);
    return h('button', {
      type: 'button', class: ['gcal-day', day === today ? 'today' : null, mark ? 'event' : null, day === picked ? 'picked' : null].filter(Boolean).join(' '),
      dataset: { day: String(day) },
      'aria-label': `day ${day}${day === today ? ', today' : ''}${mark ? ', has an event' : ''}`,
      'aria-pressed': day === picked ? 'true' : 'false',
      onClick: () => onPick?.(day),
    }, String(day));
  });
  return h('div', { class: 'gcal-grid', role: 'group', 'aria-label': 'Month', style: { 'grid-template-columns': `repeat(${week}, minmax(0, 1fr))` } }, head, body);
}
