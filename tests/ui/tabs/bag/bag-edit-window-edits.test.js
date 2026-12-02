// The Bag Edit window keeps every edit (H10 review): a later field never builds on an older draft; the window lands in the suite's root; a place may be named.
import test from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom } from '../../../helpers/ui-fake-dom.js';
import { bagEditModel } from '../../../../modules/inventory/bag-edit-model.js';
import { standardInventory } from '../../../modules/inventory/bag-edit.helpers.js';
import { openBagEdit } from '../../../../ui/tabs/bag/bag-edit-window.js';

const model = () => bagEditModel(standardInventory(), { people: [{ id: 'sai', name: 'Sai' }] });
const tick = () => new Promise(resolve => setTimeout(resolve, 0));
const type = (node, value) => { node.value = value; node.dispatch('input'); };

test('two renames, then a reorder and a container rename, all reach the Save', async () => {
    const doc = installFakeDom().document ?? globalThis.document;
    const sent = [];
    openBagEdit(model(), { doc, host: doc.body, onSave: payload => { sent.push(payload); return { ok: true }; } });
    const frame = () => doc.body.querySelector('[data-bag-edit-window]');
    const names = frame().querySelectorAll('[data-field="category-name"]');
    type(names[0], 'AAA');
    type(names[1], 'BBB');
    type(frame().querySelector('[data-field="container-name"]'), 'Big pack');
    frame().querySelectorAll('.be-down')[2].click();
    frame().querySelector('.be-save').click();
    await tick();
    const rename = sent[0].categories.rename.map(row => row.name);
    assert.deepEqual(rename.sort(), ['AAA', 'BBB']);
    assert.equal(sent[0].containers.rename[0].name, 'Big pack');
    assert.equal(sent[0].categories.order.length, 6);
});

test('the window opens in the suite window\'s root, not a chat card\'s', () => {
    const doc = installFakeDom().document ?? globalThis.document;
    const card = doc.createElement('div');
    card.className = 'su-root su-embed';
    const layer = doc.createElement('div');
    layer.className = 'su-layer';
    const root = doc.createElement('div');
    root.className = 'su-root';
    layer.appendChild(root);
    doc.body.appendChild(card);
    doc.body.appendChild(layer);
    openBagEdit(model(), { doc });
    assert.ok(root.querySelector('[data-bag-edit-window]'), 'in the suite layer');
    assert.equal(card.querySelector('[data-bag-edit-window]'), null);
});

test('a place the reader names is offered to every item as Left at that place', async () => {
    const doc = installFakeDom().document ?? globalThis.document;
    const sent = [];
    openBagEdit(model(), { doc, host: doc.body, onSave: payload => { sent.push(payload); return { ok: true }; } });
    const frame = () => doc.body.querySelector('[data-bag-edit-window]');
    type(frame().querySelector('[aria-label="New place name"]'), 'the cabin');
    frame().querySelector('.be-new-place').click();
    const select = frame().querySelector('[data-stack="s-rope"] [data-field="where"]');
    assert.ok(select.querySelectorAll('option').some(option => option.textContent === 'Left at the cabin'));
    select.value = 'left:the cabin';
    select.dispatch('change');
    frame().querySelector('.be-save').click();
    await tick();
    assert.deepEqual(sent[0].moves, [{ stack: 's-rope', to: 'left', place: 'the cabin' }]);
});

test('clearing a name field keeps the original name, not the last letter typed', async () => {
    const doc = installFakeDom().document ?? globalThis.document;
    const sent = [];
    openBagEdit(model(), { doc, host: doc.body, onSave: payload => { sent.push(payload); return { ok: true }; } });
    const frame = () => doc.body.querySelector('[data-bag-edit-window]');
    for (const value of ['Pac', 'Pa', 'P', '']) type(frame().querySelector('[data-field="category-name"]'), value);
    for (const value of ['Big', 'B', '']) type(frame().querySelector('[data-field="container-name"]'), value);
    frame().querySelector('.be-save').click();
    await tick();
    assert.equal(sent.length, 0, 'nothing changed, so nothing is sent');
});
