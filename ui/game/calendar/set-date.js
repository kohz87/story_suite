// Builds the Set date and time control: a button that opens a small form (a date and a time) and sends the reader's choice as one command.
// SET_DATE_COMMAND is the command name the story clock's reader edit answers to; lane D1 owns it (until D1's name is wired, this is a stub the lead connects).
import { h } from '../../kit/dom.js';
import { button } from '../../kit/controls.js';

export const SET_DATE_COMMAND = 'story.clock.set';

/** Builds the control; `now` = { date: 'YYYY-MM-DD', time: 'HH:MM' } (the clock as it is now); command(name, payload) sends the edit. */
export function buildSetDate({ now = {}, command = null } = {}) {
  const wrap = h('div', { class: 'gsetdate', dataset: { control: 'set-date' } });
  const open = button({ label: 'Set date and time', className: 'gset-open', dataset: { act: 'set-date' }, onClick: () => show(true) });
  const date = h('input', { type: 'date', 'aria-label': 'Date', value: now.date ?? '' });
  const time = h('input', { type: 'time', 'aria-label': 'Time', value: now.time ?? '' });
  const error = h('p', { class: 'fine err', role: 'status' });
  const save = button({
    label: 'Set', tone: 'primary', dataset: { act: 'set-date-save' },
    onClick: () => {
      if (!date.value || !time.value) { error.textContent = 'Pick a date and a time.'; return; }
      command?.(SET_DATE_COMMAND, { date: date.value, time: time.value });
      show(false);
    },
  });
  const cancel = button({ label: 'Cancel', dataset: { act: 'set-date-cancel' }, onClick: () => show(false) });
  const form = h('div', { class: 'gsetdate-form', hidden: true }, date, time, h('div', { class: 'grow' }, save, cancel), error);

  function show(on) {
    if (on) form.removeAttribute('hidden'); else form.setAttribute('hidden', '');
    if (on) open.setAttribute('hidden', ''); else open.removeAttribute('hidden');
    if (on) { error.textContent = ''; date.focus?.(); }
  }
  wrap.append(open, form);
  return wrap;
}
