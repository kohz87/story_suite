// No reply waits on the Director's judges: each asks the host for a call that gives up its turn to one a reply does wait on.
import test from 'node:test';
import assert from 'node:assert/strict';

import { createRollAsker } from '../../../modules/arc/judge/roll-ask.js';
import { createWorldJudgeAsker } from '../../../modules/arc/judge/world-ask.js';
import { judgePlan } from '../../../modules/arc/judge/run.js';

const tick = () => new Promise(resolve => setImmediate(resolve));

function seen() {
    const requests = [];
    const callModel = async request => {
        requests.push(request);
        return { ok: false, text: '', error: 'FAILED' };
    };
    return { requests, callModel, view: { model: { callModel }, query: () => null, chatId: () => 'chat' } };
}

const ITEM = { id: 'e1', key: 'k1', name: 'The flood', summary: 'The river rises.', place: 'Highmark', conditions: [] };

test('the daily roll judge, the new-entry judge and the arc judge each mark their call `yields`', async () => {
    const made = seen();
    createRollAsker().kick(made.view, { day: 3, items: [ITEM] }, false);
    createWorldJudgeAsker().kick(made.view, [ITEM]);
    await judgePlan({ api: { callModel: made.callModel }, brief: {}, ask: () => null, read: { arc: null, items: [{ kind: 'beat', key: 'Flight', desc: 'families leave' }] } });
    await tick();
    await tick();
    assert.deepEqual(made.requests.map(request => request.module).sort(), ['story-director arc judge', 'story-director roll judge', 'story-director world judge']);
    assert.ok(made.requests.every(request => request.yields === true));
});
