import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { checkShape } from '../../../ui/contract/shapes.js';
import { STORY_SHAPE } from '../../../ui/contract/story.js';
import { buildStory } from '../../../ui/fixtures/story.js';

describe('STORY_SHAPE', () => {
  it('accepts every fixture variant, plan shown or hidden', () => {
    const variants = [{}, { planShown: true }, { quiet: true }, { quiet: true, planShown: true }, { empty: true }, { empty: true, planShown: true }];
    for (const opts of variants) {
      assert.deepEqual(checkShape(buildStory(opts), STORY_SHAPE), [], JSON.stringify(opts));
    }
  });

  it('requires the plan flags and a pulse mode from the list', () => {
    const vm = buildStory({ planShown: true });
    delete vm.plan.shown;
    vm.pulse.mode = 'loud';
    assert.equal(checkShape(vm, STORY_SHAPE).length, 2);
  });

  it('rejects a tracker field kind that is not bar, number or text', () => {
    const vm = buildStory();
    vm.trackers[0].fields[0].kind = 'dial';
    const errors = checkShape(vm, STORY_SHAPE);
    assert.equal(errors.length, 1);
    assert.ok(errors[0].startsWith('trackers[0].fields[0].kind'));
  });

});
