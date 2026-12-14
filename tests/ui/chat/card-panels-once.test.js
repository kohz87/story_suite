// A card tab's view is read once for one draw (what it was drawn from, then its content) and again for the next draw.
import test from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom } from '../../helpers/ui-fake-dom.js';
import { createCardPanels } from '../../../ui/chat/card-panels.js';
import { createFakePort } from '../../../ui/port/fake-port.js';

test('sig and node share one read inside a draw; nothing is left for a later draw, another tab or another chat', async () => {
  const doc = installFakeDom();
  const base = createFakePort();
  const read = [];
  const panels = createCardPanels({ port: { ...base, view: (name, args) => { read.push(name); return base.view(name, args); } }, doc });
  const count = () => read.splice(0).filter(name => name === 'bag' || name === 'you').join();
  panels.sig('bag');
  panels.node('bag');
  assert.equal(count(), 'bag');
  panels.node('bag');
  assert.equal(count(), 'bag', 'taken once');
  panels.sig('bag');
  panels.node('you');
  assert.equal(count(), 'bag,you', 'another tab reads its own');
  panels.sig('bag');
  await null;
  await null;
  panels.node('bag');
  assert.equal(count(), 'bag,bag', 'the draw was over');
});
