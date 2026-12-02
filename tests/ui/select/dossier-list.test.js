import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { dossierList } from '../../../ui/select/dossier-list.js';
import { dossierOne } from '../../../ui/select/dossier-one.js';
import { libraryPeople } from '../../../ui/tabs/people/dossier/library-sets.js';
import { ROWS, fakeReader } from './dossier-fixtures.js';

const byId = rows => Object.fromEntries(rows.map(row => [row.id, row]));

describe('dossierList', () => {
  it('gives one row per person in the list order, with the fields the library reads', () => {
    const rows = dossierList(fakeReader());
    assert.deepEqual(rows.map(row => row.id), ['a', 'b', 'c', 'd']);
    const [temiwa, torka, maren, hob] = rows;
    assert.equal(temiwa.here, true);
    assert.equal(temiwa.following, true);
    assert.equal(temiwa.seenTurn, 12);
    assert.equal(temiwa.portrait, 'https://example.invalid/temiwa.png');
    assert.equal(temiwa.profile.role, 'Guild chaplain');
    assert.equal(temiwa.profile.aliases, 'Tem');
    assert.equal(temiwa.now.where, 'by the notice board');
    assert.equal(torka.here, false);
    assert.equal(torka.dormant, false);   // (a party member is never dormant)
    assert.equal(torka.inParty, true);
    assert.equal(torka.now.lastPlace, 'Harbour Road');
    assert.equal(maren.life, 'presumed');
    assert.equal(maren.here, false);
    assert.equal(hob.dormant, true);
    assert.equal(hob.inParty, false);
  });

  it('agrees with the full view-model on every field the library sorts, searches and draws by', () => {
    const rows = byId(dossierList(fakeReader()));
    for (const id of ['a', 'b', 'c', 'd']) {
      const full = dossierOne(fakeReader(), id);
      const row = rows[id];
      assert.equal(row.id, full.id);
      assert.equal(row.name, full.name);
      assert.equal(row.life, full.life, `${id} life`);
      assert.equal(row.here, full.here, `${id} here`);
      assert.equal(row.inParty, full.inParty, `${id} inParty`);
      assert.equal(row.dormant, full.dormant, `${id} dormant`);
      assert.equal(row.following, full.following, `${id} following`);
      assert.equal(row.seenTurn, full.seenTurn, `${id} seenTurn`);
      assert.equal(row.portrait, full.portrait, `${id} portrait`);
      assert.equal(row.profile.role, full.profile.role, `${id} role`);
      assert.equal(row.profile.aliases, full.profile.aliases, `${id} aliases`);
      assert.equal(row.now.where ?? null, full.now.where ?? null, `${id} where`);
      assert.equal(row.now.lastPlace ?? null, full.now.lastPlace ?? null, `${id} lastPlace`);
    }
  });

  // The store leaves `location` out of a present person's people.list row (domain/queries.js rowOf), so their library place is null: a known gap.
  it('gives a present person no place when the store leaves their location out of the list (known gap)', () => {
    const rows = dossierList(fakeReader([], { 'people.list': [{ ...ROWS.a, location: null }] }));
    assert.equal(rows[0].now.where, null);
  });

  it('orders the same as libraryPeople over each person view-model', () => {
    const listOrder = libraryPeople(byId(dossierList(fakeReader()))).map(row => row.id);
    const mapOrder = libraryPeople(Object.values(ROWS).map(row => dossierOne(fakeReader(), row.id)).filter(Boolean)).map(row => row.id);
    assert.deepEqual(listOrder, mapOrder);
  });

  it('asks for no person\'s own records (only the shared people answers)', () => {
    const log = [];
    dossierList(fakeReader(log));
    const names = log.map(([name]) => name);
    for (const banned of ['people.dossier', 'npc.meters', 'npc.next', 'npc.cast', 'journal.witnesses']) assert.equal(names.includes(banned), false, banned);
  });

  it('is empty while the chat has no people yet', () => {
    assert.deepEqual(dossierList(fakeReader([], { 'people.list': null })), []);
  });
});
