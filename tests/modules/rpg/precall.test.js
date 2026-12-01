// The RPG's beforeGenerate hook on the real host (testkit createHost: registry, command bus, store, turn): merged hook limits and the
// "send without the RPG" flag. The roll planner is gone: the hook offers the fight kind and asks no model for a plan.
import test from 'node:test';
import assert from 'node:assert/strict';
import { hostAvailable } from '../../../testkit/index.js';
import { createLeanRpgPart, createPrecall } from '../../../modules/rpg/index.js';
import { setup } from './helpers.js';
import { v1Blocks } from './board/v1.helpers.js';
import { discardBoard } from '../../core/helpers/board-port.js';

const available = await hostAvailable();
const skip = available.ok ? false : available.reason;
const MESSAGE = 'I hit the lead rat with Iron Breath, Ren covers me with Spark.';

test('with the feature off none of the RPG settings is read: nothing is offered', async () => {
    const boom = () => { throw new Error('read'); };
    const precall = createPrecall({ chat: boom, metadata: boom });
    assert.equal(await precall.beforeGenerate({ feature: () => false, settings: boom, state: {} }, { type: 'normal' }), null);
});

test('discarding a fight clears even an older unsent copy', () => {
    const open = id => ({ id: `anchor:0:story-block/fight`, kindId: 'story-block/fight', origin: 'anchor', anchor: 'anchor', attempt: 0, setup: { id, groups: [] }, steps: [] });
    const meta = { storySuiteInteraction: { open: open('fight'), send: { anchor: 'anchor', message: 'm', payload: { id: 'fight' } } } };
    assert.equal(discardBoard(meta), true);
    assert.equal(meta.storySuiteInteraction.send, undefined);
    assert.equal(meta.storySuiteInteraction.attempts.anchor, 1);
    meta.storySuiteInteraction.open = open('other');
    meta.storySuiteInteraction.send = { anchor: 'anchor', message: 'm', payload: { id: 'fight' } };
    assert.equal(discardBoard(meta), true);
    assert.equal(meta.storySuiteInteraction.send, undefined);
});

// ---- hooks: the part's limit, merged hooks, and the no-dice flag ------------------------------------------------------

test('B3: merged beforeGenerate hooks each keep their own limit: a slow part is reported and the others\' lines and commands stay', async () => {
    const { mergeParts } = await import('../../../modules/scene/domains/index.js');
    const slow = Object.assign(() => new Promise(() => {}), { timeoutMs: 60 });
    const merged = mergeParts([
        { hooks: { beforeGenerate: () => ['first'] } },
        { hooks: { beforeGenerate: slow } },
        { hooks: { beforeGenerate: () => { throw new Error('bad'); } } },
        { hooks: { beforeGenerate: () => ({ lines: ['last'], commands: [{ type: 'x.y' }] }) } },
    ]);
    // (A declared limit below the generic one is not used: hookTimeout never shortens a hook.)
    const started = Date.now();
    const out = await Promise.race([merged.hooks.beforeGenerate({}), new Promise(resolve => setTimeout(resolve, 4000, 'late'))]);
    assert.notEqual(out, 'late');
    assert.ok(Date.now() - started >= 2400, 'the slow part got the generic 2.5 s');
    assert.deepEqual(out.lines, ['first', 'last']);
    assert.deepEqual(out.commands, [{ type: 'x.y' }]);
    assert.deepEqual(out.problems.map(entry => entry.code), ['TIMEOUT', 'FAILED']);
    assert.ok(merged.hooks.beforeGenerate.timeoutMs > 4 * 2500);
});

test('"Send without the RPG for now": the next reply is sent with no fight set-up, then the flag goes and the one after is as usual', { skip }, async () => {
    const { host, callModel } = await setup({ blocks: v1Blocks(), board: true });
    host.ctx.chatMetadata = { storySuite: { rpgStart: { asked: true, skip: true } } };
    await host.send(MESSAGE, 'The rats scatter.');
    assert.equal(callModel.calls.length, 0, 'no model call');
    assert.deepEqual(host.ctx.chatMetadata.storySuite, { rpgStart: { asked: true } }, 'the flag is let go once the reply is captured; the choice stays');
    await host.send(MESSAGE, 'The rats scatter again.');
    assert.equal(callModel.calls.length, 0, 'no model is ever asked for a plan');
    host.close();
});

test('the no-dice flag is only for a normal send, and a chat that never used it gets nothing written for it, with the feature on or off', { skip }, async () => {
    for (const feature of [true, false]) {
        const { host } = await setup({ blocks: v1Blocks(), board: true, feature });
        host.ctx.chatMetadata = { storySuite: { other: 1 }, keep: true };
        const before = JSON.stringify(host.ctx.chatMetadata);
        await host.send(MESSAGE, 'The rats scatter.');
        await host.swipe('Again.');
        assert.equal(JSON.stringify(host.ctx.chatMetadata).includes('rpgStart'), false, `feature ${feature}: nothing written`);
        assert.deepEqual(host.ctx.chatMetadata.storySuite, JSON.parse(before).storySuite, `feature ${feature}: the chat's own notes are as they were`);
        host.close();
    }
    // A swipe is planned even while the flag is still set (it is for the send that follows the choice).
    const { host, callModel } = await setup({ blocks: v1Blocks(), board: true });
    await host.send(MESSAGE, 'The rats scatter.');
    host.ctx.chatMetadata = { storySuite: { rpgStart: { skip: true } } };
    await host.swipe('Swiped.');
    assert.equal(callModel.calls.length, 0, 'no model call');
    host.close();
});
