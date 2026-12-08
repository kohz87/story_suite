// What is left where the scene is now is within reach of the story's item lines (owner, 3 Dec: the handcart left at the cave was mended there and
// its note never changed; the meat there was eaten and stayed): `~ item` and `- item` reach it there, `+ item X | left at: <place>` gains it
// there, and nothing at another place is touched. A rebuild and a reload equal live.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHost } from '../../../testkit/index.js';
import { reload, clone } from '../../core/helpers/timeline.js';
import { fresh, reply } from './bag-flow.helpers.js';

const rows = host => {
  const inv = host.head().domains.inventory;
  return Object.values(inv.stacks).map(stack => [inv.defs[stack.def].name, stack.qty, stack.note ?? '', stack.place ?? '']).sort((a, b) => a[0].localeCompare(b[0]));
};

test('a thing left where the scene is changes there; a gain left at a place goes there; elsewhere is out of reach', async t => {
  const host = await fresh(t);
  await host.send('Camp.', reply('You camp in the cave.', [
    '~ place Hill Cave | kind: cave | region: Downs',
    '+ item Damaged Handcart | note: cracked wheel | left at: Hill Cave',
    '+ item Fresh Venison | kind: supply | qty: 2 | note: 2 days | left at: Hill Cave',
  ]));
  assert.deepEqual(rows(host), [['Damaged Handcart', 1, 'cracked wheel', 'Hill Cave'], ['Fresh Venison', 2, '2 days', 'Hill Cave']], 'gained at the cave, not carried');
  await host.send('Mend it.', reply('You mend the cart and eat.', ['~ item Damaged Handcart | note: mended with oak pins', '- item Fresh Venison | qty: 1']));
  assert.deepEqual(rows(host), [['Damaged Handcart', 1, 'mended with oak pins', 'Hill Cave'], ['Fresh Venison', 1, '2 days', 'Hill Cave']], 'changed where it is');
  // (a reply that moves on still reaches where it began, itemsHere3: so the change comes a reply later)
  await host.send('Walk.', reply('You walk off.', ['~ place Long Road | kind: wild | region: Downs']));
  await host.send('Look back.', reply('Smoke behind you.', ['~ item Damaged Handcart | note: burnt', '- item Fresh Venison | qty: 1']));
  // (a `~` line finds what is stored elsewhere since the `cartLoad` rule: the note changes there, the stack stays; a `-` line stays out of reach)
  assert.equal(rows(host)[0][2], 'burnt', 'a note finds the cart stored at the cave');
  assert.deepEqual(rows(host)[1], ['Fresh Venison', 1, '2 days', 'Hill Cave'], 'a loss from another place is out of reach');
  const live = JSON.stringify(host.head().domains);
  host.store.rebuild();
  assert.equal(JSON.stringify(host.head().domains), live, 'a rebuild equals live');
  const cold = await reload(createHost, { chat: clone(host.ctx.chat), metadata: clone(host.ctx.chatMetadata) }, [], {});
  t.after(() => cold.close());
  assert.equal(JSON.stringify(cold.head().domains), live, 'a reload equals live');
});
