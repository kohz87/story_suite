// An afterReply hook may say it has nothing to do (`wanted()` false, as a switch that is off): the host does not run it, draws no head again for it and
// leaves no wait before the next send; wanted again, it runs as before.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHost } from '../../testkit/index.js';
import { reply, settle } from './public-api.helpers.js';

test('a hook whose wanted() is false is passed over: no run, no head drawn again; true or none, it runs', async t => {
    let want = false;
    let wantedThrows = false;
    const calls = [];
    const hook = Object.assign(async info => { calls.push(info.index); }, { wanted: () => { if (wantedThrows) throw new Error('boom'); return want; } });
    const host = await createHost({ modules: [{ id: 'after-test', name: 'After', version: '1', domains: {}, hooks: { afterReply: hook } }] });
    t.after(() => host.close());
    const heads = [];
    host.sdk.on('head', () => heads.push(true));
    const quiet = async () => { heads.length = 0; await host.send('Go.', reply('+ coin 1')); await settle(); return heads.length; };
    const without = await quiet();
    assert.deepEqual(calls, [], 'not run');
    want = true;
    const withIt = await quiet();
    assert.equal(calls.length, 1, 'run');
    assert.equal(withIt, without + 1, 'its run draws the head once more');
    wantedThrows = true;
    await quiet();
    assert.equal(calls.length, 2, 'a wanted() that throws: run, as a hook without one');
});
