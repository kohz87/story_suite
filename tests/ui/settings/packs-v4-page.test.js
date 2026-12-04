// Pack format 4: the Packs page (one box per pack with Use in this chat or Stop using, the suggestion card, the pair's lines) and the You and your start rows.
import { activeEditWindow, editWindowButton } from '../helpers/edit-window.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { searchRows } from '../../../ui/settings/search.js';
import { store, world, game, suggesting, months, mountPacks } from './packs-v4-helpers.js';

const tick = () => new Promise(resolve => setImmediate(resolve));
const ERS = game('ersveil-game', 'Ersveil rules', { you: { rank: { label: 'Guild rank' } }, currency: { name: 'copper', coins: [{ name: 'copper', value: 1 }] }, start: { money: 40 } });
const TIDE = game('tidewatch', 'Tidewatch rules', { calendar: { months: months(8) } });
const ADDON = { id: 'standing', format: 4, kind: 'game', version: '3.0.0', name: 'Faction standing', requires: { suite: '^0.1', capabilities: ['data-modules-v1'] }, content: { dataModules: [{ slug: 'standing', name: 'Standing', schema: 1, stateVersion: 1, scope: 'chat', kinds: {}, state: { a: { type: 'int', min: 0, max: 5, default: 0 } } }] } };

const texts = (el, sel) => el.querySelectorAll(sel).map(node => node.textContent);
const buttons = el => texts(el, 'button');
const box = (el, id) => el.querySelector(`.pkbox[data-pack="${id}"]`);
const press = (el, label) => el.querySelectorAll('button').find(b => b.textContent === label).click();
const groups = el => el.querySelectorAll('.sgrp').map(g => g.querySelector('.gt')?.textContent);

test('one box per pack with its kind and size, then Custom data; an add-on has no Use button', async () => {
    const { packsPage } = mountPacks(await store(world(), ERS, TIDE, ADDON));
    const el = packsPage();
    assert.deepEqual(texts(el, '.gsh'), ['World and rules packs', 'Custom data (trackers this chat keeps)']);
    assert.deepEqual(el.querySelectorAll('.pkbox[data-pack]').map(n => n.getAttribute('data-pack')), ['ersveil', 'ersveil-game', 'tidewatch', 'standing']);
    assert.match(box(el, 'ersveil').querySelector('.pkw').textContent, /^world · in use in this chat · 1 place · \d+(\.\d+)? (B|KB|MB)$/);
    assert.match(box(el, 'standing').querySelector('.pkw').textContent, /^add-on · offered in every chat · Standing data module/);
    assert.equal(box(el, 'standing').querySelector('[data-use]'), null);
    assert.equal(el.querySelectorAll('.pkbox[data-pack] [role="switch"]').length, 0, 'no per-pack switch on a format 4 page');
});

test('Use in this chat and Stop using turn a world or game on or off through the store; only one game is in use', async () => {
    const installed = await store(world(), ERS, TIDE);
    const { packsPage, sent } = mountPacks(installed);
    assert.equal(box(packsPage(), 'tidewatch').querySelector('[data-use]').textContent, 'Use in this chat');
    box(packsPage(), 'tidewatch').querySelector('[data-use]').click();
    await tick();
    assert.equal(installed.selected().game, 'tidewatch');
    assert.equal(box(packsPage(), 'tidewatch').querySelector('[data-use]').textContent, 'Stop using');
    assert.equal(box(packsPage(), 'ersveil-game').querySelector('[data-use]').textContent, 'Use in this chat');
    box(packsPage(), 'tidewatch').querySelector('[data-use]').click();
    await tick();
    assert.equal(installed.selected().game, null, 'Built-in');
    box(packsPage(), 'ersveil').querySelector('[data-use]').click();
    await tick();
    assert.equal(installed.selected().world, null, 'no world');
    assert.deepEqual(sent.filter(s => s[0] === 'c').map(s => [s[1], s[2]]), [['packs.on.tidewatch', true], ['packs.on.tidewatch', false], ['packs.on.ersveil', false]]);
});

test('the suggestion card: installed (Use it / Keep mine), not installed (Keep mine only), none once the game is the suggested one', async () => {
    let el = mountPacks(await store(suggesting('ersveil-game'), ERS, TIDE)).packsPage();
    assert.equal(el.querySelector('.cfm.rec'), null, 'the first game installed is selected: Ersveil rules is in use, nothing to suggest');
    const installed = await store(suggesting('ersveil-game'), TIDE, ERS);
    await installed.select('game', 'tidewatch');
    const picked = mountPacks(installed);
    el = picked.packsPage();
    assert.equal(el.querySelector('.cfm.rec b').textContent, 'This world suggests Ersveil rules');
    assert.deepEqual(buttons(el.querySelector('.cfm.rec')), ['Use it', 'Keep mine']);
    const missing = mountPacks(await store(suggesting('ersveil-game'), TIDE));
    el = missing.packsPage();
    assert.match(el.querySelector('.cfm.rec small').textContent, /^It is not installed\. Import it to use it; Ersveil plays with any game\.$/);
    assert.deepEqual(buttons(el.querySelector('.cfm.rec')), ['Keep mine']);
});

test('Use it picks the suggested game through the store; the card goes and the pair is read again', async () => {
    const installed = await store(suggesting('ersveil-game'), TIDE, ERS);
    await installed.select('game', 'tidewatch');
    const { packsPage, sent, ov } = mountPacks(installed);
    packsPage().querySelector('.cfm.rec .pri').click();
    await tick();
    assert.deepEqual(sent.filter(s => s[0] === 'c'), [['c', 'packs.on.ersveil-game', true]]);
    assert.deepEqual(installed.selected(), { world: 'ersveil', game: 'ersveil-game' });
    const el = ov.el.querySelector('.spage');
    assert.equal(el.querySelector('.cfm.rec'), null);
    assert.equal(box(el, 'ersveil-game').querySelector('[data-use]').textContent, 'Stop using');
});

test('Keep mine hides the card; the problem lines stay, pointing to Diagnostics', async () => {
    const installed = await store(suggesting('ersveil-game'), TIDE, ERS);
    await installed.select('game', 'tidewatch');
    const { packsPage, ov } = mountPacks(installed);
    packsPage();
    const lines = () => texts(ov.el.querySelector('.spage'), '.pkpair small');
    assert.ok(lines().some(t => t.startsWith('✕ Start date: Tidewatch rules has no month 10')));
    press(ov.el.querySelector('.spage .cfm.rec'), 'Keep mine');
    assert.equal(ov.el.querySelector('.spage .cfm.rec'), null);
    assert.ok(lines().includes('Play goes on: only these parts are switched off. Each is also listed under Diagnostics.'));
});

test('Keep mine is for that world: another world that suggests a game asks again', async () => {
    const other = { ...suggesting('ersveil-game'), id: 'tidewood', name: 'Tidewood' };
    const installed = await store(suggesting('ersveil-game'), other, TIDE, ERS);
    await installed.select('game', 'tidewatch');
    const { packsPage, ov } = mountPacks(installed);
    packsPage();
    press(ov.el.querySelector('.spage .cfm.rec'), 'Keep mine');
    assert.equal(ov.el.querySelector('.spage .cfm.rec'), null);
    box(ov.el.querySelector('.spage'), 'tidewood').querySelector('[data-use]').click();
    await tick();
    assert.equal(ov.el.querySelector('.spage .cfm.rec b').textContent, 'This world suggests Ersveil rules');
});

test('Remove asks first, for the one pack: the question names it, Keep it closes it, Remove takes it out and the list is read again', async () => {
    const installed = await store(world(), ERS, TIDE);
    const { packsPage, ov } = mountPacks(installed);
    packsPage();
    const now = () => ov.el.querySelector('.spage');
    box(now(), 'ersveil-game').querySelector('.pkacts .dng').click();
    assert.equal(now().querySelectorAll('.cfm').length, 1);
    assert.equal(now().querySelector('.cfm b').textContent, 'Remove Ersveil rules?');
    press(now().querySelector('.cfm'), 'Keep it');
    assert.equal(now().querySelectorAll('.cfm').length, 0);
    box(now(), 'tidewatch').querySelector('.pkacts .dng').click();
    now().querySelector('.cfm .dng').click();
    await tick(); await tick();
    assert.deepEqual(installed.list().map(p => p.id), ['ersveil', 'ersveil-game']);
    assert.equal(now().querySelectorAll('.cfm').length, 0);
});

test('"You and your start" is on What the suite tracks, after the boxes; Rank label is found by search; no group without a format 4 pack', async () => {
    const { page, settings } = mountPacks(await store(world(), ERS));
    assert.deepEqual(searchRows(settings.sections, 'rank').filter(hit => hit.section.id === 'start').map(hit => hit.row.label), ['Rank label']);
    assert.deepEqual(searchRows(settings.sections, 'starting money').map(hit => hit.row.label), ['Starting money']);
    const el = page('start');
    const gs = groups(el).filter(Boolean);
    assert.deepEqual(gs.slice(-1), ['You and your start']);
    const rows = el.querySelectorAll('.srow').filter(r => ['Rank label', 'Starting money', 'Starting items'].includes(r.querySelector('b')?.textContent));
    assert.equal(rows.length, 3);
    assert.match(rows[0].querySelector('small').textContent, /Blank: the game pack’s \(Ersveil rules: Guild rank\)$/);
    assert.match(rows[1].querySelector('small').textContent, /^For new chats, in the smallest coin. Blank: the game pack’s \(Ersveil rules: 40 copper\)$/);
    assert.match(rows[2].querySelector('small').textContent, /your list replaces the game pack’s \(Ersveil rules: none\)$/);
    const plain = mountPacks(await store()).page('start');
    assert.ok(!groups(plain).includes('You and your start'));
});

test('the Start rows write through the store: label, money and the items list; a bad money is refused and the old one stays; the hints follow a new game', async () => {
    const installed = await store(world(), ERS, TIDE);
    const { page, ov } = mountPacks(installed);
    page('start');
    const mountedRead = () => ov.show('start');
    const row = name => ov.el.querySelector('.spage').querySelectorAll('.srow').find(r => r.querySelector('b')?.textContent === name);
    const type = (input, value) => { input.value = value; input.dispatch('change'); };
    type(row('Rank label').querySelector('input'), 'Standing'); await tick();
    type(row('Starting money').querySelector('input'), '12'); await tick();
    row('Starting items').querySelector('button').click();
    type(activeEditWindow().querySelector('textarea'), 'Rope x2\nLantern'); await tick();
    editWindowButton('cancel').click();
    assert.deepEqual(installed.own.read(), { rankLabel: 'Standing', money: 12, items: [{ name: 'Rope', qty: 2 }, { name: 'Lantern', qty: 1 }] });
    type(row('Starting money').querySelector('input'), '1.5'); await tick();
    assert.equal(installed.own.read().money, 12);
    ov.show('packs');
    box(ov.el.querySelector('.spage'), 'tidewatch').querySelector('.pkhead').click();
    box(ov.el.querySelector('.spage'), 'tidewatch').querySelector('[data-use]').click();
    await tick(); mountedRead();
    assert.match(row('Rank label').querySelector('small').textContent, /Blank: the game pack’s \(Tidewatch rules: no rank\)$/);
});
