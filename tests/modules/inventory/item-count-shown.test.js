// A line that sets a new count ("~ item Trail rations | qty: 24") shows in the reply's Changes list by how much it changed and what is left.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHost } from '../../../testkit/index.js';

const reply = (...lines) => `They ride on.\n<Changes>\n${lines.join('\n')}\n</Changes>`;
const bagLines = host => (host.sdk.query('reply.changes', {})?.lines ?? []).filter(line => line.glyph === 'item').map(line => [line.line, line.detail]);

test('a lower or higher count shows with the new total; the same count and a note alone show nothing', async () => {
  const host = await createHost();
  await host.send('We pack.', reply('+ item Trail rations | qty: 28', '+ item Oat sacks | qty: 2'));
  assert.deepEqual(bagLines(host), [['+28 Trail rations', null], ['+2 Oat sacks', null]]);
  await host.send('We ride.', reply('~ item Trail rations | qty: 24 | note: four days eaten', '~ item Oat sacks | qty: 2 | note: both opened'));
  assert.deepEqual(bagLines(host), [['−4 Trail rations', 'now 24']]);
  await host.send('We shop.', reply('~ item Trail rations | qty: 30', '- item Trail rations | qty: 1'));
  assert.deepEqual(bagLines(host), [['+5 Trail rations', 'now 29']]);
  host.close();
});
