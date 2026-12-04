// The guard mark names its owners by id only: built-in modules carry the suite version, so two builds with different
// suite versions give the same mark, and a checkpoint written under one is trusted by the other (no replay from the start).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createGuards } from '../../core/commands/guards.js';
import { guarded, harness } from './helpers/guarded.js';

const SMALL = { checkpointEvery: 3, checkpointBytes: 1 << 30 };
const clone = value => JSON.parse(JSON.stringify(value));
const questId = n => `th_${n.toString(36).padStart(8, '0')}`;
const markOf = modules => createGuards({ registry: { modules: () => modules, held: () => false }, findQuery: () => null }).guardMark();
const build = version => ({ ...guarded(), version });

test('two builds with different suite versions give the same mark', () => {
    const one = markOf([build('0.1.8')]);
    assert.equal(one, 'zz-guarded');
    assert.equal(markOf([build('0.2.0')]), one);
    assert.notEqual(markOf([]), one, 'a different owner set still moves it');
});

test('a checkpoint written under one suite version is trusted by the next: its covered blocks are not asked again', () => {
    const asked = [];
    const h = harness([build('0.1.8')], SMALL);
    for (let n = 1; n <= 9; n++) {
        h.send(`u${n}`, `r${n}`);
        assert.equal(h.command('gt.quick', { id: questId(n) }).ok, true);
    }
    const checkpoint = h.chat.findLast(message => message.extra?.storySuite?.checkpoint && message.extra.storySuite.covers).extra.storySuite;
    assert.equal(checkpoint.guardEnv, 'zz-guarded');
    const next = harness([{ ...guarded({ asked }), version: '0.2.0' }], SMALL);
    next.chat.splice(0, next.chat.length, ...clone(h.chat));
    next.store.rebuild();
    assert.equal(next.gt().coin, 9);
    assert.ok(asked.length < 9, `only the blocks after the newest checkpoint are asked (${asked.length})`);
    assert.deepEqual(next.problems(), []);
});
