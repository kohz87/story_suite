// A hook the story wrote stays a lead after the arc planner takes it into an arc (owner play report 2 Dec: "New lead" with an empty Journal).
import test from 'node:test';
import assert from 'node:assert/strict';
import { leadsOf } from '../../../../modules/world/world/elsewhere-parts/leads.js';

const toolsWith = receipts => ({ query: name => (name === 'director.time' ? { minutes: 100 } : undefined), receipts: () => receipts });
const toldBy = cause => [{ index: 1, receipt: { type: 'capture.hook', cause, data: { thread: 'h1' } } }];
const hook = extra => ({ id: 'h1', kind: 'hook', status: 'active', key: "Smugglers' Crate", summary: 'two warm eggs under the fish-steps', fields: {}, ...extra });
const names = (thread, receipts = []) => leadsOf({ domains: { director: { threads: { h1: thread } } } }, toolsWith(receipts)).map(row => row.name);

test('a story hook the planner took into an arc is still a lead (a reply line wrote it)', () => {
  assert.deepEqual(names(hook({ offer: false, track: { arc: 'arc_1', created: { time: 50 }, seen: { turn: 2, time: 50 } } }), toldBy('story')), ["Smugglers' Crate"]);
  assert.deepEqual(names(hook({ offer: true, track: { created: { time: 50 } } }), toldBy('story')), ["Smugglers' Crate"]);
});

test('a planner thread or offer no reply line wrote stays hidden', () => {
  assert.deepEqual(names(hook({ offer: false, track: { arc: 'arc_1', created: { time: 50 }, seen: { turn: 1, time: 50 } } }), toldBy('ui')), []);
  assert.deepEqual(names(hook({ offer: true, track: { created: { time: 50 } } })), []);
});
