// The Journal's news Edit: the World editor opens with what the news says now, its place included.
import test from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom } from '../helpers/dom.js';
import { createFakePort } from '../../../ui/port/fake-port.js';
import { selectWorld } from '../../../ui/select/world.js';
import { createTabViews } from '../../../ui/shell/tab-views.js';

test('a piece of news that happened at a place opens with its title, words, state and place, with or without the atlas', () => {
  installFakeDom();
  // (the Journal reads the world's news with no atlas answers)
  const { news } = selectWorld({ worldView: { news: [{ id: 'n1', name: 'Two mules lost', summary: 'On the north road.', state: 'ongoing', place: 'Bluewatch' }] } });
  const doc = globalThis.document;
  const root = createTabViews({ port: createFakePort(), doc })('journal', { quests: [], leads: [], closed: [], news });
  root.querySelector('[data-fold="news"] .jnl-act').click();
  const form = doc.body.querySelector('.qsheet[data-edit="news"]');
  assert.deepEqual(form.querySelectorAll('input, textarea, select').map(field => field.value), ['Two mules lost', 'On the north road.', 'ongoing', 'Bluewatch']);
});
