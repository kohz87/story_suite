import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { dossierOne } from '../../../ui/select/dossier-one.js';
import { DOSSIER_SHAPE } from '../../../ui/contract/dossier.js';
import { checkShape } from '../../../ui/contract/shapes.js';
import { fakeReader } from './dossier-fixtures.js';

describe('dossierOne', () => {
  it('gives one person their view-model, matching DOSSIER_SHAPE', () => {
    const one = dossierOne(fakeReader(), 'a');
    assert.deepEqual(checkShape(one, DOSSIER_SHAPE), []);
    assert.equal(one.id, 'a');
    assert.equal(one.name, 'Sister Temiwa');
    assert.equal(one.here, true);
    assert.equal(one.portrait, 'https://example.invalid/temiwa.png');
  });

  it('asks for that person\'s own records only (no other person\'s dossier, meters or ladder)', () => {
    const log = [];
    dossierOne(fakeReader(log), 'a');
    const asked = (name) => log.filter(([n]) => n === name).map(([, args]) => args);
    assert.deepEqual(asked('people.dossier'), [{ id: 'a' }]);
    assert.deepEqual(asked('npc.meters').map(args => args.name), ['Sister Temiwa']);
    assert.deepEqual(asked('npc.next').map(args => args.name), ['Sister Temiwa']);
    assert.deepEqual(asked('journal.witnesses').map(args => args.name), ['Sister Temiwa']);
  });

  it('reads the shared answers once, not once per person', () => {
    const log = [];
    dossierOne(fakeReader(log), 'b');
    const count = name => log.filter(([n]) => n === name).length;
    for (const name of ['people.list', 'people.travelling', 'people.ties', 'director.away.view', 'npc.cast', 'scene.present']) assert.equal(count(name), name === 'npc.cast' ? 2 : 1, name);
  });

  it('returns null for an unknown id, and for a person whose dossier the store does not answer', () => {
    assert.equal(dossierOne(fakeReader(), 'nobody'), null);
    assert.equal(dossierOne(fakeReader([], { 'people.dossier': () => null }), 'a'), null);
  });

  it('works with a chat that has no people yet (the list is null)', () => {
    assert.equal(dossierOne(fakeReader([], { 'people.list': null }), 'a'), null);
  });
});

describe('dossierOne condition', () => {
  const tags = { tags: [{ kind: 'wounds', text: 'Hurt' }, { kind: 'other', text: 'tipsy' }] };
  const reader = log => fakeReader(log, { 'people.condition': () => tags });

  it('someone here carries their people.condition tags in now', () => {
    const log = [];
    const one = dossierOne(reader(log), 'a');
    assert.deepEqual(checkShape(one, DOSSIER_SHAPE), []);
    assert.deepEqual(one.now.condition, [{ id: 'wounds:Hurt', label: 'Hurt', tone: 'red' }, { id: 'other:tipsy', label: 'tipsy', tone: 'blue' }]);
    assert.deepEqual(log.filter(([name]) => name === 'people.condition').map(([, args]) => args), [{ id: 'a' }]);
  });

  it('someone away carries none, and no tags leaves the key out', () => {
    assert.equal('condition' in dossierOne(reader([]), 'b').now, false);
    assert.equal('condition' in dossierOne(fakeReader(), 'a').now, false);
  });
});
