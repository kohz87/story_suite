import test from 'node:test';
import assert from 'node:assert/strict';
import { notebookSuite, person, withBram, BRAM, SECRET } from './helpers/notebook-suite.js';
import { PAID, RITE, VEIL, people } from './helpers/ready-suite.js';
import { readyPeople } from '../../modules/director/ready/pick.js';

// At most three people's next secrets are live (3 to 5, the setting); Set aside frees a place. What the Secrets section and NPC State read, and the reader's edits and marks.
const ADA = 'npc_ada';
const ADA_SAYS = 'She burned the letter that would have cleared her sister.';
const four = () => ({ ...withBram(), [ADA]: person(ADA, 'Ada') });
const chips = s => s.q('director.notebook.rows').map(row => [row.person.slice(4), row.kind, row.state]);
const madeKey = (s, who) => Object.entries(s.book().made).find(([, row]) => row.person === who)[0];

test('four people with secrets: three are live; setting one aside frees a place, a pack one gives the next of that person', async () => {
    const s = await notebookSuite({ records: four() });
    await s.say(['~ held Oren | why: danger']);
    await s.make();
    await s.make(ADA, ADA_SAYS, []);
    assert.deepEqual(chips(s), [['ada', 'made', 'live'], ['bram', 'made', 'live'], ['oren', 'pack', 'live'], ['oren', 'pack', 'waiting'], ['temiwa', 'pack', 'waiting']]);
    assert.equal((await s.host.sdk.command('director.notebook.mark', { key: madeKey(s, ADA), person: ADA, s: 'aside' })).ok, true);
    assert.deepEqual(chips(s).filter(row => row[2] === 'live').map(row => row[0]), ['bram', 'oren', 'temiwa']);
    assert.equal((await s.host.sdk.command('npc.open', { name: 'npc_oren', close: [RITE] })).ok, true, 'Set aside of a pack secret: NPC State\'s held');
    assert.deepEqual(chips(s).filter(row => row[0] === 'oren').map(row => row[2]), ['aside', 'live']);
    assert.equal((await s.host.sdk.command('director.notebook.mark', { key: madeKey(s, ADA), person: ADA, s: null })).ok, true, 'and back');
    assert.deepEqual(chips(s).filter(row => row[2] === 'live').map(row => row[0]), ['ada', 'bram', 'temiwa'], 'Oren\'s next gate is shut: Temiwa, who could tell now, goes first');
    assert.equal((await s.host.sdk.command('director.notebook.mark', { key: RITE, person: 'npc_oren', s: 'told' })).ok, false, 'a pack secret is marked in NPC State');
    assert.equal((await s.host.sdk.command('director.notebook.mark', { key: madeKey(s, ADA), person: BRAM, s: 'told' })).ok, false, 'not his');
    s.rebuilt('marks');
});

test('Secrets in play at once: four live with the setting at 4, three again at 3 (owner 21 Dec)', async () => {
    const s = await notebookSuite({ records: four() });
    await s.say(['~ held Oren | why: danger']);
    await s.make();
    await s.make(ADA, ADA_SAYS, []);
    const live = () => chips(s).filter(row => row[2] === 'live').map(row => row[0]);
    assert.deepEqual(live(), ['ada', 'bram', 'oren']);
    s.set('ready.live', 4);
    assert.deepEqual(live(), ['ada', 'bram', 'oren', 'temiwa']);
    s.set('ready.live', 3);
    assert.deepEqual(live(), ['ada', 'bram', 'oren']);
});

test('only a live secret is asked for', () => {
    const row = (person, live) => ({ person, note: `sec_${person}`, ready: true, present: true, seen: 9, live });
    assert.deepEqual(readyPeople({ people: [row('a', true), row('b', false), row('c', true)], rows: [], turn: 1 }).map(item => item.person), ['a', 'c']);
});

test('lines: the asked one aside, the asked person\'s next pack one listed, a made-up one only while something is asked; known: the made-up ones told', async () => {
    const s = await notebookSuite({ records: four(), trust: { Oren: 12, 'Sister Temiwa': 12, Ada: 1 } });
    await s.say([]);
    await s.make();
    await s.make(ADA, ADA_SAYS, []);
    const free = s.q('director.notebook.lines', { preview: true });
    assert.equal(free.asked, null);
    assert.deepEqual(free.notTold.map(item => [item.person, item.label]), [['npc_oren', 'rite'], ['npc_temiwa', 'veil']], 'nothing asked: no made-up line');
    await s.say([]);
    const asked = s.q('director.notebook.lines');
    assert.deepEqual(asked.asked, { person: ADA, note: madeKey(s, ADA) });
    assert.deepEqual(asked.notTold.map(item => [item.person, item.note === madeKey(s, BRAM) ? 'nb' : item.label]), [['npc_bram', 'nb'], ['npc_oren', 'rite'], ['npc_temiwa', 'veil']]);
    assert.equal(asked.notTold[0].text, SECRET);
    assert.equal(asked.notTold[0].label, madeKey(s, BRAM));
    assert.deepEqual(asked.known, []);
    await s.swipe([`~ told ${madeKey(s, ADA)} | quote: "Another way"`]);   // (the asked reply written again, with the telling)
    assert.deepEqual(s.q('director.notebook.lines').known, [{ person: ADA, text: ADA_SAYS }]);
});

test('lines for a pack request: the asked person\'s next secret; rows and due shapes', async () => {
    const s = await notebookSuite();
    await s.say([]);
    const lines = s.q('director.notebook.lines');
    assert.deepEqual(lines.asked, { person: 'npc_oren', note: RITE });
    assert.deepEqual(lines.notTold.map(item => [item.person, item.note]), [['npc_oren', PAID], ['npc_temiwa', VEIL]]);
    const [row] = s.q('director.notebook.rows');
    assert.deepEqual(Object.keys(row), ['key', 'person', 'name', 'target', 'kind', 'state', 'text', 'clues', 'met']);
    assert.deepEqual([row.key, row.name, row.target, row.kind, row.clues], [RITE, 'Oren', 'npc_oren', 'pack', []]);
    assert.deepEqual(s.q('director.notebook.due'), [{ person: BRAM, name: 'Bram' }]);
    await s.make();
    const made = s.q('director.notebook.rows').find(item => item.kind === 'made');
    assert.deepEqual(made.clues.map(clue => clue.shown), [false, false]);
});

test('edit: the reader\'s words go into the request and every reader; empty goes back; refused for a secret not theirs', async () => {
    const s = await notebookSuite();
    await s.say(['~ held Oren | why: danger']);
    const words = 'He copied the old prior\'s rite and signed it as his own.';
    const edit = (text, key = RITE, who = 'npc_oren') => s.host.sdk.command('director.notebook.edit', { key, person: who, text });
    assert.equal((await edit(words)).ok, true);
    assert.equal((await edit(words)).ok, false, 'nothing to change');
    assert.equal((await edit('Short.')).ok, false);
    assert.equal((await edit(words, RITE, 'npc_temiwa')).ok, false, 'not hers');
    assert.equal(s.q('director.notebook.rows')[0].text, words);
    await s.say([]);
    assert.ok(s.tail().includes(`Oren lets one true thing slip: ${words}`), 'the request reads the edit');
    assert.equal((await edit('')).ok, true);
    assert.deepEqual(s.book().edits, {});
    s.rebuilt('edits');
});

test('a shut gate holds no place over someone who can be asked: three shut, most seen, and one open; the open one is asked', async () => {
    const shut = (id, name) => person(id, name, { seenCount: 15, secrets: [{ packId: `${name.toLowerCase()}-0`, gate: 'meter trust >= 50', text: `${name} keeps a letter he never sent home.`, title: 'x', from: 'pack' }] });
    const records = { ...withBram(), npc_ada: shut('npc_ada', 'Ada'), npc_cal: shut('npc_cal', 'Cal'), npc_dee: shut('npc_dee', 'Dee') };
    delete records.npc_temiwa;
    delete records[BRAM];
    const s = await notebookSuite({ records, trust: { Oren: 12 } });
    await s.say([]);
    assert.deepEqual(s.out(), [['oren', 1, null]]);
    assert.deepEqual(chips(s).filter(row => row[2] === 'live').map(row => row[0]), ['oren', 'ada', 'cal']);
});

test('lines as NPC State\'s tail asks them, while the prompt is built ({ at }): the made-up one asked, the other listed; the next reply asks nothing', async () => {
    const seen = [];
    const tail = ['zz-lines', { context: { tail: view => { seen.push(view.query('director.notebook.lines', { at: view.chat.length })); return {}; } } }];
    const s = await notebookSuite({ records: four(), trust: { Oren: 12, 'Sister Temiwa': 12 }, parts: [tail] });
    await s.say([]);
    await s.make();
    await s.make(ADA, ADA_SAYS, []);
    await s.say([]);
    const asked = seen.at(-1);
    assert.deepEqual(asked.asked, { person: ADA, note: madeKey(s, ADA) });
    assert.deepEqual(asked.notTold.filter(item => item.note.startsWith('nb_')).map(item => item.person), [BRAM]);
    await s.say([`~ told ${madeKey(s, ADA)} | quote: "The story goes on"`]);
    assert.equal(seen.at(-1).asked, null);
    assert.equal(seen.at(-1).notTold.some(item => item.note.startsWith('nb_')), false, 'nothing asked: no made-up line');
});

test('an edited pack secret, once revealed: the tail\'s known line and the dossier carry the reader\'s words while the notebook answers; off, the pack\'s own', async () => {
    const s = await notebookSuite();
    await s.say([]);
    const first = s.q('director.notebook.rows').find(row => row.key === RITE).text;
    const words = 'He copied the old prior\'s rite and signed it as his own.';
    assert.equal((await s.host.sdk.command('director.notebook.edit', { key: RITE, person: 'npc_oren', text: words })).ok, true);
    assert.equal((await s.host.sdk.command('npc.open', { name: 'npc_oren', open: [RITE] })).ok, true);
    const known = text => `Oren, known to the player now; may come out: ${text}`;
    const body = () => s.q('npc.cast').find(row => row.name === 'Oren').opened.find(note => note.id === RITE).body;
    await s.say([]);
    assert.ok(s.tail().includes(known(words)), s.tail());
    assert.equal(s.tail().includes(first), false, 'never both versions');
    assert.equal(body(), words);
    assert.equal((await s.host.sdk.command('npc.open', { name: 'npc_oren', open: [PAID] })).ok, true);
    assert.equal(body(), words, 'every secret of his told: still the reader\'s words');
    s.set('ready.on', false);
    await s.say([]);
    assert.ok(s.tail().includes(known(first)), s.tail());
    assert.equal(body(), first);
    s.rebuilt('edit and open');
});

test('the dossiers read the notebook\'s told secrets from its state (director.notebook.told): a made-up one told, in the reader\'s words once edited; null while off', async () => {
    const s = await notebookSuite({ records: four() });
    await s.say([]);
    await s.make(ADA, ADA_SAYS, []);
    const key = madeKey(s, ADA);
    assert.deepEqual(s.q('director.notebook.told'), { made: [], edited: {} });
    await s.say([`~ told ${key} | quote: "The story goes on"`]);
    const words = 'She burned the one letter that could have cleared her sister.';
    assert.equal((await s.host.sdk.command('director.notebook.edit', { key, person: ADA, text: words })).ok, true);
    assert.deepEqual(s.q('director.notebook.told'), { made: [{ person: ADA, key, text: words }], edited: {} });
    const opened = name => s.q('npc.cast').find(row => row.name === name)?.opened.map(note => [note.id, note.body ?? '']);
    assert.deepEqual(opened('Ada'), [[key, words]]);
    assert.deepEqual(opened('Bram'), [], 'a made-up secret not told adds nothing');
    s.set('ready.on', false);
    assert.equal(s.q('director.notebook.told'), null);
    assert.deepEqual(opened('Ada'), []);
});

test('the Secrets rows say whom the story has met: seen in a reply, or here now; a made-up secret\'s person always', async () => {
    const met = s => Object.fromEntries(s.q('director.notebook.rows').map(row => [row.person.slice(4), row.met]));
    const s = await notebookSuite({ records: { ...people({ oren: { seenCount: 0, present: false }, temiwa: { seenCount: 0, present: true } }), [BRAM]: person(BRAM, 'Bram') } });
    await s.say([]);
    await s.make();
    assert.deepEqual(met(s), { oren: false, temiwa: true, bram: true });
    assert.equal(s.q('director.notebook.rows').filter(row => row.person === 'npc_oren').length > 0, true, 'still answered, for the count');
});
