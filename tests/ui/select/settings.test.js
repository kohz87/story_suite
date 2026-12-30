import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { checkShape } from '../../../ui/contract/shapes.js';
import { SETTINGS_SHAPE } from '../../../ui/contract/settings.js';
import { selectSettings } from '../../../ui/select/settings.js';

// Recorded from packages/story-block/src/v2/sdk/constants.js:10 (HOST_SETTINGS_DEFAULTS), :11-60 (HOST_SETTINGS_SCHEMA, text trimmed).
const DEFAULTS = { tailBudget: 1500, contextShare: 40, maxChangeLines: 150, callQueue: true, font: 'nunito', textSize: '100', sendPending: true };
const SCHEMA = {
  tailBudget: { type: 'int', min: 100, max: 20000, label: 'Notes per reply (tokens)', help: 'The most added to each prompt.' },
  contextShare: { type: 'int', min: 10, max: 90, label: 'Share of the context (%)', help: 'Share of context.' },
  maxChangeLines: { type: 'int', min: 10, max: 1000, label: 'Change lines per reply' },
  callQueue: { type: 'bool', label: 'Run extra calls one at a time per connection' },
  font: { type: 'choice', label: 'Font', options: [{ value: 'nunito', label: 'Nunito (soft and round)' }, { value: 'theme', label: 'Your theme\'s font' }] },
  textSize: { type: 'choice', form: 'segmented', label: 'Text size', options: [{ value: '100', label: 'Normal' }, { value: '110', label: '110%' }, { value: '120', label: '120%' }] },
  sendPending: { type: 'bool', label: 'Send pending note' },
};
// Recorded from packages/story-block/src/v2/features.js:303 (store.list(): registry.features() + on).
const FEATURES = [
  { id: 'rpg.fights', moduleId: 'rpg', moduleName: 'RPG', label: 'Fights', describe: 'Fight board', default: true, presets: { lean: false }, available: true, on: true },
  { id: 'rpg.gear', moduleId: 'rpg', moduleName: 'RPG', label: 'Gear', describe: 'Worn gear', default: true, presets: { lean: false }, available: true, on: true },
  { id: 'world.weather', moduleId: 'world', moduleName: 'World', label: 'Weather', describe: 'Rolled weather', default: true, available: false, why: 'needs the story clock', on: false },
];
const HOST = { ...DEFAULTS };
const answers = (over = {}) => ({ host: HOST, defaults: DEFAULTS, schema: SCHEMA, features: FEATURES, ...over });
const rowOf = (vm, sec, key) => vm.sections.find(s => s.id === sec).rows.find(r => r.key === key);

describe('selectSettings', () => {
  it('returns null when nothing was read', () => {
    assert.equal(selectSettings(null), null);
    assert.equal(selectSettings({}), null);
  });

  it('builds a view-model that matches the contract shape', () => {
    assert.deepEqual(checkShape(selectSettings(answers()), SETTINGS_SHAPE), []);
    assert.deepEqual(checkShape(selectSettings({ features: FEATURES }), SETTINGS_SHAPE), []);
  });

  it('maps schema fields to row types, units and defaults', () => {
    const vm = selectSettings(answers({ host: { ...HOST, tailBudget: 900 } }));
    const notes = rowOf(vm, 'budgets', 'host.tailBudget');
    assert.deepEqual([notes.type, notes.value, notes.default, notes.unit, notes.label], ['num', 900, 1500, 'tokens', 'Notes per reply']);
    assert.equal(rowOf(vm, 'look', 'host.sendPending').type, 'sw');
    assert.equal(rowOf(vm, 'budgets', 'host.tailBudget').unit, 'tokens');
    assert.equal(vm.sections.find(s => s.id === 'budgets').rows.some(r => r.key === 'host.callQueue'), false, 'the queue switch moved to the Models page');
  });

  it('shows choices by label, and falls back to the default when the stored value is not offered', () => {
    assert.equal(rowOf(selectSettings(answers({ host: { ...HOST, font: 'comic' } })), 'look', 'host.font').value, 'Nunito (soft and round)');
    assert.equal(rowOf(selectSettings(answers({ host: { ...HOST, font: 'theme' } })), 'look', 'host.font').value, 'Your theme\'s font');
    assert.equal(rowOf(selectSettings(answers()), 'look', 'host.textSize').type, 'seg');
  });

  it('skips fields the schema lacks or the overlay cannot draw', () => {
    const vm = selectSettings(answers({ schema: { ...SCHEMA, font: undefined, textSize: { type: 'weird' } } }));
    assert.equal(rowOf(vm, 'look', 'host.font'), undefined);
    assert.equal(rowOf(vm, 'look', 'host.textSize'), undefined);
    assert.equal(vm.sections.find(s => s.id === 'look').rows.length, 1);
  });

  it('groups features into module sets and finds the preset', () => {
    const vm = selectSettings(answers());
    assert.deepEqual(vm.modules.defs.map(d => d.id), ['rpg', 'world']);
    assert.deepEqual(vm.modules.chat.rpg, { on: true, subs: { 'rpg.fights': true, 'rpg.gear': true } });
    assert.equal(vm.modules.chat.world.on, false);
    assert.equal(vm.modules.defs[1].subs[0].needs, 'needs the story clock');
    assert.equal(vm.modules.preset, 'standard');
    assert.equal(selectSettings(answers({ features: FEATURES.map(f => ({ ...f, on: false })) })).modules.preset, 'lean');
    assert.equal(selectSettings(answers({ features: FEATURES.map((f, i) => ({ ...f, on: i === 0 })) })).modules.preset, null);
  });

  it('leaves gaps empty: packs, sent, per-chat sets; the three presets carry no token figure without a count', () => {
    const vm = selectSettings(answers({ subtitle: 'this chat' }));
    assert.equal(vm.sent, null);
    assert.equal(vm.subtitle, 'this chat');
    assert.deepEqual([vm.modules.newChats, vm.packs.rows], [{}, []]);
    assert.deepEqual(vm.modules.presets.map(p => [p.id, p.name, p.tokens]), [['lean', 'Lean', null], ['standard', 'Standard', null], ['full', 'Everything', null]]);
    assert.deepEqual(checkShape(vm, SETTINGS_SHAPE), []);
    assert.equal(selectSettings(answers({ features: undefined })).modules.defs.length, 0);
  });

  it('Models: Story is read-only; Quick and Background carry the profiles, the stored choice and the notes', () => {
    const list = { usable: true, why: '', profiles: [{ id: 'p2', name: 'Big' }, { id: 'p1', name: 'Cheap' }] };
    const vm = selectSettings(answers({ host: { ...HOST, quickConnection: 'Cheap', backgroundConnection: 'Gone one' }, profiles: list }));
    assert.deepEqual(checkShape(vm, SETTINGS_SHAPE), []);
    const [story, quick, background] = vm.connections;
    assert.deepEqual([story.id, story.readOnly, story.options], ['story', true, []]);
    assert.deepEqual([quick.id, quick.value, quick.choice, quick.options.map(o => o.label), quick.note], ['quick', 'Cheap', 'Cheap', ['Same as chat', 'Big', 'Cheap'], '']);
    assert.deepEqual([background.value, background.choice], ['Gone one', 'Gone one (not found)']);
    assert.match(background.note, /not in the Connection Manager any more/);
    assert.equal(vm.sections.find(s => s.id === 'models').special, 'models');
  });

  it('Models: the Calls group has the mock\'s five rows plus Tracking and Keep blocks, read from the stored values', () => {
    const vm = selectSettings(answers({ calls: { kinds: '~ time, + world', maxOutput: 900, repair: true }, features: [{ id: 'story-block.extractor', label: 'x', on: true }] }));
    assert.deepEqual(checkShape(vm, SETTINGS_SHAPE), []);
    const rows = vm.sections.find(s => s.id === 'models').rows;
    assert.deepEqual(rows.map(r => [r.key, r.type]), [['calls.queue', 'sw'], ['calls.priority', 'info'], ['calls.repair', 'sw'], ['calls.tracker', 'sw'], ['calls.trackerItems', 'sw'], ['calls.keepBlocks', 'sw'], ['calls.fallback', 'sw'], ['calls.maxOutput', 'num'], ['calls.kinds', 'chips']]);
    assert.deepEqual(rows.map(r => r.value), [true, 'always on', true, false, false, false, true, 900, ['Time moves on', 'World news']]);
    assert.equal(rows.at(-1).options.length, 15);
    const none = selectSettings(answers({})).sections.find(s => s.id === 'models').rows;
    assert.deepEqual([none[2].value, none[3].value, none[4].value, none[5].value, none[6].value, none[7].value, none[8].value.length], [true, false, false, false, false, 0, 10], 'repair is on, tracking and the fallback off with nothing stored (Keep blocks is a host setting, default on, and shows on only when the host says so); no stored kinds: the ten defaults');
    assert.equal(rowOf(selectSettings(answers({ host: { ...HOST, keepRecentBlocks: true } })), 'models', 'calls.keepBlocks').value, true, 'Keep blocks reads the host setting');
    assert.equal(rowOf(selectSettings(answers({ host: { ...HOST, trackerOn: true } })), 'models', 'calls.tracker').value, true, 'Tracking reads the host setting');
    assert.equal(rowOf(selectSettings(answers({ host: { ...HOST, trackerItems: true } })), 'models', 'calls.trackerItems').value, true, 'and its items switch');
  });

  it('Models: the Background card names the fallback for forgotten lines and the people scan, the Quick card does not', () => {
    const [, quick, background] = selectSettings(answers({})).connections;
    assert.ok(background.usedFor.some(u => /fallback for forgotten lines/.test(u)));
    assert.ok(background.usedFor.some(u => /people scan/.test(u)));
    assert.ok(!quick.usedFor.some(u => /fallback/.test(u)));
  });

  it('Models: the Quick card names the checks rolled before the reply and the world calls, not the retired fight set-up or the fallback (that call runs on Background)', () => {
    const [, quick, background] = selectSettings(answers({})).connections;
    assert.ok(quick.usedFor.some(u => /checks rolled before the reply/.test(u)));
    assert.ok(quick.usedFor.some(u => /world events/.test(u)));
    assert.ok(!quick.usedFor.some(u => /fight set-up|pre-check/.test(u)));
    assert.equal(quick.usedFor.length, 4);
    assert.ok(!quick.usedFor.some(u => /forgotten lines/.test(u)));
  });

  it('Models without a profile list: Same as chat only, with the plain note', () => {
    const vm = selectSettings(answers({ profiles: { usable: false, why: 'The Connection Manager is off.', profiles: [] } }));
    assert.deepEqual(vm.connections[1].options.map(o => o.label), ['Same as chat']);
    assert.equal(vm.connections[1].note, 'The Connection Manager is off.');
    assert.deepEqual(vm.connections[2].options.map(o => [o.value, o.label]), [['', 'Same as chat']]);
  });
});
