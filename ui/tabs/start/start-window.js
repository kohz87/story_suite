// Opens Set start: where and when the story begins, typed as three lines in the shared edit window, in the Bag Edit's text style (its window, editor
// and preview pieces; ui/css/bag-text-edit.css, ui/css/start-edit.css). Places… lists the world's places by region; Reset puts the pack's start back;
// a line that cannot be read is marked and Save waits; Save writes the greeting's start line (with the fields the window does not show, `model.keep`; what in the line could not be read is told above the text); Cancel drops everything.

import { h } from '../../kit/dom.js';
import { openEditWindow } from '../../kit/edit-window.js';
import { readStartForm } from '../../../core/start-line.js';
import { bagTextEditor } from '../bag/bag-text-editor.js';
import { paintStartLine } from './start-paint.js';
import { startPlaces } from './start-places.js';
import { startPreview } from './start-preview.js';

const code = text => h('code', null, text);
const NAMES = { place: 'place', date: 'date', time: 'time' };

// The text with `word` on its place line, which is put first when there is none.
function withPlace(text, word) {
  const lines = String(text).split('\n');
  const at = lines.findIndex(line => /^\s*place\s*:/i.test(line));
  if (at >= 0) lines[at] = `place: ${word}`;
  else lines.unshift(`place: ${word}`);
  return lines.filter((line, n) => line.trim() || n < lines.length - 1).join('\n');
}

function statusOf(read) {
  const bad = new Set(read.errors.map(error => error.line)).size;
  if (bad) return h('span', { class: 'bt-st bad', role: 'status' }, `${bad} ${bad === 1 ? 'line needs' : 'lines need'} a fix`);
  return h('span', { class: 'bt-st', role: 'status' }, read.keys.length ? `Ready: ${read.keys.map(key => NAMES[key]).join(', ')}` : 'Ready: the pack\'s start');
}

/**
 * Opens the window for `model` (selectStartSetup). ctx = the edit window's (`doc`, `backStack`, `sheetHost`, `lift`). `onSave(line)` writes the start
 * line ('' for none) and answers `{ ok, message? }` (`ok: false` keeps the window open with the message). Returns the window handle with `text()` and `set(text)`.
 */
export function openSetStart(ctx, model, { onSave = null } = {}) {
  let read = null;
  let win = null;
  const preview = startPreview(model);
  const editor = bagTextEditor({ text: model.texts.current, onInput: () => update(), paint: paintStartLine, label: 'The start as text' });
  const set = text => { editor.box.value = text; update(); };
  const places = startPlaces(model.inputs, word => { set(withPlace(editor.box.value, word)); showPlaces(false); });
  const placesChip = h('button', { type: 'button', class: 'bt-chip', 'aria-expanded': 'false', onClick: () => showPlaces(places.hasAttribute('hidden')) }, 'Places…');
  function showPlaces(on) {
    if (on) places.removeAttribute('hidden'); else places.setAttribute('hidden', '');
    placesChip.setAttribute('aria-expanded', String(on));
  }
  const reset = h('button', { type: 'button', class: 'bt-chip', onClick: () => set(model.texts.pack) }, 'Reset');
  const root = h('div', { class: 'bt-root', dataset: { show: 'text' } });
  const tab = (label, show) => h('button', { type: 'button', class: show === 'text' ? 'on' : '', 'aria-pressed': String(show === 'text'), dataset: { show }, onClick: () => {
    root.dataset.show = show;
    for (const other of root.querySelectorAll('.bt-seg button')) {
      other.classList.toggle('on', other.dataset.show === show);
      other.setAttribute('aria-pressed', String(other.dataset.show === show));
    }
  } }, label);
  root.append(
    h('div', { class: 'bt-bar ss-bar' },
      h('span', { class: 'bt-how' }, 'One line each: ', code('place:'), ' ', code('date:'), ' ', code('time:'), '. Leave a line out to keep the pack\'s start.'),
      h('span', { class: 'bt-chips ss-chips' }, placesChip, reset),
      h('div', { class: 'bt-seg', role: 'group', 'aria-label': 'Show' }, tab('Text', 'text'), tab('Preview', 'preview'))),
    places,
    ...(model.wrong?.length ? [h('p', { class: 'ss-wrong', role: 'status' }, `The greeting's start line has a mistake: ${model.wrong.map((said, n) => (n ? said[0].toUpperCase() + said.slice(1) : said)).join(' ')} What could be read is kept; Save writes the line without the rest.`)] : []),
    h('div', { class: 'bt-split' }, editor.el, preview.el));
  const status = h('span', { class: 'bt-status' });

  function update() {
    read = readStartForm(editor.box.value, model.inputs, { era: model.era, keep: model.keep });
    editor.paint(editor.box.value, read.errors.map(error => ({ line: error.line, message: `Line ${error.line}: ${error.message}` })));
    preview.draw(read);
    status.replaceChildren(statusOf(read));
    win?.setError('');
    win?.setSaveEnabled(!read.errors.length);
  }

  function save() {
    if (read.errors.length) return false;
    return Promise.resolve(onSave?.(read.comment)).then(answer => {
      if (answer?.ok === false) {
        win.setError(answer.message || 'The start could not be changed.');
        return false;
      }
      return true;
    });
  }

  win = openEditWindow(ctx, { id: 'set-start', title: 'Set start', content: root, onSave: save, focus: false });
  win.el.classList.add('bt-win', 'ss-win');
  win.el.querySelector('.ew-foot')?.prepend(status);
  update();
  return { ...win, text: () => editor.box.value, set };
}
