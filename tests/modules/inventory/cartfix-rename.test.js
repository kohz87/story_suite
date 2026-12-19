// A loaded story mount's header renamed in the same Save as an edit to what is under it (made-up animals): still that mount renamed, never a
// carrier made beside it, whether a line's count changed, a line was added, removed or moved out.
import test from 'node:test';
import assert from 'node:assert/strict';
import { story, planned, save, stack, same } from './cartload.helpers.js';
import { stacksNamed } from './bag-flow.helpers.js';

const rename = text => text.replace('> Piebald ox | ', '> Spotted ox | ').replace('> Piebald ox > Sack of barley', '> Spotted ox > Sack of barley');
const CASES = [
  ['a count changed', text => text.replace('Dried plums | 3 |', 'Dried plums | 2 |')],
  ['a line added', text => text.replace('Dried plums | 3 |', 'Dried plums | 3 |\nSalt | 1 |')],
  ['a line removed', text => text.replace('Dried plums | 3 |\n', '')],
  ['a line moved out', text => text.replace('Dried plums | 3 |\n', '').replace(/(\[Inventory > Marlow( \| \d+)?\])/, '$1\nDried plums | 3 |')],
];

for (const [label, edit] of CASES) {
  test(`renamed with ${label} under it: the mount renamed, no second carrier`, async t => {
    const host = await story(t);
    const { plan } = planned(host, text => edit(rename(text)));
    assert.deepEqual(plan.errors, []);
    assert.deepEqual(plan.mounts, [{ mount: 'Piebald ox', name: 'Spotted ox' }]);
    assert.equal(plan.payload?.containers, undefined, 'no carrier made');
    await save(host, text => edit(rename(text)));
    assert.equal(host.sdk.query('mounts.list').length, 1);
    assert.equal(host.sdk.query('mounts.list')[0].name, 'Spotted ox');
    assert.equal(stacksNamed(host, 'Spotted ox').length, 0, 'no carrier item');
    assert.equal(stack(host, 'Sack of barley').on, 'm:piebald ox', 'the sack stays on the mount');
    await same(t, host, label);
  });
}

test('a new bag written beside a mount header that is gone, with different lines under it, is a new carrier', async t => {
  const host = await story(t);
  const { plan } = planned(host, text => text.replace(/\[Inventory > Marlow > Piebald ox( > Sack of barley)? \| \d+\]\n[^[]*/g, '').concat('\n\n[Inventory > Marlow > Feed sack | 20]\nGrain | 1 |'));
  assert.deepEqual(plan.errors, []);
  assert.deepEqual(plan.mounts, [{ mount: 'Piebald ox', remove: true }]);
  assert.equal(plan.payload?.containers?.add?.[0]?.name, 'Feed sack');
});
