// Arsveil-Type0 with the Director's daily pass on, in a chat on the start date: the Open Muster's rumour is blocked by a ×0 there, so it is never put to the judge,
// neither as a candidate nor in a prompt, while other events are.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { aiMessage, createHost } from '../../testkit/index.js';
import { castPlans } from '../../modules/cast/cast/index.js';
import { createModule } from '../../modules/director/module.js';
import { rollAsker } from '../../modules/arc/judge/roll-ask.js';
import { rollCandidates } from '../../modules/world/chronicle/world-judge/look-ahead.js';
import { FEATURE, reply, settle } from '../modules/world/judge/judge-host.helpers.js';
import { rollModel } from '../modules/world/judge/roll-judge.helpers.js';
import { fakeFightRunner } from '../suite/integration/director/helpers/fake-fight-runner.js';

const read = folder => readFileSync(new URL(`../../examples/packs/${folder}/pack.json`, import.meta.url), 'utf8');

test('daily pass, a chat on the start date: the rumour is never a candidate and no prompt carries it', async () => {
    rollAsker.clear();
    const model = rollModel(['1: accept']);
    let host = null;
    const module = createModule({ host: { settings: id => host?.sdk.settings(id) ?? null, substitute: text => host?.sdk.substitute(text), feature: id => host?.features.on(id), callModel: request => model.callModel(request), canCallModel: () => true, chat: () => [] } });
    host = await createHost({ modules: [fakeFightRunner(), module], settings: { modules: { 'story-director': { 'tracker.maxJump': 90, 'arc.dailyPass': true } } } });
    try {
        host.features.set(FEATURE, true);
        for (const folder of ['arsveil-type0', 'ersveil-game']) assert.equal((await host.packs.packs.install(read(folder), { origin: `${folder}.json` })).ok, true);
        await host.st.loadChat([aiMessage('The story begins.')]);
        const view = () => ({ state: host.head(), query: (name, args) => host.sdk.query(name, args) });
        let seen = 0;
        for (const jump of ['+1d', '+1d', '+30d', '+90d', '+1d', '+90d', '+90d']) {
            castPlans.clear();
            await host.send('Go on.', reply('Time passes.', [`! time ${jump}`]));
            await settle();
            const ids = rollCandidates(view(), { all: true })?.items.map(item => item.id) ?? [];
            seen += ids.length;
            assert.ok(!ids.includes('t0-muster-rumour'), `${jump}: ${ids.join(', ')}`);
        }
        assert.ok(seen > 0 && model.calls > 0, 'other events are candidates and the pass asks');
        assert.equal(host.head().domains.chronicle.daily[0].events['t0-muster-rumour'].state, 'eligible', 'its row alone reads as eligible');
        for (const request of model.prompts) assert.doesNotMatch(request.prompt, /Word runs down the rivers/);
    } finally { host.close(); rollAsker.clear(); }
});
