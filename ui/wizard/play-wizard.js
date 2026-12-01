// Character creation with the RPG off: the New character sheet with three steps, Who · Skills · Review (play-steps.js), the summary of the
// character so far above each, and Back / Next under it. Create sends one `skills.create` (all or none) and closes the sheet; a refusal is
// shown on Review. A chat that changes under the open sheet gets nothing sent to it.

import { h } from '../kit/dom.js';
import { button, segmented } from '../kit/controls.js';
import { openSheet } from '../kit/sheet.js';
import { markFocus, restoreFocus } from './focus.js';
import { newPlayDraft, payloadOf } from './play-draft.js';
import { drawPlayReview, drawPlaySkills, drawPlayWho } from './play-steps.js';

const STEPS = [['who', 'Who'], ['skills', 'Skills'], ['review', 'Review']];
const DRAW = { who: drawPlayWho, skills: drawPlaySkills, review: drawPlayReview };
const TITLE = 'New character';
const safe = (fn, fallback) => { try { return fn() ?? fallback; } catch { return fallback; } };
const writeId = () => `wr_${Math.floor(Math.random() * 36 ** 8).toString(36).padStart(8, '0')}`;

// The summary above the step, redrawn in place while a field is typed in.
function fillSummary(row, run, owned) {
  const name = run.draft.name.trim();
  const names = [...owned.map(item => item.name), ...run.draft.skills.map(item => item.name.trim()).filter(Boolean)];
  row.replaceChildren(
    h('span', { class: 'wz-ava', 'aria-hidden': 'true' }, [...name][0]?.toUpperCase() ?? '?'),
    h('div', { class: 'wz-k wz-who' }, h('b', null, name || TITLE), h('small', null, 'You')),
    h('span', { class: 'chip2 wz-pill', role: 'status' }, `${names.length} ${names.length === 1 ? 'skill' : 'skills'}`),
    h('div', { class: 'wz-k' }, h('small', null, 'Skills'), h('span', null, names.join(', ') || 'No skills yet'),
      names.length ? h('ul', { class: 'wz-sk' }, names.map(item => h('li', null, item))) : h('i', { class: 'wz-sk' }, 'No skills yet')));
  return row;
}

/**
 * `createPlayWizard({ query, command, readerName, chatId, sheetCtx })`: `query(name, args)` and `command(type, payload)` are the engine's (the
 * command as the reader's), `readerName()` the persona's name, `sheetCtx()` → the sheet's { doc, backStack, sheetHost }.
 * → { open() → true when it opened, isOpen(), close(), session() }.
 */
export function createPlayWizard({ query, command, readerName = () => '', chatId = () => '', sheetCtx = () => ({}) }) {
  let current = null;

  function draw(run) {
    if (!run.alive) return;
    const sheet = run.sheet;
    const at = STEPS.findIndex(([id]) => id === run.step);
    const owned = safe(() => query('skills.list', {}), []);
    const summary = fillSummary(h('section', { class: 'wz-sum', 'aria-label': 'Your character so far' }), run, owned);
    const ctx = { run, owned, summary: () => fillSummary(summary, run, owned), redraw: () => draw(run), create: (make, status) => create(run, make, status) };
    const steps = segmented({ items: STEPS.map(([value, label]) => ({ value, label })), value: run.step, role: 'tablist', label: TITLE, className: 'wz-steps', onChange: id => go(run, id) });
    steps.querySelectorAll('button').forEach((tab, index) => { if (index < at) tab.classList.add('done'); });
    const foot = h('div', { class: 'ps-row wz-foot' },
      at > 0 ? button({ label: 'Back', dataset: { wiz: 'back' }, onClick: () => go(run, STEPS[at - 1][0]) }) : null,
      at < STEPS.length - 1 ? button({ label: 'Next', tone: 'primary', dataset: { wiz: 'next' }, onClick: () => go(run, STEPS[at + 1][0]) }) : null);
    const body = h('div', { class: `wz-body wz-${run.step}`, dataset: { step: run.step } }, DRAW[run.step](ctx));
    // (on Review, Create takes Next's place in the footer)
    const make = body.querySelector('[data-wiz="create"]');
    if (make) {
      const row = make.parentElement;
      foot.append(make);
      if (row && !row.children.length) row.remove();
    }
    const marks = markFocus(sheet.body, sheet.el.ownerDocument?.activeElement ?? null);
    sheet.body.replaceChildren(steps, summary, body, foot);
    restoreFocus(sheet.body, marks);
    sheet.el.dataset.step = run.step;
  }

  function go(run, step) {
    if (!run.alive || run.busy || step === run.step) return;
    run.step = step;
    draw(run);
  }

  async function create(run, make, status) {
    if (run.busy || !run.alive || chatId() !== run.chat) return;
    run.busy = true;
    run.message = '';
    make.disabled = true;
    status.textContent = '';
    let result;
    try { result = await command('skills.create', payloadOf(run.draft, run.write)); } catch { result = null; }
    run.busy = false;
    if (result && result.ok !== false) { run.sheet.close(); return; }
    // (a write id stands for one meaning: a changed draft is sent under a new one)
    run.write = writeId();
    run.message = result?.message || 'The character could not be created.';
    if (run.alive) { make.disabled = false; status.textContent = run.message; }
  }

  function open() {
    if (current?.alive) return false;
    const given = safe(() => query('skills.reader', {})?.name, '');
    const run = { draft: newPlayDraft(given || safe(readerName, '')), step: 'who', busy: false, message: '', alive: true, sheet: null, chat: safe(chatId, ''), write: writeId() };
    current = run;
    run.sheet = openSheet(sheetCtx() ?? {}, { title: TITLE, id: 'new-character', onClose: () => {
      run.alive = false;
      if (current === run) current = null;
    } });
    run.sheet.el.classList.add('wz');
    draw(run);
    return true;
  }

  return { open, isOpen: () => Boolean(current?.alive), close: () => { current?.sheet?.close(); }, session: () => current };
}
