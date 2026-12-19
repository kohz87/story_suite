import test from 'node:test';
import assert from 'node:assert/strict';
import { storedCooldowns, storedEvents } from '../../../../modules/world/daily/stored.js';
import { scaleDays } from '../../../../modules/world/daily/durations.js';

test('a row that says only dormant is left out of the stored events; every other row stays as it is', () => {
    const events = { a: { state: 'dormant' }, b: { state: 'dormant', closed: 4 }, c: { state: 'eligible', fired: 3 }, d: { state: 'ended', fired: 1, ended: 2 } };
    assert.deepEqual(storedEvents(events), { b: events.b, c: events.c, d: events.d });
    const kept = { c: events.c };
    assert.equal(storedEvents(kept), kept, 'nothing to leave out: the same object');
});

test('a cooldown is kept while a later day can still read it at the slowest tempo; a spent one, or one of a template with no cooldown, goes', () => {
    const season = { id: 'open-feud', cooldown: { days: 91, perPlace: true } };
    const realm = { id: 'levy', cooldown: { days: 365, perPlace: false } };
    const none = { id: 'fair', cooldown: null };
    const longest = scaleDays(91, 4);
    const day = 10_000;
    const cooldowns = { 'open-feud@Ash': day - longest + 1, 'open-feud@Oak': day - longest, levy: day - 400, 'fair@Ash': day - 1, 'gone@Ash': 5 };
    assert.deepEqual(storedCooldowns(cooldowns, [season, realm, none], day), { 'open-feud@Ash': day - longest + 1, levy: day - 400, 'gone@Ash': 5 }, 'a template the pack no longer has keeps its row');
    const fresh = { 'open-feud@Ash': day - 1 };
    assert.equal(storedCooldowns(fresh, [season], day), fresh, 'nothing spent: the same object');
});
