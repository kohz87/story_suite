import test from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom } from '../../../../helpers/ui-fake-dom.js';
import { axisFill, nowLines, rightNowSection } from '../../../../../ui/tabs/people/dossier-view/right-now.js';

test('an axis fills from the middle out to its value on -3..+3, clamped and whole', () => {
  assert.deepEqual(axisFill(0), { left: 50, width: 0 });
  assert.deepEqual(axisFill(3), { left: 50, width: 50 });
  assert.deepEqual(axisFill(-3), { left: 0, width: 50 });
  const third = axisFill(-1);
  assert.ok(Math.abs(third.left - (50 - 50 / 3)) < 1e-9 && Math.abs(third.width - 50 / 3) < 1e-9);
  assert.deepEqual(axisFill(9), { left: 50, width: 50 });
  assert.deepEqual(axisFill(undefined), { left: 50, width: 0 });
});

test('someone here gives Where and Doing from now; someone away gives their last place and last sighting', () => {
  assert.deepEqual(nowLines({ now: { where: 'the yard', doing: 'grinning' } }), { where: 'the yard', doing: 'grinning' });
  assert.deepEqual(nowLines({ now: { lastPlace: 'the ford', lastSeen: 'Goldwane 10' } }), { where: 'the ford', doing: 'last seen Goldwane 10' });
});

test('the section carries the mood word, the three axes with their signed values, and the boxes', () => {
  installFakeDom();
  const sec = rightNowSection({ mood: 'fired up', moodBars: { feeling: 2, energy: -1, control: 0 }, now: { where: 'the yard', doing: 'Grinning' } });
  assert.equal(sec.dataset.section, 'now');
  assert.match(sec.textContent, /Fired up/);
  assert.match(sec.textContent, /Feeling\+2/);
  assert.match(sec.textContent, /Energy-1/);
  assert.match(sec.textContent, /Where/);
  assert.match(sec.textContent, /the yard/);
  assert.match(sec.textContent, /Doing/);
  assert.match(sec.textContent, /grinning/);
});

test('nothing to say gives no section', () => {
  installFakeDom();
  assert.equal(rightNowSection({ now: {} }), null);
});

test('the Condition box follows Doing and stands before Thinking, with the Here tags\' tones; away or empty, none', () => {
  installFakeDom();
  const condition = [{ id: 'wounds:Hurt', label: 'Hurt', tone: 'red' }, { id: 'other:tipsy', label: 'tipsy', tone: 'blue' }];
  const sec = rightNowSection({ now: { where: 'the yard', doing: 'grinning', thought: 'Ha.', condition } });
  assert.deepEqual(sec.querySelectorAll('.bl').map(label => label.textContent), ['Where', 'Doing', 'Condition', 'Thinking']);
  assert.deepEqual(sec.querySelectorAll('.here-tag').map(tag => [tag.textContent, tag.classList.contains(`tone-${tag.textContent === 'Hurt' ? 'red' : 'blue'}`)]), [['Hurt', true], ['tipsy', true]]);
  assert.doesNotMatch(rightNowSection({ now: { where: 'the yard', condition: [] } }).textContent, /Condition/);
  assert.doesNotMatch(rightNowSection({ now: { lastPlace: 'the ford', condition } }).textContent, /Condition/);
});
