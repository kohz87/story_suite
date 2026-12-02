// A plug-in's long text (a `text` field with form 'prompt'; a stand-in plug-in here): its Rules row, the editor it draws, the write the port accepts.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHost } from '../../../testkit/index.js';
import { BUILTIN_MODULES } from '../../../core/modules-list.js';
import { installFakeDom } from '../../helpers/ui-fake-dom.js';
import { activeEditWindow, assertInEditWindow, editWindowButton } from '../helpers/edit-window.js';
import { renderRow } from '../../../ui/settings/fields.js';
import { selectPluginPages } from '../../../ui/select/plugin-pages.js';
import { pluginCommand } from '../../../ui/port/plugin-settings.js';

const plugin = () => ({
  id: 'tales', name: 'Tales', version: '1.0.0',
  features: [{ id: 'tales.on', label: 'Tales', describe: 'A stand-in plug-in.', default: true }],
  settings: { section: 'Tales', defaults: { rules: '' }, schema: { rules: { type: 'text', form: 'prompt', label: 'Tales: Narrator rules', max: 2500, builtin: 'THE BUILT-IN RULES', help: 'A note about the rules.' } } },
});

const base = { key: 'plugin.tales.rules', group: 'Tales', label: 'Narrator rules', hint: 'A note.', type: 'prompt', wide: true, default: '', builtin: 'BUILT-IN RULES', max: 2000, options: null, unit: null, tags: [] };

test('the page gives the rules field a prompt row with the built-in text, the stored text and the note', async t => {
    t.mock.method(console, 'warn', () => {});
    let host = null;
    host = await createHost({ core: true, modules: [...BUILTIN_MODULES, plugin()] });
    t.after(() => host.close());
    const rowOf = values => selectPluginPages(host.sdk.modules(), host.sdk.features(), { tales: values }).flatMap(page => page.rows).find(r => r.key === 'plugin.tales.rules');
    const empty = rowOf({});
    assert.deepEqual([empty.type, empty.label, empty.value, empty.builtin, empty.max], ['prompt', 'Narrator rules', '', 'THE BUILT-IN RULES', 2500]);
    assert.match(empty.hint, /A note about the rules\./);
    assert.equal(rowOf({ rules: 'Mine.' }).value, 'Mine.');
});

test('the prompt row draws a box prefilled with the built-in text, Save writes, Reset clears', async () => {
    installFakeDom();
    const got = [];
    const el = renderRow(base, { onChange: (key, value) => { got.push([key, value]); return { ok: true }; } });
    el.querySelector('.edit-text').click();
    const box = activeEditWindow().querySelector('textarea');
    assertInEditWindow(box);
    assert.equal(box.value, 'BUILT-IN RULES');
    assert.equal(box.getAttribute('maxlength'), '2000');
    const reset = activeEditWindow().querySelector('[data-act="reset"]');
    const save = { click: () => editWindowButton('save').click() };
    assert.equal(reset.disabled, true, 'nothing to reset while the built-in text shows');
    save.click();
    assert.deepEqual(got.pop(), ['plugin.tales.rules', ''], 'unchanged built-in text stays "use the built-in"');
    assert.equal(activeEditWindow(), null, 'Save closes the window');
    el.querySelector('.edit-text').click();
    activeEditWindow().querySelector('textarea').value = 'My own rules.';
    save.click();
    assert.deepEqual(got.pop(), ['plugin.tales.rules', 'My own rules.']);
    assert.equal(reset.disabled, false);
    el.querySelector('.edit-text').click();
    reset.click();
    assert.deepEqual(got.pop(), ['plugin.tales.rules', '']);
    assert.equal(box.value, 'BUILT-IN RULES');
    assert.equal(reset.disabled, true);
});

test('Reset closes the window; a later Edit shows the built-in text, not the old one, and Save does not bring the old text back', () => {
    installFakeDom();
    const got = [];
    const el = renderRow({ ...base, value: 'Stored.' }, { onChange: (key, value) => { got.push([key, value]); return { ok: true }; } });
    el.querySelector('.edit-text').click();
    activeEditWindow().querySelector('[data-act="reset"]').click();
    assert.deepEqual(got.pop(), ['plugin.tales.rules', '']);
    assert.equal(activeEditWindow(), null);
    el.querySelector('.edit-text').click();
    assert.equal(activeEditWindow().querySelector('textarea').value, 'BUILT-IN RULES');
    editWindowButton('save').click();
    assert.deepEqual(got.pop(), ['plugin.tales.rules', '']);
});

test('a stored text shows in the box and Reset is on', () => {
    installFakeDom();
    const el = renderRow({ ...base, value: 'Stored.' }, {});
    el.querySelector('.edit-text').click();
    assert.equal(activeEditWindow().querySelector('textarea').value, 'Stored.');
    assert.equal(activeEditWindow().querySelector('[data-act="reset"]').disabled, false);
});

test('the port stores a prompt text up to 2,000 characters and refuses more', async t => {
    t.mock.method(console, 'warn', () => {});
    let host = null;
    host = await createHost({ core: true, modules: [...BUILTIN_MODULES, plugin()] });
    t.after(() => host.close());
    const set = value => pluginCommand('settings.set', { key: 'plugin.tales.rules', value }, { settings: host.settings }, () => host.sdk.modules());
    assert.equal(set('x'.repeat(2001)).ok, false);
    assert.match(set('x'.repeat(2001)).message, /2,000/);
    for (const bad of [5, null, { a: 1 }]) assert.equal(set(bad).ok, false);
    assert.equal(set('x'.repeat(2000)).ok, true);
    assert.equal(host.sdk.settings('tales').rules.length, 2000);
    assert.equal(set('').ok, true);
    assert.equal(host.sdk.settings('tales').rules, '');
});
