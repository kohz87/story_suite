import test from 'node:test';
import assert from 'node:assert/strict';
import { applyHitLine } from '../../../modules/skills/hit-line.js';
import { applyHealLine } from '../../../modules/skills/heal-line.js';
import { applyRestLine } from '../../../modules/skills/rest-line.js';
import { routeOf, stepsOf, lineKey } from '../../../modules/skills/condition-route.js';

/** A context with the queries a line asks, and `ctx.call` that records what it was asked to do. */
function lineCtx(queries = {}) {
    const calls = [];
    const fails = [];
    const ctx = {
        reply: { sid: 'rp_00000001' },
        source: null,
        query: name => {
            if (!Object.hasOwn(queries, name)) throw new Error(`no ${name}`);
            return queries[name];
        },
        call: (name, args) => {
            calls.push({ name, args });
            return { summary: '', narrate: false };
        },
        fail: (code, message) => {
            fails.push(code);
            throw Object.assign(new Error(message), { code });
        },
    };
    return { ctx, calls, fails };
}

const READER = { 'skills.reader': { name: 'Ren' } };
const SAI = { 'npc.identity': { id: 'np_00000001', nativeKey: 'npc_00000001', name: 'Sai' } };

test('a line for "you" or the reader\'s name goes to the reader; a name NPC State knows goes to that person', () => {
    const { ctx } = lineCtx({ ...READER, ...SAI });
    assert.deepEqual(routeOf(ctx, 'You'), { reader: true });
    assert.deepEqual(routeOf(ctx, 'ren'), { reader: true });
    assert.deepEqual(routeOf(ctx, 'Sai'), { reader: false, id: 'np_00000001', key: 'npc_00000001', name: 'Sai' });
});

test('a name nobody has fails NOT_FOUND', () => {
    const { ctx } = lineCtx({ ...READER, 'npc.identity': null });
    assert.throws(() => routeOf(ctx, 'Nobody'), error => error.code === 'NOT_FOUND');
});

test('a hit line goes to skills.hit for the reader, with a key from its reply and the fight it names', () => {
    const { ctx, calls } = lineCtx({ ...READER, ...SAI });
    applyHitLine(ctx, { kind: 'hit', name: 'you', labels: { steps: '2', why: 'a blade', fight: 'the gate' } });
    assert.equal(calls[0].name, 'skills.hit');
    assert.match(calls[0].args.key, /^rp_00000001:[0-9a-f]{16}$/);
    assert.deepEqual([calls[0].args.steps, calls[0].args.fight], [2, 'the gate']);
    applyHitLine(ctx, { kind: 'hit', name: 'Sai', labels: { steps: '1' } });
    assert.equal(calls[1].name, 'people.hit');
    assert.equal(calls[1].args.id, 'npc_00000001');
    // (no fight label: the shield's fight is the reply, so one hit a reply)
    assert.equal(calls[1].args.fight, 'rp_00000001');
});

test('a heal line goes to skills.heal or people.heal; a rest line needs night or short', () => {
    const { ctx, calls, fails } = lineCtx({ ...READER, ...SAI });
    applyHealLine(ctx, { kind: 'heal', name: 'you', labels: { steps: '1' } });
    applyRestLine(ctx, { kind: 'rest', name: 'Sai', labels: { kind: 'short' } });
    assert.deepEqual(calls.map(call => call.name), ['skills.heal', 'people.rest']);
    assert.deepEqual(calls[1].args.kind, 'short');
    assert.throws(() => applyRestLine(ctx, { kind: 'rest', name: 'you', labels: { kind: 'weekend' } }));
    assert.deepEqual(fails, ['INVALID']);
});

test('steps are whole numbers from 1 to 5; the key of a line is stable for the same line', () => {
    const { ctx } = lineCtx({ ...READER });
    assert.equal(stepsOf(ctx, '5'), 5);
    assert.throws(() => stepsOf(ctx, '6'), error => error.code === 'INVALID');
    assert.throws(() => stepsOf(ctx, undefined), error => error.code === 'INVALID');
    const blow = why => lineKey(ctx, { kind: 'hit', labels: { steps: '1', why } }, { reader: true });
    assert.equal(blow('a wolf'), blow('A wolf'));
    assert.notEqual(blow('a wolf'), blow('a spear'));
    assert.notEqual(blow('a wolf'), lineKey(ctx, { kind: 'hit', labels: { steps: '1', why: 'a wolf' } }, { reader: false, key: 'npc_00000001' }));
});
