// Builds the Calendar page's two lists: Coming up (dated lines after today) and today's record (the day's own lines, or a plain "nothing yet").

import { h } from '../../kit/dom.js';

/** Builds the Coming up list from rows ({ date, text }); an empty list says so. */
export function comingUpList(rows = []) {
  if (!rows.length) return h('p', { class: 'fine' }, 'Nothing is due in the coming days.');
  return h('div', { class: 'gevents', dataset: { list: 'coming-up' } }, rows.map(row => h('div', { class: 'gevent' },
    h('span', null, row.text), h('span', { class: 'gevent-date' }, row.date ?? ''))));
}

/** Builds today's record: the day's heading and its lines ({ time, text }); with no record it says the day is still empty. */
export function todayRecord(record = null) {
  if (!record || !Array.isArray(record.lines) || record.lines.length === 0) {
    return h('div', { class: 'gtoday', dataset: { record: 'none' } }, h('b', null, record?.label ?? 'Today'), h('p', { class: 'fine' }, 'Nothing is recorded for today yet.'));
  }
  return h('div', { class: 'gtoday', dataset: { record: 'today' } }, h('b', null, record.label ?? 'Today'),
    h('div', { class: 'gevents' }, record.lines.map(line => h('div', { class: 'gevent' }, h('span', null, line.text), h('span', { class: 'gevent-date' }, line.time ?? '')))));
}
