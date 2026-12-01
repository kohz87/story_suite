import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { buildStory } from '../../../ui/fixtures/story.js';

describe('buildStory', () => {
  it('plan hidden: the pulse keeps skip reasons but not what a roll was or caused', () => {
    const { pulse } = buildStory();
    assert.deepEqual(pulse.recent.filter(r => r.skipped).map(r => r.text), ['quiet scene', 'resting']);
    assert.ok(pulse.recent.filter(r => !r.skipped).every(r => r.text === '' && r.effect === null));
  });

  it('plan shown: the roll says what it was and caused', () => {
    const { pulse } = buildStory({ planShown: true });
    assert.deepEqual([pulse.recent[0].kind, pulse.recent[0].effect], ['Rumour', 'rumour recorded']);
  });

  it('trackers: two drawn, one pinned to Now, one more hidden by the pack and only counted', () => {
    const vm = buildStory();
    assert.deepEqual(vm.trackers.map(t => [t.id, t.showOnNow]), [['chapel-debt', true], ['ships-stores', false]]);
    assert.equal(vm.trackersHidden, 1);
    assert.deepEqual(vm.trackers[0].fields.map(f => f.kind), ['bar', 'bar', 'text']);
  });

  it('empty: nothing to show, trackers empty', () => {
    const vm = buildStory({ empty: true, planShown: true });
    assert.equal(vm.plan.shown, true);
    assert.deepEqual(vm.pulse.recent, []);
    assert.deepEqual(vm.trackers, []);
    assert.equal(vm.trackersHidden, 0);
  });

  it('calls return fresh copies', () => {
    const a = buildStory({ planShown: true });
    a.trackers[0].fields[0].value = 'changed';
    assert.equal(buildStory({ planShown: true }).trackers[0].fields[0].value, '120 silver');
  });
});
