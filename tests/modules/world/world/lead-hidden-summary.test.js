// A lead whose summary names a secret or an arc is still a lead: only the summary is left out (owner play report 2 Dec: "New lead" in the
// reply's Changes, an empty Journal Leads list).
import test from 'node:test';
import assert from 'node:assert/strict';
import { leadsOf } from '../../../../modules/world/world/elsewhere-parts/leads.js';

const tools = { query: name => (name === 'director.time' ? { minutes: 100 } : undefined), receipts: () => [] };
const hook = extra => ({ id: 'h1', kind: 'hook', status: 'active', key: 'Lantern Ferry', summary: 'the ferryman owes the Grey Warden a debt', fields: {}, track: { created: { time: 50 } }, ...extra });
const secret = { id: 's1', kind: 'secret', status: 'active', key: 'Grey Warden', summary: 'the warden is the lost heir', fields: {} };
const leads = (...threads) => leadsOf({ domains: { director: { threads: Object.fromEntries(threads.map(thread => [thread.id, thread])) } } }, tools);

test('a lead whose summary names a secret is shown by its name, without the summary', () => {
  const rows = leads(hook(), secret);
  assert.deepEqual(rows.map(row => [row.name, row.heard]), [['Lantern Ferry', '']]);
});

test('with nothing hidden in it, the summary is shown as before', () => {
  assert.deepEqual(leads(hook({ summary: 'a ferry that crosses only at dusk' }), secret).map(row => [row.name, row.heard]), [['Lantern Ferry', 'a ferry that crosses only at dusk']]);
});

test('a lead whose own name is the secret\'s is still left out', () => {
  assert.deepEqual(leads(hook({ key: 'The Grey Warden' }), secret), []);
});

test('a summary naming an arc is left out the same way; the lead stays', () => {
  const state = { domains: { director: { threads: { h1: hook({ summary: 'rumours of the Silent Tide reach the docks' }) } }, arc: { arcs: { a1: { id: 'a1', key: 'Silent Tide' } } } } };
  assert.deepEqual(leadsOf(state, tools).map(row => [row.name, row.heard]), [['Lantern Ferry', '']]);
});
