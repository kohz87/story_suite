// Words said once (soak W31, W32): the Director's pulse line without its own kind.
import test from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom } from '../helpers/dom.js';
import { selectStory } from '../../../ui/select/story.js';

test('a pulse row says its kind once: the line after the kind, its strength after a dot', () => {
  const read = name => (name === 'pulse.view' ? {
    mode: 'lively', quiet: false, card: true,
    recent: [{ at: 9, die: '14', skipped: false, label: 'Mundane interruption', text: 'mundane interruption (noticed): the narrator invents it', effect: '' }, { at: 8, die: '9', skipped: false, label: 'Rumour', text: 'A carter talks.', effect: '' }],
  } : null);
  const { pulse } = selectStory(read, { planShown: true });
  assert.deepEqual([pulse.recent[0].kind, pulse.recent[0].text], ['Mundane interruption', 'the narrator invents it · noticed']);
  assert.equal(pulse.recent[1].text, 'A carter talks.', 'a line that does not repeat the kind is as it was');
});
