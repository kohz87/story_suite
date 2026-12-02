// The free-form Bag edit window (H17): the body draws the table (groups, rows, "+ item", drop targets) from the model and the draft, an edit
// changes the draft and redraws, Save sends one { table, moves } and closes, a refusal keeps it open, and Cancel drops the draft.
import test from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom } from '../../../helpers/ui-fake-dom.js';
import { bagTableModel } from '../../../../modules/inventory/bag-table-model.js';
import { standardInventory } from '../../../modules/inventory/bag-edit.helpers.js';
import { openTableEdit } from '../../../../ui/tabs/bag/be-table-window.js';
import { tableEditBody } from '../../../../ui/tabs/bag/be-table-body.js';
import { newTableDraft } from '../../../../ui/tabs/bag/be-table-draft.js';

const model = () => bagTableModel(standardInventory(), { people: [{ id: 'sai', name: 'Sai' }] });
const tick = () => new Promise(resolve => setTimeout(resolve, 0));

test('the body draws the table: one row per item, a header, "+ item", and a drop target for each place', () => {
    installFakeDom();
    const m = model();
    const body = tableEditBody(m, newTableDraft(m), () => {});
    assert.ok(body.querySelector('[data-section="table"]'));
    assert.equal(body.querySelectorAll('.be-row').length, m.items.length);
    assert.ok(body.querySelector('[data-add="item"]'));
    assert.ok(body.querySelector('[data-section="drops"]'));
    assert.ok(body.querySelectorAll('.be-group').length > 0, 'the items sit in folding groups');
});

test('Save with no change closes without sending; Cancel closes without sending', async () => {
    installFakeDom();
    const sent = [];
    const win = openTableEdit(model(), { doc: globalThis.document, host: globalThis.document.body, onSave: payload => { sent.push(payload); return { ok: true }; } });
    assert.ok(globalThis.document.querySelector('[data-bag-edit-window]'), 'the window is open');
    globalThis.document.querySelector('.be-save').click();
    await tick();
    assert.deepEqual(sent, [], 'a Save with no change sends nothing');
    assert.equal(globalThis.document.querySelector('[data-bag-edit-window]'), null, 'and closes');

    const cancelled = [];
    const again = openTableEdit(model(), { doc: globalThis.document, host: globalThis.document.body, onSave: p => cancelled.push(p) });
    again.close();
    assert.equal(cancelled.length, 0);
});

test('a Move to… pick keeps the cell edits made before it', () => {
    installFakeDom();
    const win = openTableEdit(model(), { doc: globalThis.document, host: globalThis.document.body, onSave: () => ({ ok: true }) });
    const rows = [...globalThis.document.querySelectorAll('.be-row')];
    const desc = rows[0].querySelector('.be-cell-desc');
    desc.value = 'EDITED';
    desc.dispatchEvent({ type: 'change' });
    const key = rows[0].dataset.key;
    const other = rows[1];
    other.querySelector('.be-move-btn').click();
    const chip = other.querySelector('.be-move-groups .be-chip');
    assert.ok(chip, 'the panel lists a group');
    chip.click();
    const draft = win.draft();
    assert.equal(draft.defs[draft.rows[key].def].desc, 'EDITED');
});
