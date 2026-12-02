// skillShape (modules/checks/skill-standing.js): a fresh play follows the Skills switch; a Re-read keeps the shape its first play recorded.
import test from 'node:test';
import assert from 'node:assert/strict';
import { skillShape } from '../../../modules/checks/skill-standing.js';

const ctxWith = ({ on, receipts = null }) => ({ feature: name => (name === 'skills.enabled' ? on : false), standingReceipts: receipts });
const receipt = (request, skill) => ({ id: 'rc1', data: { v2: { key: 'check:ck_aaaaaaaa', result: { request, skill } } } });

test('a fresh play follows the switch', () => {
    assert.deepEqual(skillShape(ctxWith({ on: true }), 'r1'), { enabled: true, refuse: false });
    assert.deepEqual(skillShape(ctxWith({ on: false }), 'r1'), { enabled: false, refuse: false });
});

test('a Re-read with a skill part recorded keeps it: with Skills off it refuses (the bus runs it again with features on), with Skills on it keeps it', () => {
    assert.deepEqual(skillShape(ctxWith({ on: false, receipts: [receipt('r1', true)] }), 'r1', 'rc1'), { enabled: true, refuse: true });
    assert.deepEqual(skillShape(ctxWith({ on: true, receipts: [receipt('r1', true)] }), 'r1', 'rc1'), { enabled: true, refuse: false });
});

test('a Re-read whose first play had no skill part adds none, whatever the switch says', () => {
    assert.deepEqual(skillShape(ctxWith({ on: true, receipts: [receipt('r1', false)] }), 'r1', 'rc1'), { enabled: false, refuse: false });
    assert.deepEqual(skillShape(ctxWith({ on: false, receipts: [receipt('r1', false)] }), 'r1', 'rc1'), { enabled: false, refuse: false });
});

test('a Re-read with no receipt for this request uses the switch; other checks’ receipts are not matched', () => {
    assert.deepEqual(skillShape(ctxWith({ on: true, receipts: [receipt('other', false)] }), 'r1', 'rc1'), { enabled: true, refuse: false });
    assert.deepEqual(skillShape(ctxWith({ on: false, receipts: [] }), 'r1', 'rc1'), { enabled: false, refuse: false });
});

test('a Re-read of a line with no kept receipt (an edited line) is a fresh play', () => {
    assert.deepEqual(skillShape(ctxWith({ on: false, receipts: [receipt('r1', true)] }), 'r1'), { enabled: false, refuse: false });
    assert.deepEqual(skillShape(ctxWith({ on: true, receipts: [receipt('r1', false)] }), 'r1', 'other'), { enabled: true, refuse: false });
});
