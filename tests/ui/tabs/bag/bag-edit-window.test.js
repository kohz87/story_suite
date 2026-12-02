// The Bag Edit window (H10): it opens over the model, its sections draw the model, Save sends one payload and closes, a refusal keeps it open
// with the reason, Cancel and Escape drop the draft, and the body has no scrollbar class.
import test from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom } from '../../../helpers/ui-fake-dom.js';
import { bagEditModel } from '../../../../modules/inventory/bag-edit-model.js';
import { standardInventory } from '../../../modules/inventory/bag-edit.helpers.js';
import { openBagEdit } from '../../../../ui/tabs/bag/bag-edit-window.js';
import { bagEditBody } from '../../../../ui/tabs/bag/bag-edit-body.js';
import { newDraft } from '../../../../ui/tabs/bag/bag-edit-draft.js';

const model = () => bagEditModel(standardInventory(), { people: [{ id: 'sai', name: 'Sai' }] });
const tick = () => new Promise(resolve => setTimeout(resolve, 0));

test('the body draws three sections: containers, categories and items, each with its rows', () => {
    installFakeDom();
    const m = model();
    const body = bagEditBody(m, newDraft(m), () => {});
    const sections = body.querySelectorAll('[data-section]').map(node => node.dataset.section);
    assert.deepEqual(sections, ['containers', 'categories', 'items']);
    assert.equal(body.querySelectorAll('[data-category]').length, m.categories.length);
    assert.equal(body.querySelectorAll('.be-item').length, m.items.length);
    assert.equal(body.querySelectorAll('[data-container]').length, 2, 'the empty Pack and Quiver are listed');
    const none = bagEditModel({ defs: {}, stacks: {}, aliases: {} });
    assert.ok(bagEditBody(none, newDraft(none), () => {}).querySelector('[data-none="containers"]'), 'no container yet says so');
});

test('the window opens in the page, with a title, Save and Cancel, and a scrolling body', () => {
    const doc = installFakeDom().document ?? globalThis.document;
    const host = doc.body;
    const handle = openBagEdit(model(), { doc, host });
    const frame = host.querySelector('[data-bag-edit-window]');
    assert.ok(frame, 'the frame is on the page');
    assert.equal(frame.getAttribute('role'), 'dialog');
    assert.equal(frame.querySelector('.gtitle').textContent, 'Edit the Bag');
    assert.ok(frame.querySelector('.be-save') && frame.querySelector('.be-cancel'));
    assert.ok(frame.querySelector('.be-scroll'));
    handle.close();
    assert.equal(host.querySelector('[data-bag-edit-window]'), null);
});

test('Save sends one payload of the changes and closes the window', async () => {
    const doc = installFakeDom().document ?? globalThis.document;
    const sent = [];
    const handle = openBagEdit(model(), { doc, host: doc.body, onSave: payload => { sent.push(payload); return { ok: true }; } });
    const frame = doc.body.querySelector('[data-bag-edit-window]');
    const name = frame.querySelector('[data-field="category-name"]');
    name.value = 'Odds';
    name.dispatch('input');
    frame.querySelector('.be-save').click();
    await tick();
    assert.equal(sent.length, 1);
    assert.equal(sent[0].categories.rename[0].name, 'Odds');
    assert.equal(doc.body.querySelector('[data-bag-edit-window]'), null, 'it closes after a Save the engine takes');
    assert.equal(handle.draft().categories[0].name, 'Odds');
});

test('a refused Save keeps the window open and shows the reason', async () => {
    const doc = installFakeDom().document ?? globalThis.document;
    openBagEdit(model(), { doc, host: doc.body, onSave: () => ({ ok: false, message: 'There is already a category called Gear.' }) });
    const frame = doc.body.querySelector('[data-bag-edit-window]');
    const name = frame.querySelector('[data-field="category-name"]');
    name.value = 'Odds';
    name.dispatch('input');
    frame.querySelector('.be-save').click();
    await tick();
    assert.ok(doc.body.querySelector('[data-bag-edit-window]'), 'still open');
    assert.match(frame.querySelector('.be-foot .err').textContent, /already a category called Gear/);
});

test('Cancel and Escape drop the draft and send nothing', () => {
    const doc = installFakeDom().document ?? globalThis.document;
    const sent = [];
    openBagEdit(model(), { doc, host: doc.body, onSave: payload => { sent.push(payload); return { ok: true }; } });
    let frame = doc.body.querySelector('[data-bag-edit-window]');
    frame.querySelector('.be-cancel').click();
    assert.equal(doc.body.querySelector('[data-bag-edit-window]'), null);
    openBagEdit(model(), { doc, host: doc.body, onSave: payload => { sent.push(payload); return { ok: true }; } });
    frame = doc.body.querySelector('[data-bag-edit-window]');
    frame.dispatch('keydown', { key: 'Escape' });
    assert.equal(doc.body.querySelector('[data-bag-edit-window]'), null);
    assert.deepEqual(sent, []);
});
