// Builds the Set date and time control: a button that opens a small form (day, month, year and time on the story's own calendar) and sends the reader's choice as one clock edit.
import { h } from '../../kit/dom.js';
import { button } from '../../kit/controls.js';

export const SET_DATE_COMMAND = 'director.clock';

const pad = n => String(n).padStart(2, '0');
const labelled = (words, control) => h('label', { class: 'gfield' }, h('span', null, words), control);

/**
 * Builds the control. `months` = [{ name, length }]; `now` = { year, month (from 1), day, minutes } (the story clock as it is now);
 * command(name, payload) sends the edit (`{ year, month, day, minutes }`) and may answer { ok: false, message }. `memo.open` keeps the form open over a redraw.
 */
export function buildSetDate({ months = [], now = null, command = null, memo = {} } = {}) {
  const wrap = h('div', { class: 'gsetdate', dataset: { control: 'set-date' } });
  const open = button({ label: 'Set date and time', className: 'gbtn gset-open', dataset: { act: 'set-date' }, onClick: () => show(true) });
  const day = h('input', { type: 'number', min: '1', class: 'gin', value: now ? String(now.day) : '1' });
  const month = h('select', { class: 'gin' }, months.map((m, i) => h('option', { value: String(i + 1), selected: now && i + 1 === now.month ? true : null }, m.name)));
  const year = h('input', { type: 'number', class: 'gin', value: now ? String(now.year) : '1' });
  const time = h('input', { type: 'time', class: 'gin', value: now ? `${pad(Math.floor(now.minutes / 60))}:${pad(now.minutes % 60)}` : '08:00' });
  month.value = String(now?.month ?? 1);
  const error = h('p', { class: 'ghint gerr', role: 'status' });
  async function save() {
    const clock = /^(\d{1,2}):(\d{2})/.exec(String(time.value ?? ''));
    const picked = { year: Number(year.value), month: Number(month.value), day: Number(day.value) };
    const length = months[picked.month - 1]?.length ?? 31;
    if (!clock || !Number.isInteger(picked.year) || !Number.isInteger(picked.day) || String(year.value) === '') { error.textContent = 'Pick a date and a time.'; return; }
    if (picked.day < 1 || picked.day > length) { error.textContent = `That month has days 1 to ${length}.`; return; }
    const answer = await command?.(SET_DATE_COMMAND, { ...picked, minutes: Number(clock[1]) * 60 + Number(clock[2]) });
    if (answer?.ok === false) { error.textContent = answer.message || 'The date was not set.'; return; }
    show(false);
  }
  const form = h('div', { class: 'gbox gsetdate-form', hidden: true },
    h('div', { class: 'gfields' }, labelled('Day', day), labelled('Month', month), labelled('Year', year), labelled('Time', time)),
    h('div', { class: 'gacts' },
      button({ label: 'Set', className: 'gbtn gp', dataset: { act: 'set-date-save' }, onClick: save }),
      button({ label: 'Cancel', className: 'gbtn', dataset: { act: 'set-date-cancel' }, onClick: () => show(false) })),
    error);

  function show(on) {
    memo.open = on;
    if (on) form.removeAttribute('hidden'); else form.setAttribute('hidden', '');
    open.setAttribute('aria-expanded', String(on));
    if (on) { error.textContent = ''; day.focus?.(); }
  }
  wrap.append(open, form);
  if (memo.open) show(true);
  return wrap;
}
