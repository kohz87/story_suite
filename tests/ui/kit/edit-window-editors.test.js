// Every editor that moved into the shared edit window: Escape and Cancel send nothing and close it, and focus goes back to the button that opened it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom } from '../helpers/dom.js';
import { createBackStack } from '../../../ui/runtime/back-stack.js';
import { createFakePort } from '../../../ui/port/fake-port.js';
import { buildJournal } from '../../../ui/fixtures/journal.js';
import { openQuestEditor } from '../../../ui/tabs/journal/quest-editor.js';
import { openWorldEditor } from '../../../ui/tabs/world/editor.js';
import { openSceneSheet } from '../../../ui/sheets/scene-sheet.js';
import { activeEditWindow, assertInEditWindow, editWindowButton } from '../helpers/edit-window.js';

const EDITORS = {
  quest: ctx => openQuestEditor(ctx, buildJournal().quests[0]),
  world: ctx => openWorldEditor(ctx, { kind: 'place', id: 'p1', current: { name: 'Bluewatch', kind: 'town', region: 'North' } }),
  scene: ctx => openSceneSheet(ctx, { date: 'Goldwane 13', place: 'Docks' }, ['Torka']),
};

for (const [name, open] of Object.entries(EDITORS)) {
  test(`the ${name} editor opens in the edit window; Escape, Cancel and ✕ close it, send nothing and give the focus back`, () => {
    const doc = installFakeDom();
    const port = createFakePort();
    const backStack = createBackStack();
    const ctx = { port, backStack, doc, refresh() {} };
    const opener = doc.createElement('button');
    doc.body.appendChild(opener);
    for (const way of ['escape', 'cancel', 'close']) {
      opener.focus();
      open(ctx);
      assertInEditWindow(activeEditWindow().querySelector('input'));
      if (way === 'escape') activeEditWindow().dispatch('keydown', { key: 'Escape' });
      else editWindowButton(way).click();
      assert.equal(activeEditWindow(), null, way);
      assert.equal(doc.activeElement, opener, `${way}: focus is back on the opener`);
    }
    assert.deepEqual(port.recorded, []);
  });
}
