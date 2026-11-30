// The Director's daily pass never asks about an event a ×0 blocks that day: no verdict could change it. Other eligible events are asked about as before.
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { rollCandidates } from '../../../../modules/world/chronicle/world-judge/look-ahead.js';
import { SPEC, daily, day, event, rollHost, rollModel } from './roll-judge.helpers.js';
import { reply } from './judge-host.helpers.js';

test('daily pass: an event blocked by a ×0 is no candidate, while the others are', async () => {
    const blocked = { ...event('feud', '10% over the window'), less_if: { 'fact:peace-sworn': '×0' } };
    // The start world writes the fact, so the ×0 holds from the first step.
    const spec = { ...SPEC, startWorld: { facts: ['peace-sworn'] }, events: [event('omen', '10% over the window'), blocked] };
    const model = rollModel(['1: accept']);
    const host = await rollHost(model, { 'arc.dailyPass': true }, spec);
    try {
        await host.send('Begin.', reply('Dust.', ['~ time June 3, 1200, 08:00 pm']));
        await day(host, 'Day 1.');
        await day(host, 'Day 2.');
        assert.ok(daily(host).facts['peace-sworn'], 'the ×0 holds');
        assert.equal(daily(host).events.feud.state, 'eligible', 'the row alone still reads as eligible');
        const view = { state: host.head(), query: (name, args) => host.sdk.query(name, args) };
        assert.deepEqual(rollCandidates(view, { all: true }).items.map(item => item.id), ['omen']);
        assert.doesNotMatch(model.prompts.at(-1).prompt, /A feud in Highmark/);
        assert.match(model.prompts.at(-1).prompt, /A omen in Highmark/);
    } finally { host.done(); }
});
