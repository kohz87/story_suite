import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { checkShape } from '../../../ui/contract/shapes.js';
import { STORY_SHAPE } from '../../../ui/contract/story.js';
import { selectStory } from '../../../ui/select/story.js';

// Recorded answers, written from the real query code (the file:line is each query's definition).
// pulse.view: SD/screens/director.js:128 ({ mode, quiet, card, now, recent }); a row is pulseRow (:112).
const PULSE = {
  mode: 'lively', quiet: false, card: true,
  now: { at: 9, die: '14', skipped: false, label: 'Rumour', text: 'A carter talks about men in grey.', effect: 'rumour recorded' },
  recent: [
    { at: 8, die: '9', skipped: false, label: 'Calm', text: 'nothing happened', effect: '' },
    { at: 7, die: '—', skipped: true, label: 'Skipped', text: 'resting', effect: '' },
  ],
};
// dataModules.setup: SB/data-modules/part/factory.js:60 (rows with module, pinned, definition); dataModules.view: views.js:51 ({ chat: { field: value } }).
const SETUP = [
  { module: 'debt', pinned: true, definition: { name: 'Chapel debt', scope: 'chat', show: { card: true }, state: { owed: { type: 'int', min: 0, max: 120 }, mood: { type: 'int', min: 0, max: 3, names: { 2: 'steady' } } } } },
  { module: 'stores', pinned: true, definition: { name: 'Ship’s stores', scope: 'chat', state: {} } },
  { module: 'party', pinned: true, definition: { name: 'Per person', scope: 'character' } },
  { module: 'idle', pinned: false, definition: { name: 'Not pinned', scope: 'chat' } },
];
const VIEWS = { debt: { chat: { owed: 100, mood: 2, note: 'Due Goldwane 30' } }, stores: { chat: { rations: 14 } }, party: { characters: [] } };

function recorded(overrides = {}) {
  const answers = { 'pulse.view': PULSE, 'dataModules.setup': SETUP, ...overrides };
  return (name, args) => (name === 'dataModules.view' ? VIEWS[args.module] ?? null : answers[name] ?? null);
}

describe('selectStory', () => {
  it('fits the contract shape with the plan shown or hidden', () => {
    for (const planShown of [false, true]) {
      assert.deepEqual(checkShape(selectStory(recorded(), { planShown }), STORY_SHAPE), [], String(planShown));
    }
  });

  it('hides what a roll was and caused while the plan is hidden', () => {
    const { pulse } = selectStory(recorded());
    assert.deepEqual(pulse.latest, { roll: 14, kind: null, cause: null });
    assert.deepEqual(pulse.recent[0], { skipped: false, at: 8, roll: '9', kind: 'Rolled', text: '', effect: null });
    assert.deepEqual(pulse.recent[1], { skipped: true, at: 7, roll: null, kind: 'Skipped', text: 'resting', effect: null });
  });

  it('shows the roll, its kind and its effect with the plan', () => {
    const { pulse } = selectStory(recorded(), { planShown: true });
    assert.deepEqual(pulse.latest, { roll: 14, kind: 'Rumour', cause: 'rumour recorded' });
    assert.deepEqual(pulse.recent[0], { skipped: false, at: 8, roll: '9', kind: 'Calm', text: 'nothing happened', effect: null });
  });

  it('reports a quiet scene with no latest roll', () => {
    const { pulse } = selectStory(recorded({ 'pulse.view': { ...PULSE, quiet: true } }));
    assert.deepEqual([pulse.quiet, pulse.latest], [true, null]);
  });

  it('reads the pulse as off while pulse.view is absent', () => {
    assert.deepEqual(selectStory(recorded({ 'pulse.view': null })).pulse, { mode: 'off', quiet: false, latest: null, recent: [] });
  });

  it('reads the pinned definition (state, label, show) and says which fields Edit may change and whether Remove applies', () => {
    const read = (name, args) => (name === 'dataModules.view' ? { chat: { water: 6, mood: 'calm', tag: 'x', log: 'a, b', fixed: 3 } }
      : name === 'dataModules.setup' ? [{ module: 'm', pinned: true, packId: 'chat', definition: { name: 'Offer', scope: 'chat', state: {} },
        pinnedDefinition: { name: 'Pinned', scope: 'chat', show: { card: true }, state: {
          water: { type: 'int', min: 0, max: 10, label: 'Water' }, mood: { type: 'enum', values: ['calm', 'tense'] }, tag: { type: 'text', max: 9 },
          log: { type: 'text', list: true }, fixed: { type: 'int', min: 0, max: 5, edit: false } } } }] : null);
    const [t] = selectStory(read).trackers;
    assert.equal(t.name, 'Pinned');
    assert.equal(t.showOnNow, true);
    assert.equal(t.removable, true);
    assert.deepEqual(t.fields.map(f => [f.key, f.label, f.edit ?? null]), [['water', 'Water', 'number'], ['mood', 'mood', 'choice'], ['tag', 'tag', 'text'], ['log', 'log', null], ['fixed', 'fixed', null]]);
    assert.deepEqual(t.fields[1].options, ['calm', 'tense']);
    assert.equal(selectStory(read).trackerTemplates.length, 3);
  });

  it('builds trackers from pinned chat modules: bars for bounded numbers, text, and the hidden count', () => {
    const vm = selectStory(recorded());
    assert.deepEqual(vm.trackers.map(t => [t.id, t.name, t.showOnNow]), [['debt', 'Chapel debt', true], ['stores', 'Ship’s stores', false]]);
    assert.deepEqual(vm.trackers[0].fields, [
      { label: 'owed', key: 'owed', value: '100', raw: '100', edit: 'number', min: 0, max: 120, kind: 'bar', pct: 83 },
      { label: 'mood', key: 'mood', value: 'steady', raw: '2', edit: 'number', min: 0, max: 3, kind: 'bar', pct: 67 },
      { label: 'note', key: 'note', value: 'Due Goldwane 30', kind: 'text' },
    ]);
    assert.deepEqual(vm.trackers[1].fields, [{ label: 'rations', key: 'rations', value: '14', kind: 'number' }]);
    assert.equal(vm.trackersHidden, 1);
  });

  it('returns the empty Story when every query is absent', () => {
    const vm = selectStory(() => null);
    assert.deepEqual(checkShape(vm, STORY_SHAPE), []);
    assert.deepEqual([vm.pulse.mode, vm.trackers, vm.trackersHidden], ['off', [], 0]);
  });
});
