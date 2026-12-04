// Renders Diagnostics › Model calls (owner, 3 Dec): the session's calls as a list (All / Problems, Copy all, Clear) and one call opened in a sheet
// with what it was for, the connection, model and limits, how it ended, the prompt and the raw answer (each with Copy).
import { h } from '../kit/dom.js';
import { openSheet } from '../kit/sheet.js';
import { callLog } from '../../core/diagnostics-parts/call-log.js';
import { selectModelCalls } from '../select/model-calls.js';
import { copyText } from '../tabs/you/skill-files.js';

// (the clipboard API needs https; SillyTavern on a LAN address is http, so copyText falls back to a text box and the copy command)
const copy = async (doc, text, button = null) => {
  const done = await copyText(doc, String(text ?? '')).catch(() => false);
  if (!button) return;
  const was = button.dataset.label ?? button.textContent;
  button.dataset.label = was;
  button.textContent = done ? 'Copied' : 'Could not copy';
  setTimeout(() => { button.textContent = was; }, 1500);
};
const asText = row => [`[${new Date(row.at).toISOString()}] ${row.who} · ${row.profile || 'chat connection'} · ${row.model || '?'} · ${row.ms ?? '?'} ms · ${row.outcome}${row.message ? ` · ${row.message}` : ''}`,
  row.system ? `--- system ---\n${row.system}` : '', `--- prompt ---\n${row.prompt}`, `--- answer ---\n${row.answer || '(nothing)'}`].filter(Boolean).join('\n');

function openCall(ctx, view) {
  const row = view.row;
  const sheet = openSheet(ctx, { title: `${view.label} · ${view.time}`, id: 'model-call' });
  const kv = (k, v) => [h('span', k), h('span', v)];
  sheet.body.replaceChildren(h('div', { class: 'mc-one' },
    h('div', { class: 'mc-acts' },
      h('button', { type: 'button', class: 'btn2', onClick: event => copy(ctx.doc, [row.system ? `[system]\n${row.system}` : '', row.prompt].filter(Boolean).join('\n\n'), event.currentTarget) }, 'Copy prompt'),
      h('button', { type: 'button', class: 'btn2', onClick: event => copy(ctx.doc, row.answer, event.currentTarget) }, 'Copy answer')),
    h('div', { class: 'mc-kv' }, ...kv('For', `${view.label}${row.who && row.who !== view.label ? ` (${row.who})` : ''}`), ...kv('Connection', view.connection), ...kv('Model', view.model || 'not known'),
      ...kv('Asked', [view.limits, `${(row.system.length + row.prompt.length).toLocaleString('en-US')} characters`].filter(Boolean).join(' · ')), ...kv('Took', view.took), ...kv('Ended', view.word)),
    row.message ? h('div', { class: 'mc-err' }, `What the connection said: ${row.message}`) : null,
    row.note ? h('p', { class: 'fine' }, row.note) : null,
    h('div', { class: 'mc-lab' }, h('span', row.system ? 'Prompt (system, then user)' : 'Prompt'), h('span', `${(row.system.length + row.prompt.length).toLocaleString('en-US')} chars`)),
    h('pre', { class: 'mc-pre' }, [row.system ? `[system] ${row.system}` : '', row.system ? `[user] ${row.prompt}` : row.prompt].filter(Boolean).join('\n\n')),
    h('div', { class: 'mc-lab' }, h('span', 'Answer'), h('span', `${row.answer.length.toLocaleString('en-US')} chars`)),
    h('pre', { class: 'mc-pre' }, row.answer || '(nothing)')));
  return sheet;
}

/** The list; `ctx` = the Diagnostics overlay's { doc, backStack, sheetHost, repaint }; `state` = { problemsOnly } (kept by the page). */
export function renderModelCalls(ctx, state) {
  const vm = selectModelCalls(callLog(), { problemsOnly: state.problemsOnly === true });
  const chip = (label, on, onClick) => h('button', { type: 'button', class: `mc-chip${on ? ' on' : ''}`, 'aria-pressed': String(on), onClick }, label);
  const head = h('div', { class: 'mc-head' },
    chip(`All ${vm.total}`, !state.problemsOnly, () => { state.problemsOnly = false; ctx.repaint?.(); }),
    chip(`Problems ${vm.problems}`, state.problemsOnly === true, () => { state.problemsOnly = true; ctx.repaint?.(); }),
    chip('Copy all', false, event => copy(ctx.doc, callLog().map(asText).join('\n\n'), event.currentTarget)),
    chip('Clear', false, () => { callLog({ clear: true }); ctx.repaint?.(); }));
  const sum = h('div', { class: 'mc-sum' }, h('span', 'Last 10 min: ', h('b', `${vm.summary.calls} calls`)), h('span', h('b', String(vm.summary.problems)), ' did not answer'), vm.summary.slowest ? h('span', 'slowest ', h('b', vm.summary.slowest)) : null);
  const rows = vm.rows.map(view => h('button', { type: 'button', class: `mc-row ${view.tone}`, onClick: () => openCall(ctx, view) },
    h('span', { class: 't' }, view.time), h('span', { class: 'w' }, h('b', view.label), h('small', [view.connection, view.model].filter(Boolean).join(' · '))),
    h('span', { class: 'n' }, view.took), h('span', { class: 'o' }, h('i', view.word)), h('span', { class: 'sz' }, [view.sizes, view.limits].filter(Boolean).join(' · '))));
  return [h('p', { class: 'fine' }, 'Every model call Story Suite made in this browser session (the last 100), and the story reply. Kept here only: never saved into the chat or sent anywhere.'),
    h('div', { class: 'mc-list', dataset: { card: 'model-calls' } }, head, sum, ...(rows.length ? rows : [h('p', { class: 'fine mc-none' }, state.problemsOnly ? 'No problems.' : 'No calls yet in this session.')]))];
}
