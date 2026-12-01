// Pack format 4: the Packs view-model (one row per pack, how each is put in use, the pair's problems in words) and the You and your start rows' hints.
import test from 'node:test';
import assert from 'node:assert/strict';
import { selectPacks } from '../../../ui/select/packs.js';
import { pairLines } from '../../../ui/select/packs-pair.js';
import { selectYouStartRows } from '../../../ui/select/you-start.js';
import { selectSettings } from '../../../ui/select/settings.js';
import { checkShape } from '../../../ui/contract/shapes.js';
import { SETTINGS_SHAPE } from '../../../ui/contract/settings.js';
import { store, world, game, suggesting, months, packsView } from '../settings/packs-v4-helpers.js';

const err = (code, message, part) => ({ code, path: 'x', part, message });
const view = (errors, warnings = [], extra = {}) => ({ world: { name: 'Ersveil' }, game: { name: 'Tidewatch rules' }, date: { year: 611, month: 10, day: 1 }, errors, warnings, ...extra });

test('a start date, events, templates, birthdays and name lists become one counted line each, problems first', () => {
    const lines = pairLines(view([
        err('PAIR_EVENT_DATE', '"date:612-07-30": nope.', { kind: 'event', id: 'a' }),
        err('PAIR_START_DATE', 'The start date (month 10, day 1): the calendar has 8 months, not 10.', { kind: 'start', id: 'date' }),
        err('PAIR_EVENT_SEASON', '"season:winter": no.', { kind: 'template', id: 't' }),
    ], [
        err('PAIR_CULTURE', 'The names culture "salt" names no region of Ersveil (Saltreach). It is unused.', { kind: 'culture', id: 'salt' }),
        err('PAIR_BIRTHDAY', 'x', { kind: 'birthday', id: 'p' }),
    ]));
    assert.deepEqual(lines, [
        { level: 'error', text: 'Start date: Tidewatch rules has no month 10, so Ersveil starts on day 1 of month 1, 611.' },
        { level: 'error', text: '1 world event never fires: its date, day 30 of month 7, is not on this calendar.' },
        { level: 'error', text: '1 event template never fires: its season, winter, is not on this calendar.' },
        { level: 'warning', text: '1 birthday is dropped: its month is not on this calendar.' },
        { level: 'warning', text: '1 name list is unused: its region, Saltreach, is not in Ersveil.' },
    ]);
});

test('several of a kind are one line with the count; a day the month lacks says so; no problem gives no line', () => {
    const many = pairLines(view([1, 2, 3].map(n => err('PAIR_EVENT_DATE', `"date:612-0${n}-30": no.`, { kind: 'event', id: `e${n}` })), [1, 2].map(n => err('PAIR_CULTURE', `The names culture "c${n}" names no region of Ersveil (R${n}). It is unused.`, { kind: 'culture', id: `c${n}` }))));
    assert.deepEqual(many.map(l => l.text), ['3 world events never fire: their dates or seasons are not on this calendar.', '2 name lists are unused: their regions are not in Ersveil.']);
    const day = pairLines(view([err('PAIR_START_DATE', 'The start date: Frost has 30 days in X, so day 31 never comes. The chat starts', { kind: 'start', id: 'date' })], [], { date: { year: 5, month: 2, day: 31 } }));
    assert.equal(day[0].text, 'Start date: month 2 of Tidewatch rules has no day 31, so Ersveil starts on day 1 of month 1, 5.');
    assert.deepEqual(pairLines(view([])), []);
    assert.deepEqual(pairLines(null), []);
    assert.equal(pairLines(view([err('PAIR_START_DATE', 'x', {})], [], { game: null }))[0].text.startsWith('Start date: Built-in has no month 10'), true);
});

const OLD = { id: 'old', name: 'Old', version: '1.0.0', enabled: true, counts: {}, extras: [], missing: [], problem: '' };

test('the pairing appears only when a format 4 pack is installed; an older pack keeps its on/off switch', async () => {
    const none = selectPacks({ list: [OLD], setup: [] });
    assert.equal('pairing' in none, false);
    assert.deepEqual(none.rows.map(p => [p.id, p.kind, p.use]), [['old', 'pack', 'switch']]);
    const installed = await store(world(), game('g1', 'Game one'));
    const both = selectPacks({ list: [...installed.list(), OLD], setup: [], pairing: {} });
    assert.ok(both.pairing);
    assert.deepEqual(both.rows.map(p => [p.id, p.kind, p.use]), [['ersveil', 'world', 'pick'], ['g1', 'game rules', 'pick'], ['old', 'pack', 'switch']]);
});

test('the one in use is marked; an add-on has no Use button and is named by its data module', async () => {
    const addon = { id: 'standing', format: 4, kind: 'game', version: '3.0.0', name: 'Faction standing', requires: { suite: '^0.1', capabilities: ['data-modules-v1'] }, content: { dataModules: [{ slug: 's', name: 'S', schema: 1, stateVersion: 1, scope: 'chat', kinds: {}, state: { a: { type: 'int', min: 0, max: 5, default: 0 } } }] } };
    const installed = await store(world(), game('g1', 'Game one'), addon, game('g2', 'Game two'));
    await installed.select('game', 'g2');
    const rows = packsView(installed).rows;
    assert.deepEqual(rows.map(r => [r.id, r.inUse, r.use]), [['ersveil', true, 'pick'], ['g1', false, 'pick'], ['standing', false, null], ['g2', true, 'pick']]);
    const add = rows.find(r => r.id === 'standing');
    assert.equal(add.kind, 'add-on');
    assert.equal(add.detail, 'offered in every chat · S data module', 'the module by its name (the mock)');
    assert.ok(Number.isFinite(Number.parseFloat(add.size)), 'the stored size is shown');
});

test('what a world and a game hold, in the mock\'s words', async () => {
    const installed = await store(world({}, { date: { year: 1, month: 1, day: 1 } }), game('g1', 'Game one', { you: { rank: { label: 'Rank' } }, currency: { name: 'copper', coins: [{ name: 'copper', value: 1 }, { name: 'silver', value: 10 }] }, start: { money: 4 }, calendar: { months: months(12) } }));
    const { rows } = packsView(installed);
    assert.match(rows[0].detail, /^1 place$/);
    assert.equal(rows[1].detail, 'a 12-month calendar · 2 coins · rank · your start', 'months of its own: their count (the mock)');
    const eight = await store(world(), game('g8', 'Eight', { calendar: { months: months(8) } }));
    assert.equal(packsView(eight).rows[1].detail, 'an 8-month calendar');
    const real = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'].map(name => ({ name, days: 30 }));
    const plain = await store(world(), game('gr', 'Real months', { calendar: { months: real } }));
    assert.equal(packsView(plain).rows[1].detail, 'a calendar', 'the twelve real months: just a calendar (the mock\'s Ersveil rules line)');
    assert.ok(!packsView(plain).rows.some(row => / by /.test(row.detail)), 'no "by <author>" (the mock has none)');
});

test('data modules name the pack they come from, by its name when it is installed and by its id otherwise', async () => {
    const installed = await store(world(), game('g1', 'Game one'));
    const setup = [{ module: 'm', packId: 'g1', definition: { name: 'Standing' }, pinned: false, available: true, status: 'Ready' }];
    const rows = answers => selectPacks(answers).trackers.rows;
    assert.deepEqual(rows({ list: installed.list(), setup }).map(r => [r.from, r.on, r.locked]), [['from Game one', false, false]]);
    assert.deepEqual(rows({ list: installed.list(), setup: [{ ...setup[0], available: false, reason: 'Needs the RPG.' }] }).map(r => [r.desc, r.locked]), [['Needs the RPG.', true]], 'why it cannot be used is kept');
    assert.equal(rows({ list: [], setup })[0].from, 'from g1');
});

test('the Start rows say what blank means for the game in use, and for the built-in game', async () => {
    const installed = await store(world(), game('g1', 'Game one', { you: { rank: { label: 'Guild rank' } }, start: { money: 40, items: [{ name: 'Rope' }, { name: 'Lantern' }] } }));
    const { ownView } = await import('../../../packs/index-parts/page-queries.js');
    const rows = selectYouStartRows(ownView(installed));
    assert.deepEqual(rows.map(r => [r.key, r.type, r.group]), [['packs.you.rankLabel', 'txt', 'You and your start'], ['packs.start.money', 'num', 'You and your start'], ['packs.start.items', 'lines', 'You and your start']]);
    assert.match(rows[1].hint, /^For new chats, in the smallest coin\. Blank: the game pack’s \(Game one: 40 gold\)$/);
    assert.match(rows[2].hint, /^For new chats; your list replaces/);
    assert.match(rows[2].hint, /\(Game one: Rope, Lantern\)$/);
    await installed.select('game', null);
    const built = selectYouStartRows(ownView(installed));
    assert.match(built[0].hint, /Blank: none \(the built-in game has none\)$/);
    assert.equal(built[1].unit, 'gold', 'the built-in game counts in gold');
    assert.equal(selectYouStartRows(ownView(installed), { coins: [{ name: 'penny', value: 1 }, { name: 'crown', value: 12 }], currency: 'gold' })[1].unit, 'penny', 'the reader\'s coins first: the smallest');
    assert.equal(selectYouStartRows(ownView(installed), { coins: [], currency: 'mark' })[1].unit, 'mark');
    assert.deepEqual(selectYouStartRows(null).map(r => r.value), ['', null, '']);
});

test('Settings carries the Packs view-model and the Start rows to the contract shape, and without a format 4 pack has no rows or pairing', async () => {
    const installed = await store(suggesting('g2'), game('g1', 'Game one'));
    const { pairingView, ownView } = await import('../../../packs/index-parts/page-queries.js');
    const on = selectSettings({ features: [], packsAnswers: { list: installed.list(), setup: [], pairing: pairingView(installed), own: ownView(installed) } });
    assert.deepEqual(checkShape(on, SETTINGS_SHAPE), []);
    assert.equal(on.sections.find(s => s.id === 'start').rows.length, 3);
    const off = selectSettings({ features: [], packsAnswers: { list: [], setup: [] } });
    assert.deepEqual([off.sections.find(s => s.id === 'start').rows, off.packs.rows, off.packs.pairing], [[], [], undefined]);
});

test('a world that cannot be used keeps its row with its problem and has no Use button', () => {
    const rows = [{ id: 'bad', name: 'bad', version: '1.0.0', kind: 'world', addOn: false, enabled: true, counts: {}, extras: [], missing: [], problem: 'a route needs a kind' }, { ...OLD, version: '1' }];
    const vm = selectPacks({ list: rows, setup: [] });
    assert.deepEqual(vm.rows.map(p => [p.id, p.problem, p.use]), [['bad', 'Not usable: a route needs a kind', null], ['old', null, 'switch']]);
});

test('a format 3 entry stored before X1: its row says Old format, has no Use switch and names the converter', async () => {
    const { createPacksPart } = await import('../../../packs/index-parts/build.js');
    const { fakeSettings } = await import('../../packs/helpers/fake-settings.js');
    const { sample } = await import('../../packs/helpers/fixtures.js');   // (the frozen format 3 copy)
    const made = createPacksPart({ settings: fakeSettings({ packs: [{ id: 'riverside-starter', version: '3.0.0', enabled: true, source: 'file', pack: sample() }] }) });
    await made.packs.ready({ force: true });
    const alone = selectPacks({ list: made.packs.list(), setup: [] });
    assert.equal(alone.pairing, undefined, 'no world or game');
    assert.deepEqual(alone.rows.map(row => [row.id, row.detail, row.use]), [['riverside-starter', 'Old format: remove it or convert it', null]], 'the design\'s line (pack-format-4.md §7)');
    assert.match(alone.rows[0].problem, /format 3; this suite reads format 4 only.*scripts\/packs\/convert-3to4\.mjs/);
    // (REVPF4 17) drawn with the converter's words, and when opened only Remove
    const { installFakeDom } = await import('../../helpers/ui-fake-dom.js');
    installFakeDom();
    const { renderPackList } = await import('../../../ui/settings/packs-list.js');
    const root = globalThis.document.createElement('div');
    for (const node of renderPackList({ packs: alone.rows }, { opened: new Set(['riverside-starter']) })) root.appendChild(node);
    const box = root.querySelector('[data-pack="riverside-starter"]');
    assert.match(box.textContent, /convert-3to4\.mjs/);
    assert.deepEqual(box.querySelectorAll('button').filter(button => !button.classList.contains('pkhead')).map(button => button.textContent), ['Remove']);
    assert.equal(box.querySelectorAll('[role="switch"]').length, 0);
});
