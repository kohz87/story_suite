// The pre-roll never waits for the planner, and the planner is never cut off for it: with both on one connection the next send's check
// is rolled at once while the planner's call runs on, and its answer lands, however often the reader sends meanwhile. No failure is told.
import test from 'node:test';
import assert from 'node:assert/strict';

import { checksModule } from '../../../../modules/checks/module.js';
import { OPENING, castHost, castSource, entry, people, said, settle, withRoads } from './helpers.js';

const FENNA = entry('fenna', { start: { place: 'Bluewatch docks', goal: 'keep the night ferry running', routine: 'works the night ferry' } });
const DAY2 = ['~ time June 4, 1200, 08:00 am'];
const ANSWER = '~ cast fenna | Ashford | took the ferry upriver to Ashford for the guild';

for (const profile of ['', 'Quick']) {
    test(`a planner call still out holds no pre-roll and is not cut off by sends (${profile || 'the chat\'s connection'})`, async t => {
        t.mock.method(console, 'warn', () => {});
        const planner = [];
        let preRolls = 0;
        let answerPlan = null;
        let aborted = false;
        const call = async (prompt, options) => {
            if (prompt.startsWith('You sort one message')) {
                preRolls += 1;
                return 'none';
            }
            planner.push(prompt);
            return new Promise((resolve, reject) => {
                answerPlan = resolve;
                options?.signal?.addEventListener('abort', () => {
                    aborted = true;
                    reject(new Error('aborted'));
                });
            });
        };
        const host = await castHost({ source: withRoads(castSource([FENNA])), model: call, hostSettings: { quickConnection: profile }, extra: [checksModule] });
        try {
            host.settings.set('story-block', 'assistClassifier', true);
            await host.send('Hello.', said('Dawn.', OPENING));
            await host.send('Sleep.', said('Morning.', DAY2));
            await new Promise(resolve => setImmediate(resolve));
            assert.equal(planner.length, 1, 'the planner is out');
            const before = preRolls;
            const started = Date.now();
            // A reader who sends again and again before the planner answers: each send's check is rolled at once.
            for (let n = 0; n < 5; n += 1) await host.send(`I try to climb the wall ${n}.`, said('Up you go.'));
            assert.ok(Date.now() - started < 5000, 'no send waited for the planner');
            assert.equal(preRolls - before, 5, 'each pre-roll was asked');
            assert.deepEqual([aborted, planner.length], [false, 1], 'the one call runs on: not cut off, not asked again');
            answerPlan(ANSWER);
            await settle();
            await host.send('Wait.', said('Quiet.'));
            assert.equal(people(host)['ersveil:fenna'].where, 'Ashford');
            assert.equal(host.turn.problems().some(item => item.code === 'CAST_PLAN_FAILED'), false);
        } finally {
            host.close();
        }
    });
}
