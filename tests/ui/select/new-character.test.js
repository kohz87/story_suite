import test from 'node:test';
import assert from 'node:assert/strict';
import { personaSheetOf, showNewCharacter } from '../../../ui/select/new-character.js';

test('Skills on: New character shows with no name and no skills, and hides once either is set', () => {
  assert.equal(showNewCharacter({}), true);
  assert.equal(showNewCharacter({ name: '  ', skillCount: 0 }), true);
  assert.equal(showNewCharacter({ name: 'Rav' }), false);
  assert.equal(showNewCharacter({ skillCount: 2 }), false);
  assert.equal(showNewCharacter({ name: 'Rav', skillCount: 1, personaSheet: true }), false);
});

test('Skills off: New character shows until there is a persona sheet, whatever the name', () => {
  assert.equal(showNewCharacter({ skillsOn: false }), true);
  assert.equal(showNewCharacter({ skillsOn: false, name: 'Rav' }), true);
  assert.equal(showNewCharacter({ skillsOn: false, personaSheet: true }), false);
  assert.equal(showNewCharacter({ skillsOn: false, skillCount: 3, personaSheet: false }), true);
});

test('a persona sheet is a look or an outfit the scene holds for the reader', () => {
  assert.equal(personaSheetOf(undefined), false);
  assert.equal(personaSheetOf({ wearing: 'a cloak' }), false);
  assert.equal(personaSheetOf({ look: '  ' }), false);
  assert.equal(personaSheetOf({ look: 'Tall, sun-brown.' }), true);
  assert.equal(personaSheetOf({ outfit: 'Leather apron' }), true);
});
