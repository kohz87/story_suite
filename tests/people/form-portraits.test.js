// The pictures of a person's forms kept in their dossier (portrait/form-portraits.js): which rows are sound, which picture shows, the reader's set and removed
// ones (a file, or image data when no file can be written), a bundle's round trip, an import and two records made one. A person without any stores no field.
import test from 'node:test';
import assert from 'node:assert/strict';
import { applyStaleNpcLifecycle, createNpcRecord, normalizeNpcRecord } from '../../modules/people/core/core.js';
import { consolidateAliasLinkedNpcDuplicates } from '../../modules/people/core/core-merge-aliases.js';
import { decodeNpcStateBundle, encodeNpcStateBundle, mergeImportedDossierState } from '../../modules/people/bundle/bundle.js';
import { portraitUrl } from '../../modules/people/storysuite-v2.js';
import { portraitFileRecordFor } from '../../modules/people/portrait/portrait-file.js';
import { formPortraitOf, formPortraitRows, formPortraitsByName } from '../../modules/people/portrait/form-portraits.js';
import { applyCastFormPortrait, castFormsWanting, dossierFormFor } from '../../modules/people/dossier/cast-dossier.js';
import { dropFormPortrait, keepFormPortrait } from '../../modules/people/runtime/form-portrait-keep.js';

globalThis.__npcMock ??= { extensionSettings: {}, context: {}, saveSettingsCalls: 0 };   // the host stubs read it when the storage's imports load
const { portraitFilesFromBundle, portraitFilesInlined } = await import('../../modules/people/runtime/bundle-portraits.js');

const bytes = n => Uint8Array.from({ length: 40 }, (_, i) => (i * n) % 251);
const picture = n => portraitFileRecordFor(bytes(n), 'image/webp');
const dataUrl = n => `data:image/webp;base64,${Buffer.from(bytes(n)).toString('base64')}`;
const FOX = { name: 'Fox', appearance: 'Red fur.', body: 'own' };
const mira = (extra = {}) => normalizeNpcRecord({ ...createNpcRecord('Mira'), appearanceForms: [FOX, { name: 'Moth', appearance: 'Grey wings.', body: 'own' }], portrait: picture(1), ...extra });
const CAST = { castFrom: { key: 'vale:mira', pack: 'vale', id: 'mira', packName: 'Vale' } };

test('only sound rows are kept, one a form; a person without any has no field', () => {
    const row = { form: 'Fox', ...picture(2) };
    assert.deepEqual(formPortraitRows([row, { ...picture(3), form: 'FOX' }, { form: 'Moth', removed: true, path: 'x' }, { form: 'A', ...picture(4), path: 'https://x.invalid/a.webp' }, { form: 'B', dataUrl: dataUrl(2) }, picture(5), null]),
        [row, { form: 'Moth', removed: true }]);
    assert.deepEqual(mira({ formPortraits: [row] }).formPortraits, [row]);
    for (const none of [undefined, null, [], {}, [{ form: 'Fox' }]]) assert.equal('formPortraits' in mira({ formPortraits: none }), false);
});

test('the form they are in now shows its picture, in any case; their own body, a removed one and an unknown form show the main portrait', () => {
    const npc = mira({ formPortraits: [{ form: 'Fox', ...picture(2) }, { form: 'Moth', removed: true }] });
    const url = extra => { const now = { ...npc, ...extra }; return portraitUrl(now, formPortraitsByName(now)); };
    assert.equal(url({ currentForm: 'fox' }), picture(2).path);
    assert.equal(formPortraitOf({ ...npc, currentForm: 'fox' }).path, picture(2).path);
    for (const extra of [{}, { currentForm: 'Moth' }, { currentForm: 'Hawk' }]) assert.equal(url(extra), picture(1).path, JSON.stringify(extra));
    assert.equal(formPortraitOf({ ...npc, currentForm: 'Fox', currentFormUnknown: true }), null);
    const mine = formPortraitsByName(npc, { fox: { form: 'Fox', dataUrl: dataUrl(3) } });
    assert.deepEqual(Object.keys(mine), ['Fox']);
    assert.equal(mine.Fox.dataUrl, dataUrl(3), 'the reader\'s image data goes before a file');
});

test('the reader\'s picture: a file goes in the dossier, image data stays beside it over the row that was there, and a removal is marked for a pack person only', () => {
    for (const [extra, mark] of [[CAST, [{ form: 'Fox', removed: true }]], [{}, undefined]]) {
        const state = { npcs: [mira({ ...extra, formPortraits: [{ form: 'Fox', ...picture(2) }] })], formPortraitAssets: {} };
        const her = () => state.npcs[0];
        keepFormPortrait(state, her(), 'Fox', { ...picture(3), form: 'Fox' }, () => true);
        assert.deepEqual([her().formPortraits.map(row => row.path), state.formPortraitAssets], [[picture(3).path], {}]);
        keepFormPortrait(state, her(), 'Fox', { form: 'Fox', dataUrl: dataUrl(4) }, () => true);
        assert.deepEqual(her().formPortraits.map(row => row.path), [picture(3).path], 'no removed mark, no lost row: a reload without the image data still has it');
        assert.equal(formPortraitsByName(her(), state.formPortraitAssets[her().id]).Fox.dataUrl, dataUrl(4), 'the new one is shown');
        assert.deepEqual(castFormsWanting(her(), state.formPortraitAssets[her().id]), extra === CAST ? ['Moth'] : [], 'and the pack gives none for that form');
        assert.equal(dropFormPortrait(state, her(), 'Fox'), true);
        assert.deepEqual([her().formPortraits, state.formPortraitAssets], [mark, {}]);
        assert.equal(dropFormPortrait(state, her(), 'Fox'), false);
    }
});

test('at most eight pictures a person: those of forms that are gone give way, else it is refused', () => {
    const rows = Array.from({ length: 8 }, (_, n) => ({ form: `Shape ${n}`, ...picture(n + 10) }));
    const state = { npcs: [mira({ formPortraits: rows })] };
    assert.throws(() => keepFormPortrait(state, state.npcs[0], 'Fox', { ...picture(3), form: 'Fox' }, () => true), /at most 8 form portraits/);
    keepFormPortrait(state, state.npcs[0], 'Fox', { ...picture(3), form: 'Fox' }, name => name !== 'Shape 4');
    assert.equal(state.npcs[0].formPortraits.length, 8);
    assert.equal(state.npcs[0].formPortraits.some(row => row.form === 'Shape 4'), false);
});

test('a first picture kept as image data marks nothing: once it is lost, the pack\'s is offered again', () => {
    const state = { npcs: [mira(CAST)], formPortraitAssets: {} };
    keepFormPortrait(state, state.npcs[0], 'Fox', { form: 'Fox', dataUrl: dataUrl(4) }, () => true);
    assert.equal('formPortraits' in state.npcs[0], false);
    assert.deepEqual(castFormsWanting(state.npcs[0], state.formPortraitAssets[state.npcs[0].id]), ['Moth']);
    assert.deepEqual(castFormsWanting(state.npcs[0]), ['Fox', 'Moth']);
});

const shapes = count => Array.from({ length: count }, (_, n) => ({ form: `Shape ${n}`, ...picture(n + 10) }));
const pathsOf = npc => Object.fromEntries((npc.formPortraits ?? []).map(row => [row.form, row.path ?? 'removed']));

test('a pack picture is given only while there is room, and removed marks do not count', () => {
    const marks = Array.from({ length: 8 }, (_, n) => ({ form: `Gone ${n}`, removed: true }));
    const seven = mira({ ...CAST, formPortraits: [...marks, ...shapes(7)] });
    assert.equal(seven.formPortraits.length, 15);
    const eight = applyCastFormPortrait(seven, 'Fox', picture(3));
    assert.deepEqual(pathsOf(eight), { ...pathsOf(seven), Fox: picture(3).path }, 'added, nothing lost');
    assert.deepEqual(castFormsWanting(eight), [], 'no room for Moth\'s');
    assert.equal(applyCastFormPortrait(eight, 'Moth', picture(4)), eight);
    assert.deepEqual(castFormsWanting(seven, { hawk: { form: 'Hawk', dataUrl: dataUrl(5) } }), [], 'the reader\'s image data counts too');
});

test('an import adds pictures only while there is room and never pushes one out', () => {
    const target = mira({ formPortraits: shapes(7) });
    const merge = (extra, assets = {}, own = {}) => mergeImportedDossierState({ npcs: [target], formPortraitAssets: { [target.id]: own } }, { npcs: [mira(extra)], formPortraitAssets: { [target.id]: assets } });
    const both = merge({ formPortraits: [{ form: 'Shape 6', ...picture(30) }, { form: 'Fox', ...picture(2) }, { form: 'Moth', ...picture(3) }, { form: 'Hawk', removed: true }] });
    assert.deepEqual(pathsOf(both.npcs[0]), { ...pathsOf(target), 'Shape 6': picture(30).path, Fox: picture(2).path, Hawk: 'removed' });
    const image = name => ({ [name.toLowerCase()]: { form: name, dataUrl: dataUrl(6) } });
    const held = merge({}, { ...image('Fox'), ...image('Moth') });
    assert.deepEqual([pathsOf(held.npcs[0]), Object.keys(held.formPortraitAssets[target.id])], [pathsOf(target), ['fox']]);
    const full = merge({ formPortraits: [{ form: 'Fox', ...picture(2) }] }, image('Moth'), image('Hawk'));
    assert.deepEqual([pathsOf(full.npcs[0]), Object.keys(full.formPortraitAssets[target.id])], [pathsOf(target), ['hawk']]);
});

test('a pack form whose name gained or lost a last part in brackets is the dossier\'s one form that fits, and no other', () => {
    const named = (own, form, pack = [form]) => dossierFormFor({ appearanceForms: own.map(name => ({ name })) }, pack, form);
    assert.equal(named(['Moon form (new and full moon)'], 'Moon form'), 'Moon form (new and full moon)');
    assert.equal(named(['moon form'], 'Moon form (full moon)'), 'moon form');
    assert.equal(named(['Moon form (full)', 'Moon form'], 'Moon form'), 'Moon form', 'the same name goes first');
    assert.equal(named(['Moon form (full)', 'Moon form (new)'], 'Moon form'), '', 'two fit');
    assert.equal(named(['Moon form'], 'Moon form (new)', ['Moon form (new)', 'Moon form (full)']), '', 'two of the pack\'s fit');
    assert.equal(named(['Moon form (new)'], 'Moon form (full)'), '', 'two different tails');
    assert.equal(named(['Moonlit form', '(new)'], 'Moon form'), '');
});

test('a bundle from before files every form picture; one whose file cannot be written stays image data, and the chat keeps its own file', async t => {
    let works = true;
    t.mock.method(globalThis, 'fetch', async url => (url === '/api/files/verify' ? { ok: true, json: async () => ({}) } : { ok: works, json: async () => ({}) }));
    const old = { npcs: [mira()], formPortraitAssets: { [mira().id]: { fox: { form: 'Fox', dataUrl: dataUrl(6), mime: 'image/webp', sourceName: 'fox.png' } } } };
    const target = { npcs: [mira({ formPortraits: [{ form: 'Fox', ...picture(2) }] })] };
    const good = await portraitFilesFromBundle(old, {});
    assert.deepEqual([pathsOf(good.npcs[0]), good.npcs[0].formPortraits[0].sourceName, good.formPortraitAssets], [{ Fox: picture(6).path }, 'fox.png', {}]);
    assert.deepEqual(pathsOf(mergeImportedDossierState(target, good).npcs[0]), { Fox: picture(6).path });
    works = false;
    const bad = mergeImportedDossierState(target, await portraitFilesFromBundle(old, {}));
    assert.deepEqual([pathsOf(bad.npcs[0]), bad.formPortraitAssets[mira().id].fox.dataUrl], [{ Fox: picture(2).path }, dataUrl(6)]);
});

test('a bundle carries the pictures themselves and an import files them again; a gone file leaves nothing; a removal travels', async t => {
    const files = new Map([[picture(1).path, bytes(1)], [picture(2).path, bytes(2)]]);
    t.mock.method(globalThis, 'fetch', async (url, options = {}) => {
        if (url === '/api/files/verify') return { ok: true, json: async () => Object.fromEntries(JSON.parse(options.body).urls.map(path => [path, files.has(path)])) };
        if (url === '/api/files/upload') { const { name, data } = JSON.parse(options.body); files.set(`/user/files/${name}`, Uint8Array.from(Buffer.from(data, 'base64'))); return { ok: true, json: async () => ({}) }; }
        return files.has(url) ? { ok: true, arrayBuffer: async () => files.get(url).buffer.slice(0) } : { ok: false };
    });
    const npc = mira({ ...CAST, formPortraits: [{ form: 'Fox', ...picture(2) }, { form: 'Moth', removed: true }] });
    const out = await portraitFilesInlined({ npcs: [npc] });
    assert.deepEqual(out.npcs[0].formPortraits, [{ form: 'Moth', removed: true }]);
    assert.equal(out.formPortraitAssets[npc.id].fox.dataUrl, dataUrl(2));
    const decoded = decodeNpcStateBundle(encodeNpcStateBundle(out, { chatKey: 'chat:a' }));
    files.clear();
    const back = await portraitFilesFromBundle(decoded.state, {});
    assert.deepEqual(new Map(back.npcs[0].formPortraits.map(row => [row.form, row.path ?? 'removed'])), new Map([['Fox', picture(2).path], ['Moth', 'removed']]));
    assert.ok(files.has(picture(2).path), 'written again');
    assert.deepEqual(back.formPortraitAssets, {});
    files.clear();
    const gone = await portraitFilesInlined({ npcs: [npc] });
    assert.deepEqual([gone.npcs[0].portrait, gone.formPortraitAssets], [null, {}]);
    const plain = { ...mira(), portrait: null };
    assert.deepEqual(await portraitFilesInlined({ npcs: [plain] }), { npcs: [plain], formPortraitAssets: {} });
});

test('an import replaces the same form\'s picture only, and its removal takes none the chat has', () => {
    const target = mira({ formPortraits: [{ form: 'Fox', ...picture(2) }, { form: 'Moth', ...picture(3) }] });
    const merge = (extra, assets = {}) => mergeImportedDossierState({ npcs: [target] }, { npcs: [mira(extra)], formPortraitAssets: assets });
    const paths = state => Object.fromEntries((state.npcs[0].formPortraits ?? []).map(row => [row.form, row.path ?? 'removed']));
    assert.deepEqual(paths(merge({ formPortraits: [{ form: 'Fox', ...picture(5) }, { form: 'Moth', removed: true }] })), { Fox: picture(5).path, Moth: picture(3).path });
    const held = merge({}, { [target.id]: { fox: { form: 'Fox', dataUrl: dataUrl(6) } } });
    assert.deepEqual([paths(held), held.formPortraitAssets[target.id].fox.dataUrl], [{ Fox: picture(2).path, Moth: picture(3).path }, dataUrl(6)], 'a picture that came as image data is shown over the file, which stays');
    const over = mergeImportedDossierState({ npcs: [mira()], formPortraitAssets: { [target.id]: { fox: { form: 'Fox', dataUrl: dataUrl(6) } } } }, { npcs: [mira({ formPortraits: [{ form: 'Fox', ...picture(5) }] })] });
    assert.deepEqual([paths(over), over.formPortraitAssets], [{ Fox: picture(5).path }, {}]);
    assert.equal('formPortraits' in mergeImportedDossierState({ npcs: [mira()] }, { npcs: [mira()] }).npcs[0], false);
});

test('two records made one keep both\'s pictures and a removal; a person with a form\'s picture is kept as one with a portrait is', () => {
    const one = (a, b) => {
        const next = { npcs: [mira({ id: 'npc_mira', ...a }), mira({ id: 'npc_mira_vale', name: 'Mira Vale', aliases: ['Mira'], ...b })] };
        consolidateAliasLinkedNpcDuplicates(next, { updated: [] });
        return next.npcs;
    };
    const merged = one({ formPortraits: [{ form: 'Fox', ...picture(2) }] }, { formPortraits: [{ form: 'Moth', ...picture(3) }, { form: 'Fox', removed: true }] });
    assert.equal(merged.length, 1);
    assert.deepEqual(Object.fromEntries(merged[0].formPortraits.map(row => [row.form, row.path ?? 'removed'])), { Fox: 'removed', Moth: picture(3).path });
    assert.equal('formPortraits' in one({}, {})[0], false);
    const quiet = extra => applyStaleNpcLifecycle({ turn: 90, npcs: [mira({ portrait: null, present: false, ...extra })] }, { baseline: {} }).state.npcs.length;
    assert.deepEqual([quiet({}), quiet({ formPortraits: [{ form: 'Fox', ...picture(2) }] }), quiet({ formPortraits: [{ form: 'Fox', removed: true }] })], [0, 1, 0]);
});

test('a form named "Moon form" is not called "Moon form form" in the portrait window', async () => {
    const { formLabel } = await import('../../modules/people/portrait/portrait-tools-targets.js');
    assert.deepEqual(['Moon form', 'Wolf', 'Platform'].map(formLabel), ['Moon form', 'Wolf form', 'Platform form']);
});
