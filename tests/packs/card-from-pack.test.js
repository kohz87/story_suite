// "Make a card from this pack": the card sent is Studio's buildCard (with the made lorebook's name), the name clash asks and never writes
// over, the lorebook is made by the "Create the lorebook" code without being linked to the open chat, and the off states.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createInstalled } from '../../packs/installed.js';
import { buildCard } from '../../studio/card-export.js';
import { makeCharacterCard } from '../../packs/card-make/run.js';
import { cardRowState, freeName, keptName } from '../../packs/card-make/plan.js';
import { lorebookFromPack } from '../../packs/lorebook-make/convert.js';
import { stCharacters } from '../../packs/st-adapter-parts/character-import.js';
import { fakeSettings } from './helpers/fake-settings.js';

const BOOK = 'Harbour (Story Suite)';
const LORE = [{ title: 'Quay', keys: ['Quay'], text: 'Stone steps.' }, { title: 'Vault', keys: [], text: 'Sealed.', hidden: true, gate: 'fact:x' }];
const GREETINGS = [
    { label: 'Dock', text: 'Gulls over the water, {{user}}.\n\n{{char}} waits.', date: { year: 611, month: 10, day: 1, hour: 8, minute: 0 }, place: 'dock' },
    { label: 'Before', text: 'A year earlier.', date: { year: 610, month: 3, day: 2 } },
];
const harbour = ({ lore = LORE, greetings = GREETINGS, name = 'Harbour', card } = {}) => ({ id: 'harbour', format: 4, kind: 'world', version: '1.2.0', name, author: 'A. Author', requires: { suite: '^0.1' },
    content: { start: { date: { year: 611, month: 10, day: 1 }, place: 'dock', ...(greetings ? { greetings } : {}), ...(card ? { card } : {}) }, places: [{ id: 'dock', name: 'The Dock', x: 1, y: 1 }], ...(lore ? { lore } : {}) } });

async function store(...packs) {
    const installed = createInstalled({ settings: fakeSettings() });
    for (const input of packs) { const done = await installed.install(input); assert.equal(done.ok, true, JSON.stringify(done.errors)); }
    return installed;
}

// SillyTavern's side: the books and the characters. `calls` lists what was written, in order.
function fakes({ files = {}, taken = [], keep = card => card, busy = false } = {}) {
    const calls = [];
    const cards = [];
    const books = { refresh: async () => Object.keys(files), load: async name => files[name] ?? null, save: async (name, book) => { calls.push(['book', name]); files[name] = structuredClone(book); },
        characterNow: async () => { throw new Error('the open chat must not be touched'); }, link: async () => { throw new Error('never linked to the open chat'); }, addExtra: async () => { throw new Error('never added to the open chat'); } };
    const characters = { busy: () => busy, names: async () => [...taken, ...cards.map(card => card.data.name)],
        importCard: async (json, fileName) => { calls.push(['card', fileName]); cards.push(JSON.parse(json)); return 'new.png'; },
        read: async () => keep(structuredClone(cards.at(-1))), refresh: async () => { calls.push(['refresh']); } };
    return { books, characters, settings: fakeSettings(), calls, cards, files };
}

test('the card sent is Studio’s buildCard of the pack as written, linked to the lorebook made; the book is made first', async () => {
    const packs = await store(harbour());
    const side = fakes();
    const done = await makeCharacterCard({ packs, ...side }, { id: 'harbour' });
    assert.deepEqual([done.ok, done.avatar], [true, 'new.png'], done.text);
    assert.deepEqual(side.cards[0], JSON.parse(buildCard(harbour(), { lorebook: BOOK }).json));
    // Studio's own output, but for the book's name (its Export lorebook names the file "<id>-lorebook").
    assert.deepEqual(side.cards[0], JSON.parse(buildCard(harbour(), { lorebook: true }).json.replaceAll('harbour-lorebook', BOOK)));
    assert.equal(side.cards[0].data.extensions.world, BOOK);
    assert.match(side.cards[0].data.first_mes, /^<!-- ~ start .+ -->\nGulls over the water/);
    assert.match(side.cards[0].data.alternate_greetings[0], /^<!-- ~ start .+ -->\nA year earlier\.$/);
    assert.deepEqual(side.calls, [['book', BOOK], ['card', 'harbour-card.json'], ['refresh']]);
    assert.deepEqual(side.files[BOOK], lorebookFromPack(packs.get('harbour')).book);
    assert.equal(done.text, `Made the character Harbour with 2 greetings, linked to the lorebook ${BOOK}.`);
    assert.ok(!JSON.stringify(side.cards[0]).includes('Sealed'), 'hidden lore is not on the card');
});

test('a taken name asks and writes nothing; saying yes makes the first free suffix; Cancel is pressing nothing', async () => {
    const packs = await store(harbour());
    const side = fakes({ taken: ['harbour', 'Harbour (2)'] });
    const asked = await makeCharacterCard({ packs, ...side }, { id: 'harbour' });
    assert.deepEqual([asked.ok, asked.confirm, asked.taken, asked.other], [false, true, 'Harbour', 'Harbour (3)']);
    assert.deepEqual(side.calls, []);
    const done = await makeCharacterCard({ packs, ...side }, { id: 'harbour', another: true });
    assert.equal(done.ok, true, done.text);
    assert.deepEqual([side.cards[0].name, side.cards[0].data.name], ['Harbour (3)', 'Harbour (3)']);
});

test('the clash is judged on the name as SillyTavern keeps it, and the card carries that name', async () => {
    const packs = await store(harbour({ card: { name: 'Harbour: Tides?' } }));
    const side = fakes({ taken: ['Harbour Tides'] });
    const asked = await makeCharacterCard({ packs, ...side }, { id: 'harbour' });
    assert.deepEqual([asked.confirm, asked.taken, asked.other], [true, 'Harbour Tides', 'Harbour Tides (2)']);
    assert.equal(keptName('A/B <c>. '), 'AB c');
    assert.equal(keptName('CON'), '');
    assert.equal(freeName('A', []), 'A');
});

test('a world with no lore gets a card with no lorebook link and no book is written', async () => {
    const side = fakes();
    const done = await makeCharacterCard({ packs: await store(harbour({ lore: null })), ...side }, { id: 'harbour' });
    assert.equal(done.ok, true, done.text);
    assert.deepEqual(side.cards[0].data.extensions, {});
    assert.deepEqual(side.calls.map(call => call[0]), ['card', 'refresh']);
});

test('a lorebook of that name the reader made stops the card; an older version of the pack’s own book is linked and left as it is', async () => {
    const own = fakes({ files: { [BOOK]: { entries: {} } } });
    const refused = await makeCharacterCard({ packs: await store(harbour()), ...own }, { id: 'harbour' });
    assert.equal(refused.ok, false);
    assert.match(refused.text, /^No character was made\. A lorebook named .* Story Suite did not make it/);
    assert.deepEqual(own.calls, []);
    const old = fakes({ files: { [BOOK]: lorebookFromPack({ ...harbour(), version: '1.0.0' }).book } });
    const done = await makeCharacterCard({ packs: await store(harbour()), ...old }, { id: 'harbour' });
    assert.equal(done.ok, true, done.text);
    assert.deepEqual(old.calls.map(call => call[0]), ['card', 'refresh']);
    assert.match(done.text, /earlier version and is left as it is/);
    assert.equal(old.cards[0].data.extensions.world, BOOK);
});

test('off: no greetings, errors, not installed, a game, and while a reply is written; nothing is written', async () => {
    assert.equal(cardRowState({ has: { greetings: 2 }, counts: { lore: 1 } }).on, true);
    assert.deepEqual(cardRowState({ has: { greetings: 0 } }), { on: false, note: 'Off: this pack has no greetings, so a card would have no first message.' });
    assert.deepEqual(cardRowState({ problem: 'broken', has: { greetings: 2 } }), { on: false, note: 'Off: this pack has errors, so no card is made from it.' });
    const bare = await store(harbour({ greetings: null }));
    assert.equal(bare.list()[0].has.greetings, undefined);
    const side = fakes();
    assert.match((await makeCharacterCard({ packs: bare, ...side }, { id: 'harbour' })).text, /no greetings/);
    assert.equal((await makeCharacterCard({ packs: bare, ...side }, { id: 'nope' })).text, 'That world pack is not installed.');
    const broken = { list: () => [{ id: 'harbour', kind: 'world', problem: 'broken' }], get: () => null, written: () => harbour() };
    assert.match((await makeCharacterCard({ packs: broken, ...side }, { id: 'harbour' })).text, /has errors/);
    const writing = await makeCharacterCard({ packs: await store(harbour()), ...fakes({ busy: true }) }, { id: 'harbour' });
    assert.match(writing.text, /reply is being written/);
    assert.deepEqual(side.calls, []);
});

test('a card SillyTavern did not keep whole is told; a second press while one is made makes nothing', async () => {
    const packs = await store(harbour());
    const side = fakes({ keep: card => ({ ...card, data: { ...card.data, alternate_greetings: [], extensions: {} } }) });
    const [first, second] = await Promise.all([makeCharacterCard({ packs, ...side }, { id: 'harbour' }), makeCharacterCard({ packs, ...side }, { id: 'harbour' })]);
    assert.equal(first.ok, false);
    assert.equal(first.text, 'Harbour was made, but SillyTavern did not keep its other greetings, its lorebook link.');
    assert.equal(second.text, 'This card is being made already.');
    assert.equal(side.cards.length, 1);
});

test('the adapter uploads as SillyTavern’s Import does: the file in `avatar`, `file_type`, and never a name to write over', async () => {
    const sent = [];
    const headers = ({ omitContentType } = {}) => ({ 'X-CSRF-Token': 't', ...(omitContentType ? {} : { 'Content-Type': 'application/json' }) });
    let answer = { file_name: 'Harbour1' };
    globalThis.SillyTavern = { getContext: () => ({ getRequestHeaders: headers, getCharacters: async () => { sent.push('list'); } }) };
    try {
        const st = stCharacters({ fetchImpl: async (url, init) => { sent.push([url, init]); return { ok: true, status: 200, json: async () => answer }; } });
        assert.equal(await st.importCard('{"a":1}', 'harbour-card.json'), 'Harbour1.png');
        const [url, init] = sent[0];
        assert.equal(url, '/api/characters/import');
        assert.deepEqual([...init.body.keys()], ['avatar', 'file_type']);
        assert.deepEqual([init.body.get('file_type'), init.body.get('avatar').name, await init.body.get('avatar').text()], ['json', 'harbour-card.json', '{"a":1}']);
        assert.equal('Content-Type' in init.headers, false);
        answer = { error: true };
        await assert.rejects(st.importCard('{}', 'x.json'), /did not take the card/);
        answer = [{ name: 'Ava' }];
        assert.deepEqual(await st.names(), ['Ava']);
        await st.refresh();
        assert.equal(sent.at(-1), 'list');
    } finally { delete globalThis.SillyTavern; }
});
