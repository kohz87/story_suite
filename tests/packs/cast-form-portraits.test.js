// A world cast entry's form may name a picture (`forms[n].portrait`): checked as the entry's own, imported, zipped and counted with the cast's, and reported
// when it is missing; the shipped Arsveil-Type0 zip brings Moonlily's moon form.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createPacksPart } from '../../packs/index.js';
import { readPackZip } from '../../packs/bundle.js';
import { castPortraitNames, packPortraitNames } from '../../packs/portrait-names.js';
import { checkWorldCast } from '../../packs/validate/world-pack-parts/cast-world.js';
import { validatePack } from '../../packs/validate.js';
import { exportZip } from '../../studio/export.js';
import { fakeSettings } from './helpers/fake-settings.js';
import { pack } from './helpers/fixtures.js';
import { fakeFiles, picked, webp } from './helpers/portraits.js';

const moth = (extra = {}) => ({ name: 'Moth', look: 'A great frost moth.', body: 'own', ...extra });
const person = (id, forms, portrait) => ({ kind: 'companion', id, name: id[0].toUpperCase() + id.slice(1), role: 'A friend.', look: 'Look.', start: { place: 'Docks', goal: 'A goal.' }, ...(portrait ? { portrait } : {}), ...(forms ? { forms } : {}) });
const check = record => { const warnings = []; return { kept: checkWorldCast([record], 'p', () => {}, (...w) => warnings.push(w), true), warnings }; };
const setup = () => {
    const files = fakeFiles();
    const { part, packs } = createPacksPart({ settings: fakeSettings(), portraitFiles: files });
    return { files, packs, url: (id, file) => part.queries['packs.portrait']({}, { pack: id, file }) };
};

test('a form\'s portrait is a picture file name, checked as the entry\'s own; one without it is as before', () => {
    const good = check(person('wren', [moth({ portrait: 'wren-moth.webp' }), { name: 'Glow', look: 'A glow.' }]));
    assert.deepEqual(good.warnings, []);
    assert.deepEqual(good.kept[0].forms, [moth({ portrait: 'wren-moth.webp' }), { name: 'Glow', look: 'A glow.' }]);
    for (const bad of ['../moth.webp', 'moth.gif', 'moth', '', 7, null, 'https://x.invalid/a.webp', 'a b.webp']) {
        const own = check(person('wren', null, undefined));
        assert.equal(own.kept.length, 1);
        const form = check(person('wren', [moth({ portrait: bad })]));
        assert.equal(form.kept.length, 0, String(bad));
        assert.match(form.warnings[0][1], /forms\[0\]\.portrait$/);
        assert.match(form.warnings[0][2], /must be the name of an image file beside the pack/);
        assert.equal(check({ ...person('wren'), portrait: bad }).kept.length, 0, `the entry's own refuses ${bad} too`);
    }
});

test('the picture names hold each person\'s own, then their forms\', each file once; a form\'s counts for the pack\'s limit', () => {
    const doc = pack({ content: { cast: [person('wren', [moth({ portrait: 'wren-moth.webp' }), { name: 'Twin', look: 'The same.', portrait: 'wren.webp' }], 'wren.webp'), person('tam', null, 'tam.webp')] } });
    assert.deepEqual(castPortraitNames(doc), ['wren.webp', 'wren-moth.webp', 'tam.webp']);
    assert.deepEqual(packPortraitNames(doc), castPortraitNames(doc));
    const lore = n => Array.from({ length: n }, (_, i) => ({ title: `Figure ${i}`, keys: [`key${i}`], text: 'Someone.', portrait: `f${i}.webp`, names: [`Figure Number${i}x`] }));
    const full = n => validatePack(JSON.stringify(pack({ content: { cast: [person('wren', [moth({ portrait: 'wren-moth.webp' })], 'wren.webp')], lore: lore(n) } })));
    assert.equal(full(62).ok, true, '62 figures, her own and her form\'s: 64 files');
    assert.match(JSON.stringify(full(63).errors), /names 65 different picture files/);
});

test('an import stores the form\'s picture, says when it is missing, and still refuses a file no one names', async () => {
    const { packs, url } = setup();
    const doc = pack({ content: { cast: [person('wren', [moth({ portrait: 'wren-moth.webp' })], 'wren.webp')] } });
    const first = await packs.install(doc, { files: [picked('wren.webp', webp()), picked('stray.webp', webp(300, 3))] });
    assert.deepEqual(first.portraits.stored, ['wren.webp']);
    assert.deepEqual(first.portraits.missing, ['wren-moth.webp']);
    assert.match(first.portraits.refused[0].message, /stray\.webp/);
    assert.equal(url(doc.id, 'wren-moth.webp'), null);
    const second = await packs.install(doc, { files: [picked('wren-moth.webp', webp(400, 5))] });
    assert.deepEqual(second.portraits.stored, ['wren-moth.webp']);
    assert.deepEqual(second.portraits.missing, []);
    assert.match(url(doc.id, 'wren-moth.webp'), /^\/user\/files\/storysuite-portrait-/);
});

test('a zip the Studio writes holds the form\'s picture and an import reads it back', async () => {
    const doc = pack({ content: { cast: [person('wren', [moth({ portrait: 'wren-moth.webp' })], 'wren.webp')] } });
    const out = exportZip({ text: JSON.stringify(doc), doc, portraits: [{ name: 'wren.webp', bytes: webp() }, { name: 'wren-moth.webp', bytes: webp(400, 5) }] });
    assert.deepEqual(out.missing, []);
    const read = await readPackZip(out.bytes);
    assert.equal(read.ok, true, read.message);
    assert.deepEqual(read.files.map(file => file.name), ['wren.webp', 'wren-moth.webp']);
    assert.deepEqual(exportZip({ text: JSON.stringify(doc), doc, portraits: [] }).missing, ['wren.webp', 'wren-moth.webp']);
});

test('the shipped Arsveil-Type0 zip imports with Moonlily\'s moon form', async () => {
    const { packs, url, files } = setup();
    const read = await readPackZip(new Uint8Array(readFileSync(new URL('../../examples/packs/arsveil-type0.zip', import.meta.url))));
    const done = await packs.install(read.text, { files: read.files });
    assert.equal(done.ok, true, JSON.stringify(done.errors));
    assert.deepEqual([done.portraits.stored.length, done.portraits.missing, done.portraits.refused], [64, [], []]);
    const moonlily = packs.packs().find(item => item.id === done.id).content.cast.find(item => item.id === 'moonlily');
    assert.equal(moonlily.forms[0].portrait, 'moonlily-moon.webp');
    assert.ok(url(done.id, 'moonlily-moon.webp'));
    assert.notEqual(url(done.id, 'moonlily-moon.webp'), url(done.id, 'moonlily.webp'));
    assert.ok(files);
});
