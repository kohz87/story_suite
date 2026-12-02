// The trackers selectors for play: grouping by the pack's tabs, the card-only Guild left out, each pack layout's parts, the You cut (Show in You,
// keys away from 0, the empty line folded) and the Story cut (every key, long maps folded behind "+ N more <noun> at 0").
import test from 'node:test';
import assert from 'node:assert/strict';
import { trackerAnswers } from '../../../ui/fixtures/trackers.js';
import { selectPlayTrackers, shownInYou } from '../../../ui/select/tracker-groups.js';
import { trackersForYou, trackersForStory } from '../../../ui/select/tracker-views.js';
import { trackerParts } from '../../../ui/select/tracker-parts.js';

const names = model => model.groups.map(group => [group.title, group.trackers.map(t => t.name)]);

test('the trackers group the way the pack groups them (Reputation then Holding by order); the card-only Guild is not a tracker', () => {
  const model = selectPlayTrackers(trackerAnswers());
  assert.deepEqual(names(model), [['Reputation', ['Standing with the powers', 'Fame by region']], ['Holding', ['Your Holding']]]);
  assert.equal(model.count, '3 from Frontier rules');
  assert.equal(model.packs, 'Frontier rules');
});

test('a map is rows with a bar from the middle 0 line (green above 0, red below), a 0..N map on the same track; every key in pack order', () => {
  const [standing, fame] = selectPlayTrackers(trackerAnswers()).groups[0].trackers;
  const map = standing.parts[0];
  assert.equal(map.rows.length, 10);
  assert.deepEqual(map.rows.slice(0, 3).map(row => [row.label, row.text, row.tone, row.from, row.width]), [['Highmark', '+6', 'pos', 50, 3], ['River Confederacy', '0', 'zero', 50, 0], ['Shornmarch', '-4', 'neg', 48, 2]]);
  assert.deepEqual(map.rows.find(row => row.key === 'hand'), { key: 'hand', label: 'Hand of Oblivion', value: -15, text: '-15', tone: 'neg', from: 42.5, width: 7.5 });
  assert.deepEqual(fame.parts[0].rows[0], { key: 'bluewatch', label: 'Bluewatch', value: 8, text: '+8', tone: 'pos', from: 50, width: 4 });
});

test('a record with tiles is tiles, any other record label and value lines with a bar for a ranged number, a false `when` its empty line', () => {
  const definition = { state: { letter: { type: 'enum', values: ['F', 'E'] }, standing: { type: 'enum', values: ['good'] }, tier: { type: 'int', min: 0, max: 5, label: 'Tier' }, founded: { type: 'bool' } } };
  const chat = { letter: 'E', standing: 'good', tier: 2, founded: true };
  const [tiles] = trackerParts(definition, chat, [{ as: 'record', fields: ['letter', 'standing'], tiles: true, labels: { letter: 'Rank' }, tones: { standing: { good: 'good' } } }]);
  assert.deepEqual(tiles, { type: 'tiles', tiles: [{ key: 'letter', label: 'Rank', value: 'E', tone: null, pct: null }, { key: 'standing', label: 'standing', value: 'good', tone: 'good', pct: null }] });
  const [lines] = trackerParts(definition, chat, [{ as: 'record', fields: ['tier'], units: { tier: 'steps' }, when: 'founded', empty: 'None yet.' }]);
  assert.deepEqual(lines.fields, [{ key: 'tier', label: 'Tier', value: '2 steps', tone: null, pct: 40 }]);
  assert.deepEqual(trackerParts(definition, { ...chat, founded: false }, [{ as: 'record', fields: ['tier'], when: 'founded', empty: 'None yet.' }]), [{ type: 'empty', text: 'None yet.' }]);
  assert.deepEqual(trackerParts(definition, chat, [{ as: 'chip', fields: ['letter'], text: '{letter}' }]), [], 'a chip is the card\'s');
  const holding = selectPlayTrackers(trackerAnswers()).groups[1].trackers[0];
  assert.deepEqual(holding.parts, [{ type: 'empty', text: 'No holding founded yet. It fills in when the story founds one.' }]);
});

test('a chat block with no screen shows its own fields; its Show in You is its show.card, a pack tracker\'s the chat switch (default on)', () => {
  const parts = trackerParts({ state: { owed: { type: 'int', min: 0, max: 200, label: 'Owed' }, by: { type: 'map', keys: ['a', 'b'], values: { type: 'int', min: -10, max: 10 } } } }, { owed: 50, by: { a: 1, b: 0 } });
  assert.deepEqual(parts.map(part => part.type), ['fields', 'map']);
  assert.equal(parts[0].fields[0].pct, 25);
  assert.equal(shownInYou({ packId: 'chat', module: 'x' }, { show: { card: false } }, { x: true }), false);
  assert.equal(shownInYou({ packId: 'chat', module: 'x' }, { show: { card: true } }), true);
  assert.equal(shownInYou({ packId: 'p', module: 'x' }, {}), true);
  assert.equal(shownInYou({ packId: 'p', module: 'x' }, {}, { x: false }), false);
  assert.equal(shownInYou({ packId: 'p', module: 'x' }, { screens: [{ mounts: ['card'], layout: {} }] }, { x: true }), false, 'a card-only module is never in You');
});

test('You lists only the trackers shown in You and, in a map, only the keys away from 0 with the pack\'s words; an only-empty group is folded', () => {
  const you = trackersForYou(selectPlayTrackers(trackerAnswers()));
  const [standing, fame] = you.groups[0].trackers;
  assert.deepEqual(standing.parts[0].rows.map(row => row.label), ['Highmark', 'Shornmarch', 'Church of the Eternal Flame', 'Adventurer Guild', 'Hand of Oblivion']);
  assert.equal(standing.note, 'the ones you have met');
  assert.deepEqual(fame.parts[0].rows.map(row => row.text), ['+8', '+2']);
  assert.equal(fame.note, 'where you are known');
  assert.deepEqual(you.groups.map(group => [group.title, group.open]), [['Reputation', true], ['Holding', false]]);
  const off = trackersForYou(selectPlayTrackers(trackerAnswers(), { inYou: { 'pack.ersveil-game/fame': false, 'pack.ersveil-game/holding': false } }));
  assert.deepEqual(names(off), [['Reputation', ['Standing with the powers']]]);
});

test('a map with every key at 0 says so in You', () => {
  const quiet = trackersForYou({ groups: [{ key: 'r', title: 'R', trackers: [{ name: 'S', showInYou: true, parts: [{ type: 'map', known: 'met', rows: [{ value: 0 }] }] }] }] });
  assert.deepEqual(quiet.groups[0].trackers[0].parts, [{ type: 'none', text: 'None moved from 0 yet.' }]);
  assert.equal(quiet.groups[0].trackers[0].note, '');
});

test('the Story page lists every tracker and key; a map over ten keys shows the moved ones and the first at 0 up to five, the rest behind a fold', () => {
  const story = trackersForStory(selectPlayTrackers(trackerAnswers(), { inYou: { 'pack.ersveil-game/fame': false } }));
  const [standing, fame] = story.groups[0].trackers;
  assert.equal(standing.parts[0].rows.length, 10, 'ten keys are all shown');
  assert.equal(standing.parts[0].more, undefined);
  assert.deepEqual(fame.parts[0].rows.map(row => row.label), ['Bluewatch', 'Shornmarch', 'Auvoth', 'River Confederacy', 'Highmark']);
  assert.equal(fame.parts[0].more.text, '+ 11 more regions at 0');
  assert.equal(fame.parts[0].more.rows.length, 11);
  assert.equal(fame.showInYou, false, 'a hidden tracker is still listed with its switch off');
  assert.deepEqual(story.groups.map(group => group.open), [true, true]);
});

test('the You hint names the pack groups and the maps that leave out their keys at 0; one map without a noun says "keys"; no group, no hint', () => {
  const group = (title, trackers) => ({ key: title.toLowerCase(), title, packTab: true, trackers });
  const map = (name, noun) => ({ id: name, name, showInYou: true, parts: [{ type: 'map', noun, rows: [{ key: 'a', value: 3 }] }] });
  assert.equal(trackersForYou({ groups: [group('Reputation', [map('Standing')])] }).hint, 'Grouped the way the pack groups them (its Reputation tab). Standing shows only the keys that have moved from 0; the Story page shows all of them.');
  assert.equal(trackersForYou({ groups: [group('Holding', [{ id: 'h', name: 'H', showInYou: true, parts: [{ type: 'lines', rows: [] }] }])] }).hint, 'Grouped the way the pack groups them (its Holding tab).');
  assert.equal(trackersForYou({ groups: [] }).hint, '');
});

test('the You hint calls the maps by their short names, as the mock does, unless two short names would be the same', () => {
  const you = trackersForYou(selectPlayTrackers(trackerAnswers()));
  assert.equal(you.hint, 'Grouped the way the pack groups them (its Reputation and Holding tabs). Standing and Fame show only the powers and regions that have moved from 0; the Story page shows all of them.');
  const map = name => ({ id: name, name, showInYou: true, parts: [{ type: 'map', rows: [{ key: 'a', value: 3 }] }] });
  const twin = trackersForYou({ groups: [{ key: 'r', title: 'R', packTab: true, trackers: [map('Fame in the north'), map('Fame in the south')] }] });
  assert.match(twin.hint, / Fame in the north and Fame in the south show only/u);
});

test('your own trackers\' group and a chat block\'s group are not a pack tab: the hint does not call them one', () => {
  const map = name => ({ id: name, name, showInYou: true, parts: [{ type: 'map', rows: [{ key: 'a', value: 3 }] }] });
  const own = { key: 'own', title: 'Your trackers', packTab: false, trackers: [map('Debts')] };
  assert.equal(trackersForYou({ groups: [own] }).hint, 'Debts shows only the keys that have moved from 0; the Story page shows all of them.');
  assert.equal(trackersForYou({ groups: [{ ...own, trackers: [{ id: 'n', name: 'Notes', showInYou: true, parts: [{ type: 'lines', rows: [] }] }] }] }).hint, '');
  const pack = { key: 'reputation', title: 'Reputation', packTab: true, trackers: [map('Standing with the powers')] };
  assert.match(trackersForYou({ groups: [pack, own] }).hint, /^Grouped the way the pack groups them \(its Reputation tab\)\. Standing and Debts show/u);
  const pinned = { module: 'chat/debts', packId: 'chat', pinned: true, definition: { scope: 'chat', show: { card: true, into: 'ledger' }, state: { by: { type: 'map', keys: ['a'], values: { type: 'int', min: -10, max: 10 } } } } };
  const read = name => (name === 'dataModules.setup' ? [pinned] : name === 'dataModules.view' ? { chat: { by: { a: 2 } } } : []);
  const model = selectPlayTrackers(read);
  assert.deepEqual(model.groups.map(group => [group.key, group.packTab]), [['ledger', false]]);
  assert.doesNotMatch(trackersForYou(model).hint, /Grouped/u);
});
