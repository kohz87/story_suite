import { test } from 'node:test';
import assert from 'node:assert/strict';
import { classifierPrompt, CLASSIFIER_HEAD } from '../../../modules/assist/classifier-parts/prompt.js';

test('the pre-roll prompt lists the reader\'s own skills after the cached head, and leaves them out when there are none', () => {
  const p = classifierPrompt('I feel the drafts for a way out.', ['Windsense', 'Archery']);
  assert.ok(p.startsWith(CLASSIFIER_HEAD));
  assert.match(p, /The reader's own skills \(name one of these as <skill> when it is what the action uses; when none fits, name the plain skill the try uses, such as persuasion or deception\): Windsense, Archery\n"""/);
  assert.doesNotMatch(classifierPrompt('Hello.'), /own skills/);
});

test('an attack is a risky try: the head no longer sends a fight to none (owner, 3 Dec: no fight board since the rebuild)', () => {
  assert.match(CLASSIFIER_HEAD, /strike a trained fighter/);
  assert.doesNotMatch(CLASSIFIER_HEAD, /a fight(?!er)/);
});
