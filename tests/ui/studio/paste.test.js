// The Paste lore and places page: the preview a text gives, ticks and Tick all, one commit for the lot, a refusal that changes nothing, the words after
// adding, Undo giving the text back, Copy the format, and in Chromium the whole way from the Lore button to the exported book, at phone and desktop width.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { installFakeDom } from '../../helpers/ui-fake-dom.js';
import { openDoc } from '../../../studio/model/doc.js';
import { apply } from '../../../studio/model/edits.js';
import { PASTE_FORMAT } from '../../../studio/paste/read.js';
import { renderPage } from '../../../studio/views/paste.js';
import { ROOT, serve } from './serve.js';

const WORLD = { format: 4, kind: 'world', version: '1.0.0', name: 'W', requires: { suite: '^0.1' }, content: {
    placeKinds: { town: 'town' }, regions: [{ id: 'low', name: 'The Lowlands' }],
    places: [{ id: 'ford', name: 'Ford Hill', kind: 'town', region: 'low', x: 0, y: 0, note: 'Old note.' }, { id: 'den', name: 'Den Hill', kind: 'town', region: 'low', x: 9, y: 0, hidden: true }],
    lore: [{ title: 'Ford Hill', keys: ['Ford Hill'], text: 'Old text.' }] } };
const TEXT = 'Millbrook\nKind: town\nRegion: The Lowlands\nNote: Mill town; flour and quarrels.\nCheap: flour\nLore: A mill town.\n\nFord Hill\nNote: New note.\n\nDen Hill: Thieves.\n\nJust a sentence. And one more.';
const wait = ms => new Promise(done => setTimeout(done, ms));

let count = 0;
function setup({ world = WORLD, refuse = false } = {}) {
    installFakeDom();
    const first = openDoc({ doc: { id: `w-${++count}`, ...structuredClone(world) } }); // (the page keeps a text per pack id)
    const me = { doc: first, first, commits: 0 };
    me.draw = () => {
        me.root = document.createElement('div');
        me.root.append(...renderPage({ doc: me.doc.doc, kind: 'world', keep: () => ({}), go: () => {}, say: () => {},
            commit: patches => { if (refuse) return { ok: false, refusal: 'No.' }; const made = apply(me.doc, patches); if (made.ok) { me.doc = made.doc; me.commits += 1; me.draw(); } return made; } }).filter(Boolean));
        return me.root;
    };
    me.type = async text => { const box = me.root.querySelector('.st-pastebox'); box.value = text; box.dispatchEvent(new Event('input')); await wait(300); };
    me.pieces = () => me.root.querySelectorAll('.st-piece').map(piece => [piece.querySelector('b').textContent, piece.querySelectorAll('.st-offer').map(row => `${row.querySelector('input').checked ? 'x' : '-'} ${row.querySelector('b').textContent}`)]);
    me.draw();
    return me;
}

test('the preview: each piece, what is ticked, old and new, the narrator’s lines, and what is not used', async () => {
    const me = setup();
    assert.equal(me.root.querySelectorAll('.st-piece').length, 0);
    await me.type(TEXT);
    assert.deepEqual(me.pieces(), [['Millbrook', ['- Make the place', 'x New lore entry']], ['Ford Hill', ['- Note, in place of what is there']], ['Den Hill', ['- New lore entry']]]);
    const [mill, ford] = me.root.querySelectorAll('.st-piece');
    assert.match(mill.textContent, /A new place · town · The Lowlands/);
    assert.match(mill.textContent, /Position guessed: .* drag it on the map/);
    assert.deepEqual(mill.querySelectorAll('.st-told p').map(node => node.textContent), ['Here: Millbrook — Mill town; flour and quarrels.', 'Cheap here: flour.']);
    assert.match(ford.querySelector('.st-was').textContent, /Old note\./);
    assert.match(me.root.querySelector('.st-unused').textContent, /Not used · 1Just a sentence\. And one more\./);
    assert.equal(me.root.querySelector('.st-addall').textContent, 'Add 1 to the pack');
    assert.equal(me.commits, 0);
});

test('a region’s card: what its towns are told and, apart from it, what its open country is', async () => {
    const me = setup({ world: { ...WORLD, content: { ...WORLD.content, placeKinds: { town: 'town', wood: 'none' }, places: [...WORLD.content.places, { id: 'w', name: 'Dark Wood', kind: 'wood', region: 'low', x: 5, y: 5 }] } } });
    await me.type('The Lowlands\nBeasts: boars');
    const told = () => me.root.querySelectorAll('.st-told').map(node => node.textContent);
    assert.deepEqual(told(), ['The narrator is then told in its townsNothing: it has no goods.', 'And in its open countryBeasts here, among others: boars. None need appear.In this pack: Dark Wood. And at such places the story makes.']);
    const bare = setup();
    await bare.type('The Lowlands\nBeasts: boars');
    assert.match(bare.root.querySelectorAll('.st-told')[1].textContent, /No place of this pack there is open country/);
});

test('Tick all leaves a hidden place’s entry alone; adding is one commit, says how to use it, and Undo gives the text back', async () => {
    const me = setup();
    await me.type('Dell: A dell.');
    const box = me.root.querySelector('.st-pastebox');
    box.value = TEXT;
    box.dispatchEvent(new Event('input'));
    me.root.querySelector('.st-addall').click(); // pressed before the preview caught up: it is drawn, and nothing goes in yet
    assert.deepEqual([me.commits, me.pieces().length], [0, 3]);
    me.root.querySelector('.st-tickall').click();
    assert.deepEqual(me.pieces().flatMap(([, rows]) => rows.map(row => row[0])), ['x', 'x', 'x', '-']);
    me.root.querySelector('.st-addall').click();
    assert.equal(me.commits, 1);
    assert.deepEqual([me.doc.doc.content.places.length, me.doc.doc.content.lore.length, me.doc.doc.content.places[0].note], [3, 2, 'New note.']);
    const done = me.root.querySelector('.st-done').textContent;
    assert.match(done, /Added: 1 new place, 1 new lore entry and 1 changed place.*One Undo.*press Export lorebook.*Create the lorebook from this pack in Settings › Packs.*Update the lorebook/s);
    assert.equal(me.root.querySelector('.st-pastebox').value, '');
    me.draw(); // the check landing draws the page again
    assert.ok(me.root.querySelector('.st-done'));
    me.doc = me.first; // Undo
    me.draw();
    assert.equal(me.root.querySelector('.st-done'), null);
    assert.equal(me.root.querySelector('.st-pastebox').value, TEXT);
});

test('a refusal, the checker’s or the Studio’s, changes nothing, says why and keeps the text', async () => {
    const full = { ...WORLD, content: { ...WORLD.content, lore: Array.from({ length: 600 }, (_, n) => ({ title: `T${n}`, keys: [`T${n}`], text: 'x' })) } };
    for (const [me, why] of [[setup({ world: full }), /Nothing was added\. The pack check says: .*at most 600 entries/], [setup({ refuse: true }), /Nothing was added\. No\./]]) {
        await me.type('Dell: A dell.');
        me.root.querySelector('.st-addall').click();
        assert.match(me.root.querySelector('.st-preview .st-problem').textContent, why);
        assert.deepEqual([me.commits, me.root.querySelector('.st-pastebox').value], [0, 'Dell: A dell.']);
    }
});

test('in the page: from Lore to the box, the preview, one Undo, the exported book, and nothing overflows', async (t) => {
    let chromium, browser;
    try { ({ chromium } = await import('playwright')); browser = await chromium.launch(); } catch (err) { if (process.env.CI === 'true') throw err; return t.skip(`Playwright browser unavailable: ${String(err.message).split('\n')[0]}`); }
    const { server, port } = await serve();
    try {
        for (const width of [390, 1280]) {
            const context = await browser.newContext({ viewport: { width, height: 900 }, acceptDownloads: true, permissions: ['clipboard-read', 'clipboard-write'] });
            const page = await context.newPage();
            const errors = [];
            page.on('pageerror', err => errors.push(err.message));
            await page.goto(`http://127.0.0.1:${port}/studio/index.html`);
            await page.waitForSelector('.st-app .st-start');
            await page.setInputFiles('.st-file', path.join(ROOT, 'examples/packs/ersveil/pack.json'));
            await page.waitForSelector('.st-foot:not([hidden])');
            const lists = () => page.evaluate(() => { const { places, lore } = globalThis.storySuiteStudio.state.packs.world.doc.content; return [places.length, lore.length]; });
            const was = await lists();
            await page.evaluate(() => globalThis.storySuiteStudio.show('lore'));
            await page.click('.st-gopaste');
            await page.click('.st-copyformat');
            await page.waitForFunction(() => /Copied/.test(document.querySelector('.st-paste').textContent));
            const copied = await page.evaluate(() => navigator.clipboard.readText());
            assert.ok(copied.startsWith(PASTE_FORMAT) && /My pack’s regions: Highmark Empire, /.test(copied));
            await page.fill('.st-pastebox', 'Quillmere\nKind: town\nRegion: Highmark Empire\nNote: A town of reeds.\nLore: Reeds and eels.');
            await page.waitForSelector('.st-piece');
            assert.equal(await page.evaluate(() => { const main = document.querySelector('.smain'); return main.scrollWidth - main.clientWidth; }), 0, `no sideways scroll at ${width}`);
            await page.click('.st-offer[data-offer="make"] .st-tick');
            // (the typed text and the ticks stay while another part is looked at)
            await page.evaluate(() => globalThis.storySuiteStudio.show('map'));
            await page.evaluate(() => globalThis.storySuiteStudio.show('paste'));
            await page.click('.st-addall');
            await page.waitForSelector('.st-done');
            assert.deepEqual(await lists(), [was[0] + 1, was[1] + 1]);
            const [download] = await Promise.all([page.waitForEvent('download'), page.click('.st-app button:has-text("' + (width === 390 ? 'Lore' : 'Export lorebook') + '"):visible')]);
            const book = JSON.parse(fs.readFileSync(await download.path(), 'utf8'));
            const entry = Object.values(book.entries).find(({ comment }) => comment === 'Quillmere');
            assert.deepEqual([entry.key, entry.content], [['Quillmere'], 'Reeds and eels.']);
            await page.evaluate(() => globalThis.storySuiteStudio.state.packs.world.undo());
            assert.deepEqual(await lists(), was);
            assert.match(await page.inputValue('.st-pastebox'), /^Quillmere/);
            assert.deepEqual(errors, []);
            await context.close();
        }
    } finally { await browser.close(); await new Promise(done => server.close(done)); }
});
