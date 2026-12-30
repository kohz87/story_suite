// What `- item … | left at:` takes when the same thing lies loose and in a bag (static rule mark `downLoose`; owner, 30 Dec): the loose ones first, whatever their IDs; an older reply keeps its pick.
import test from 'node:test';
import assert from 'node:assert/strict';
import { reply, fresh, same } from './bag-flow.helpers.js';
import { unmarked } from '../skills/skills-pass-helpers.js';

const rope = host => { const { defs, stacks } = host.head().domains.inventory; return Object.values(stacks).filter(stack => defs[stack.def].name === 'Rope').map(stack => `${stack.qty} ${stack.in ? 'bag' : stack.place ?? 'loose'}`).sort(); };
async function story(t) {
  const host = await fresh(t);
  await host.send('Start.', reply('Start.', ['~ place Low Ford', '+ item Rope | qty: 3', '+ item Deep Sack | kind: bag']));
  await host.send('Packed.', reply('Packed.', ['- item Rope | qty: 2 | to: Deep Sack']));
  assert.deepEqual(rope(host), ['1 loose', '2 bag']);
  return host;
}

test('the loose one is put down and the packed ones stay, every time; more than the loose ones takes the rest from the bag; replay == live', async t => {
  for (let run = 0; run < 8; run += 1) {
    const host = await story(t);
    await host.send('Left.', reply('Left.', ['- item Rope | qty: 1 | left at: Low Ford']));
    assert.deepEqual(rope(host), ['1 Low Ford', '2 bag']);
    if (!run) await same(t, host, 'loose');
  }
  const host = await story(t);
  await host.send('Left.', reply('Left.', ['- item Rope | qty: 2 | left at: Low Ford']));
  assert.equal(rope(host).includes('1 bag'), true);
  assert.equal(rope(host).some(row => row.endsWith('loose')), false);
  await same(t, host, 'both');
});

test('a line that names the bag takes from the bag; a reply from before the rule takes by ID as it did', async t => {
  const host = await story(t);
  await host.send('Left.', reply('Left.', ['- item Rope | qty: 1 | in: Deep Sack | left at: Low Ford']));
  assert.deepEqual(rope(host), ['1 Low Ford', '1 bag', '1 loose']);
  const picks = new Set();
  for (let run = 0; run < 24 && picks.size < 2; run += 1) {
    const old = await story(t);
    unmarked(old, 'downLoose');
    await old.send('Left.', reply('Left.', ['- item Rope | qty: 1 | left at: Low Ford']));
    picks.add(rope(old).join());
  }
  assert.equal(picks.size, 2);
});
