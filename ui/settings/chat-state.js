// Diagnostics › Export or import a chat's state: save points, story history, this chat's people (export, back up, restore) and the settings as a game pack.
import { renderSavePoints } from './savepoints.js';
import { renderHistory } from './history.js';
import { renderChatData, saveFile } from './chat-data.js';
import { renderGameExport, saveGamePack } from './game-export.js';
import { renderNpcData } from './npc-data.js';

/** `ctx` = the overlay's { onAction, view(name), doc, repaint() }. Returns `() => nodes`; each card reads the live engine when it draws. */
export function createChatState(ctx) {
  const people = { note: '', busy: false };
  const local = { spNote: '', naming: false, busy: false, packNote: '', dataNote: '', historyNote: '', historyBusy: false };
  const redraw = () => ctx.repaint?.();
  const ask = (key, value) => Promise.resolve(ctx.onAction?.(key, value));

  // A save point's answer: its words on the card (a failure says why); the card is drawn again from the live list.
  function savePoint(key, value, failed, done = '') {
    Object.assign(local, { busy: true, spNote: '' });
    redraw();
    ask(key, value).then(answer => { local.spNote = answer?.ok === false ? `${failed}: ${answer.message ?? '?'}` : (answer?.warning ?? done); if (answer?.ok !== false) local.naming = false; },
      error => { local.spNote = `${failed}: ${error?.message ?? error}`; }).finally(() => { local.busy = false; redraw(); });
  }
  // The Story history switch: stored at once; the card is drawn again from the live answer (a failure says why).
  function historyOn(on) {
    Object.assign(local, { historyBusy: true, historyNote: '' });
    redraw();
    ask('tools.history.on', on).then(answer => { local.historyNote = answer?.ok === false ? `Not saved: ${answer.message ?? '?'}` : ''; },
      error => { local.historyNote = `Not saved: ${error?.message ?? error}`; }).finally(() => { local.historyBusy = false; redraw(); });
  }
  // NPC State data: a dialog or download is started by the port; only a failure leaves a line.
  function data(key) {
    local.dataNote = '';
    ask(key).then(answer => { local.dataNote = answer?.ok === false ? String(answer.message ?? 'It did not open.') : ''; }, error => { local.dataNote = String(error?.message ?? error); }).finally(redraw);
  }
  function exportPeople() {
    Object.assign(people, { busy: true, note: '' });
    redraw();
    ask('tools.people.export').then(answer => {
      if (answer?.ok === false) { people.note = String(answer.message ?? 'Nothing was exported.'); return; }
      saveFile(ctx.doc, answer.bytes, answer.name);
      people.note = String(answer.message ?? '');
    }, error => { people.note = String(error?.message ?? error); }).finally(() => { people.busy = false; redraw(); });
  }
  // Export settings as a game pack: the engine builds and checks it; the file is saved here.
  function exportPack() {
    ask('tools.gamepack.export', { name: 'My settings' }).then(answer => {
      if (answer?.ok === false || typeof answer?.text !== 'string') { local.packNote = String(answer?.message ?? 'The pack could not be made.'); return; }
      saveGamePack(ctx.doc, answer.text, `${answer.pack?.id ?? 'my-settings'}.json`);
      local.packNote = `Saved ${answer.pack?.id ?? 'my-settings'}.json: ${answer.sections.map(item => item.section).join(', ')}.`;
    }, error => { local.packNote = String(error?.message ?? error); }).finally(redraw);
  }

  return () => [
    renderSavePoints(ctx.view?.('savepoints') ?? null, {
      naming: local.naming, busy: local.busy, note: local.spNote,
      setNaming: on => { local.naming = on; local.spNote = ''; redraw(); },
      make: name => savePoint('tools.savepoint.make', { name }, 'The save point could not be made', 'Saved.'),
      back: id => savePoint('tools.savepoint.return', { id }, 'Could not return'),
      forget: id => savePoint('tools.savepoint.forget', { id }, 'Could not forget it'),
    }),
    renderHistory(ctx.view?.('history') ?? null, { busy: local.historyBusy, note: local.historyNote, toggle: historyOn }),
    renderChatData({ ...people, exportPeople }),
    renderNpcData({ note: local.dataNote, ask: data }),
    renderGameExport({ note: local.packNote, run: exportPack }),
  ].filter(Boolean);
}
