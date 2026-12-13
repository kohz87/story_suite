// The Lore check page: its lists and what each row says, the record and field each opens, Start entry, Show all, the words when there is
// nothing to say, and in Chromium the whole way from the nav to a started entry open at its text, with no overflow on a phone.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { installFakeDom } from '../../helpers/ui-fake-dom.js';
import { openDoc } from '../../../studio/model/doc.js';
import { apply } from '../../../studio/model/edits.js';
import { renderPage } from '../../../studio/views/lore-check.js';
import { ROOT, serve } from './serve.js';

const town = (name, more = {}) => ({ name, kind: 'town', region: 'fen', note: 'A place.', ...more });
const WORLD = { id: 'w', format: 4, kind: 'world', content: {
    regions: [{ id: 'fen', name: 'The Fen' }],
    places: [town('Ford', { note: '' }), town('Auvoth'), town('Auvoth Depths', { kind: 'site' }), town('Inn', { makes: ['ale'] }), town('Blank')],
    lore: [{ title: 'Auvoth', keys: ['Auvoth', 'coin', 'king'], text: 'x'.repeat(2500) }, { title: 'Inn', keys: ['Inn'], text: 'Ale.' }, { title: 'Blank', keys: ['Blank'], text: '' }, { title: 'Guild', keys: ['auvoth'], text: 'A guild.' }],
} };

function setup(world = WORLD, refuse = false) {
    installFakeDom();
    const me = { doc: openDoc({ doc: structuredClone(world) }), went: [], keeps: {} };
    me.draw = () => {
        const root = document.createElement('div');
        root.append(...renderPage({ doc: me.doc.doc, kind: 'world', keep: id => (me.keeps[id] ??= {}), go: (...args) => me.went.push(args),
            commit: patches => { if (refuse) return { ok: false, refusal: 'No.' }; const made = apply(me.doc, patches); if (made.ok) me.doc = made.doc; return made; } }).filter(Boolean));
        return root;
    };
    return me;
}
const list = (root, id) => root.querySelector(`[data-list="${id}"]`);
const rows = (root, id) => list(root, id).querySelectorAll('.st-tip').map(row => [row.querySelector('b').textContent, ...row.querySelectorAll('small').map(node => node.textContent)]);

test('each list says what it found, and each row opens the record at the field to fill in', () => {
    const me = setup();
    const root = me.draw();
    assert.deepEqual(root.querySelectorAll('.st-tipgrp .gt').map(node => node.textContent), ['Places with no note · 1', 'Capitals, cities and towns with no lore entry · 2', 'Regions that don’t say what is cheap or dear · 1', 'Lore entries whose keys may fire too often · 3', 'Very long lore entries · 1']);
    assert.deepEqual(rows(root, 'notes'), [['Ford', 'town · The Fen']]);
    assert.deepEqual(rows(root, 'entries'), [['Ford', 'town · The Fen'], ['Blank', 'town · The Fen', 'Its entry has no text yet']]);
    assert.deepEqual(rows(root, 'regions'), [['The Fen', '4 settlements, 1 with goods of its own']]);
    assert.deepEqual(rows(root, 'keys'), [['Auvoth', '“coin”, “king”: everyday words', '“Auvoth”: also a key of Guild', '“Auvoth”: part of the place name Auvoth Depths'], ['Inn', '“Inn”: an everyday word'], ['Guild', '“auvoth”: also a key of Auvoth', '“auvoth”: part of the place name Auvoth Depths']]);
    assert.deepEqual(rows(root, 'long'), [['Auvoth', '2,500 characters, about 630 tokens']]);
    for (const id of ['notes', 'regions', 'keys', 'long']) list(root, id).querySelector('.st-tip-go').click();
    list(root, 'entries').querySelector('.st-tip-go').click();
    list(root, 'entries').querySelector('.st-tip-place').click();
    assert.deepEqual(me.went, [['map', 'places.0', ['note']], ['map', 'regions.0', ['makes']], ['lore', 'lore.0', ['keys']], ['lore', 'lore.0', ['text']], ['lore', 'lore.2', ['text']], ['map', 'places.0', ['note']]]);
    assert.match(root.querySelector('.st-tip-ai').textContent, /Writing places, notes and lore/);
});

test('Start entry adds the entry with its title and key and opens it at its text; a refusal opens nothing', () => {
    const me = setup();
    list(me.draw(), 'entries').querySelector('.st-tip-start').click();
    assert.deepEqual(me.doc.doc.content.lore.at(-1), { title: 'Ford', keys: ['Ford'], text: '' });
    assert.deepEqual(me.went, [['lore', 'lore.4', ['text']]]);
    const refused = setup(WORLD, true);
    list(refused.draw(), 'entries').querySelector('.st-tip-start').click();
    assert.deepEqual(refused.went, []);
});

test('a long list shows the first eight until Show all, which a redraw keeps', () => {
    const me = setup({ ...WORLD, content: { places: Array.from({ length: 12 }, (_, n) => ({ name: `Isle ${n}`, kind: 'site' })) } });
    const root = me.draw();
    assert.equal(rows(root, 'notes').length, 8);
    assert.equal(list(root, 'notes').querySelector('.st-more').textContent, 'Show all 12');
    list(root, 'notes').querySelector('.st-more').click();
    assert.equal(rows(root, 'notes').length, 12);
    assert.equal(rows(me.draw(), 'notes').length, 12);
});

test('with nothing to say the page says so', () => {
    assert.match(setup({ content: { places: [town('Inn', { region: undefined })], lore: [{ title: 'Inn', keys: ['The Inn'], text: 'Ale.' }] } }).draw().textContent, /Nothing to add/);
    assert.match(setup({ content: {} }).draw().textContent, /Nothing to check yet/);
});

test('in the page: the nav opens it, Start entry lands in the new entry\'s text box, Undo takes it back, and nothing overflows', async (t) => {
    let chromium, browser;
    try { ({ chromium } = await import('playwright')); browser = await chromium.launch(); } catch (err) { if (process.env.CI === 'true') throw err; return t.skip(`Playwright browser unavailable: ${String(err.message).split('\n')[0]}`); }
    const { server, port } = await serve();
    try {
        for (const width of [390, 1280]) {
            const page = await browser.newPage({ viewport: { width, height: 900 } });
            const errors = [];
            page.on('pageerror', err => errors.push(err.message));
            await page.goto(`http://127.0.0.1:${port}/studio/index.html`);
            await page.waitForSelector('.st-app .st-start');
            await page.setInputFiles('.st-file', path.join(ROOT, 'examples/packs/ersveil/pack.json'));
            await page.waitForSelector('.st-foot:not([hidden])');
            await page.evaluate(() => globalThis.storySuiteStudio.show('lore-check'));
            await page.waitForSelector('.st-tipgrp');
            assert.deepEqual(await page.evaluate(() => { const main = document.querySelector('.smain'); return main.scrollWidth - main.clientWidth; }), 0, `no sideways scroll at ${width}`);
            const name = await page.textContent('[data-list="entries"] .st-tip b');
            const count = JSON.parse(fs.readFileSync(path.join(ROOT, 'examples/packs/ersveil/pack.json'), 'utf8')).content.lore.length;
            await page.click('[data-list="entries"] .st-tip-start');
            await page.waitForSelector(`section.st-rec[data-rec="lore.${count}"]`);
            assert.equal(await page.textContent(`section.st-rec[data-rec="lore.${count}"] .st-entryhead b`), name);
            assert.equal(await page.evaluate(() => document.activeElement.closest('[data-key]')?.dataset.key), 'text');
            await page.evaluate(() => globalThis.storySuiteStudio.state.packs.world.undo());
            assert.equal(await page.evaluate(() => globalThis.storySuiteStudio.state.packs.world.doc.content.lore.length), count);
            assert.deepEqual(errors, []);
            await page.close();
        }
    } finally { await browser.close(); await new Promise(done => server.close(done)); }
});
