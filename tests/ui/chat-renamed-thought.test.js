import test from 'node:test';
import assert from 'node:assert/strict';
import { gather } from '../../ui/select/gather.js';
import { selectDrawer } from '../../ui/select/chat.js';

// The chatter drawer finds a thought written under any of a person's names (NPC State keeps the old name of a renamed person as another name).
const person = { id: 'npc_girl', name: 'Rime', aliases: ['frost-dragon girl'], present: true, meters: {} };
const drawer = chatter => {
  const answers = { 'people.list': [person], 'scene.present': ['Rime'], 'chatter.head': chatter };
  return selectDrawer(gather(name => answers[name] ?? null))[0];
};

test('a thought under an old name is shown beside the renamed person, whatever its case', () => {
  assert.equal(drawer([{ name: 'Frost-Dragon Girl', text: 'It is cold.' }]).thought, 'It is cold.');
});

test('a thought under the shown name wins over one under another name; someone else\'s is not taken', () => {
  assert.equal(drawer([{ name: 'frost-dragon girl', text: 'old' }, { name: 'Rime', text: 'new' }]).thought, 'new');
  assert.equal(drawer([{ name: 'Oren', text: 'mine' }]).thought, null);
});
