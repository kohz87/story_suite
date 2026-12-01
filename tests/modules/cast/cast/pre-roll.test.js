// The pre-roll never waits for the planner: with both on one connection and a planner call that never answers, the next send's check
// is still rolled at once. On a named connection the planner's call is cut off and asked again after the reply; no failure is told.
import test from 'node:test';
import assert from 'node:assert/strict';

import { OPENING, castHost, castSource, entry, people, said, settle, withRoads } from './helpers.js';

const FENNA = entry('fenna', { start: { place: 'Bluewatch docks', goal: 'keep the night ferry running', routine: 'works the night ferry' } });
const DAY2 = ['~ time June 4, 1200, 08:00 am'];
const ANSWER = '~ cast fenna | Ashford | took the ferry upriver to Ashford for the guild';

for (const profile of ['', 'Quick']) {
    test(`a planner call that never answers does not hold the pre-roll (${profile || 'the chat\'s connection'})`, async t => {
        t.mock.method(console, 'warn', () => {});
        const asked = [];
        let answerPlan = null;
        let answerHung = null;
        const call = async (prompt, options) => {
            const planner = !prompt.startsWith('You sort one message');
            asked.push(planner ? 'cast' : 'pre-roll');
            if (!planner) return 'none';
            if (answerPlan) return answerPlan;
            return new Promise((resolve, reject) => {
                answerHung = resolve;
                options?.signal?.addEventListener('abort', () => reject(new Error('aborted')));
            });
        };
        const host = await castHost({ source: withRoads(castSource([FENNA])), model: call, hostSettings: { quickConnection: profile } });
        try {
            host.settings.set('story-block', 'assistClassifier', true);
            await host.send('Hello.', said('Dawn.', OPENING));
            await host.send('Sleep.', said('Morning.', DAY2));
            await new Promise(resolve => setImmediate(resolve));
            assert.equal(asked.at(-1), 'cast', 'the planner is out');
            const before = asked.length;
            // The first call is still out and never answers; any planner call made from here on answers.
            answerPlan = ANSWER;
            const started = Date.now();
            await host.send('I try to climb the wall.', said('Up you go.'));
            assert.ok(Date.now() - started < 5000, 'the send did not wait for the planner');
            assert.equal(asked.slice(before).filter(kind => kind === 'pre-roll').length, 1, 'the pre-roll was asked');
            assert.equal(host.turn.problems().some(item => item.code === 'CAST_PLAN_FAILED'), false);
            // Named: cut off to make way, so forgotten and asked again after that reply. The chat's own cannot be stopped: it is still the one out.
            assert.equal(asked.slice(before).filter(kind => kind === 'cast').length, profile ? 1 : 0);
            if (!profile) answerHung(ANSWER);
            await settle();
            await host.send('Wait.', said('Quiet.'));
            assert.equal(people(host)['ersveil:fenna'].where, 'Ashford');
            assert.equal(host.turn.problems().some(item => item.code === 'CAST_PLAN_FAILED'), false);
        } finally {
            host.close();
        }
    });
}
