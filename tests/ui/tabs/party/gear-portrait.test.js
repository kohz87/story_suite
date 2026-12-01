// The Party paper-doll's centre circle is the member's portrait.
import test from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom } from '../../../helpers/ui-fake-dom.js';
import { slotsDoll } from '../../../../ui/tabs/party/slots.js';
import { selectParty } from '../../../../ui/select/party.js';
import { partyPortraits } from '../../../../ui/select/gather.js';

const reader = (people, pcId = 'ac_you') => name => (name === 'people.list' ? people : name === 'party.pc' ? { id: pcId } : null);
const ACTORS = [{ id: 'ac_you', name: 'Astra' }, { id: 'ac_mara', name: 'Mara' }, { id: 'ac_tor', name: 'Torka' }];

test('portraits: You = the people row of the party name, else the persona avatar; a companion = their people row (name or alias); none = left out', () => {
  const ctx = () => ({ name1: 'Astra', user_avatar: 'astra face.png' });
  assert.deepEqual(partyPortraits(reader([{ name: 'Mara', portrait: '/img/mara.png' }]), ctx, ACTORS),
    { ac_you: '/User%20Avatars/astra%20face.png', ac_mara: '/img/mara.png' });
  assert.deepEqual(partyPortraits(reader([{ name: 'Astra', portrait: '/img/a.png' }, { name: 'T.', aliases: ['torka'], portrait: '/img/t.png' }]), ctx, ACTORS),
    { ac_you: '/img/a.png', ac_tor: '/img/t.png' });
  assert.deepEqual(partyPortraits(reader([]), () => ({}), ACTORS), {});
});

test('selectParty puts the portrait on the member (a sheet row\'s own wins), and the doll draws it, the initial only as the fallback', () => {
  installFakeDom();
  const vm = selectParty({ actors: ACTORS, pc: { id: 'ac_you' }, portraits: { ac_you: '/User%20Avatars/a.png', ac_mara: '/img/mara.png' }, sheet: [{ id: 'ac_mara', portrait: '/img/own.png' }] });
  assert.deepEqual(vm.members.map(m => m.portrait), ['/User%20Avatars/a.png', '/img/own.png', null]);
  const doll = member => slotsDoll(member, {}).querySelector('.big');
  assert.equal(doll(vm.members[0]).styleProps['background-image'], 'url("/User%20Avatars/a.png")');
  assert.equal(doll(vm.members[0]).textContent, '');
  assert.equal(doll(vm.members[2]).textContent, 'T', 'no portrait: the initial');
  assert.equal(selectParty({ actors: ACTORS }).members[0].portrait, null, 'no portraits given: null as before');
});
