// Builds the Set date and time control: a button that opens the shared edit window (day, month, year and time on the story's own calendar) and sends the reader's choice as one clock edit.
import { h } from '../../kit/dom.js';
import { button } from '../../kit/controls.js';
import { openEditWindow } from '../../kit/edit-window.js';
import { editField, editInput, editSelect } from '../../kit/edit-field.js';

export const SET_DATE_COMMAND = 'director.clock';

const pad = n => String(n).padStart(2, '0');

/**
 * Builds the control. `months` = [{ name, length }]; `now` = { year, month (from 1), day, minutes } (the story clock as it is now);
 * command(name, payload) sends the edit (`{ year, month, day, minutes }`) and may answer { ok: false, message }. `windowCtx` = { doc, backStack } for the edit window.
 * The window's fields start from `now` each time it opens; a refused or invalid date keeps it open with the reason.
 */
export function buildSetDate({ months = [], now = null, command = null, windowCtx = {} } = {}) {
  const wrap = h('div', { class: 'gsetdate', dataset: { control: 'set-date' } });
  const open = button({ label: 'Set date and time', className: 'gbtn gset-open', dataset: { act: 'set-date' }, onClick: () => show() });
  function show() {
    const day = editInput({ type: 'number', min: '1', value: now ? String(now.day) : '1' });
    const month = editSelect({ value: String(now?.month ?? 1), options: months.map((m, i) => [String(i + 1), m.name]) });
    const year = editInput({ type: 'number', value: now ? String(now.year) : '1' });
    const time = editInput({ type: 'time', value: now ? `${pad(Math.floor(now.minutes / 60))}:${pad(now.minutes % 60)}` : '08:00' });
    const form = h('div', { class: 'gsetdate-form' }, editField('Day', day), editField('Month', month), editField('Year', year), editField('Time', time));
    open.setAttribute('aria-expanded', 'true');
    openEditWindow(windowCtx, {
      id: 'set-date',
      title: 'Set date and time',
      save: 'Set',
      content: form,
      onClose: () => { open.setAttribute('aria-expanded', 'false'); },
      onSave: async ({ setError }) => {
        const clock = /^(\d{1,2}):(\d{2})/.exec(String(time.value ?? ''));
        const picked = { year: Number(year.value), month: Number(month.value), day: Number(day.value) };
        const length = months[picked.month - 1]?.length ?? 31;
        if (!clock || !Number.isInteger(picked.year) || !Number.isInteger(picked.day) || String(year.value) === '') { setError('Pick a date and a time.'); return false; }
        if (picked.day < 1 || picked.day > length) { setError(`That month has days 1 to ${length}.`); return false; }
        const answer = await command?.(SET_DATE_COMMAND, { ...picked, minutes: Number(clock[1]) * 60 + Number(clock[2]) });
        if (answer?.ok === false) { setError(answer.message || 'The date was not set.'); return false; }
        return true;
      },
    });
  }
  wrap.append(open);
  return wrap;
}
