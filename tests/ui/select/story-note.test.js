// The line under the Director's note: where the note stands.
import test from 'node:test';
import assert from 'node:assert/strict';
import { noteHint } from '../../../ui/select/story-note.js';
import { noteMark } from '../../../modules/arc/plan.js';

test('the note says whether it waits, was used, or goes into every plan', () => {
  const note = 'bring the miller';
  assert.match(noteHint('  ', false, null), /what you want/);
  assert.match(noteHint(note, false, null), /^goes into the next arc plan$/);
  assert.match(noteHint(note, false, { active: true, note: '' }), /waits for the next arc plan; the arc running now stays/);
  assert.match(noteHint(note, false, { active: true, note: noteMark(note) }), /already used/);
  assert.match(noteHint(note, true, { active: true, note: noteMark(note) }), /every arc plan/);
});
