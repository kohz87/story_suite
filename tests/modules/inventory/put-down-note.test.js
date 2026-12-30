// The `note:` of a `- item … | left at:` line (static rule mark `downNote`; owner, 30 Dec): kept on what was put down, not on what is still carried; an older reply leaves it out.
import test from 'node:test';
import assert from 'node:assert/strict';
import { reply, fresh, same } from './bag-flow.helpers.js';
import { unmarked } from '../skills/skills-pass-helpers.js';

const rope = host => { const { defs, stacks } = host.head().domains.inventory; return Object.values(stacks).filter(stack => defs[stack.def].name === 'Rope').map(stack => `${stack.qty} ${stack.place ?? 'carried'}: ${stack.note ?? ''}`).sort(); };
async function story(t) {
  const host = await fresh(t);
  await host.send('Start.', reply('Start.', ['~ place Low Ford', '+ item Rope | qty: 3 | note: dry']));
  return host;
}

test('the note goes on what is left there; replay == live; a line with none keeps the old note', async t => {
  const host = await story(t);
  await host.send('Left.', reply('Left.', ['- item Rope | qty: 1 | left at: Low Ford | note: wet, by the door']));
  assert.deepEqual(rope(host), ['1 Low Ford: wet, by the door', '2 carried: dry']);
  await same(t, host, 'note');
  await host.send('All.', reply('All.', ['- item Rope | qty: 2 | left at: Low Ford']));
  assert.deepEqual(rope(host), ['1 Low Ford: wet, by the door', '2 Low Ford: dry']);
});

test('a reply from before the rule leaves the note out', async t => {
  const host = await story(t);
  unmarked(host, 'downNote');
  await host.send('Left.', reply('Left.', ['- item Rope | qty: 1 | left at: Low Ford | note: wet']));
  assert.deepEqual(rope(host), ['1 Low Ford: dry', '2 carried: dry']);
});
