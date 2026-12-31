// core/turn/after-reply-runs.js: other work waits for the Assist and tracking calls of its own reply, and only for those.
import test from 'node:test';
import assert from 'node:assert/strict';
import { afterReplyDone, noteAfterReply } from '../../core/turn/after-reply-runs.js';

const later = ms => new Promise(resolve => { setTimeout(resolve, ms); });

test('the wait ends with the reply\'s own runs, also when one fails; another reply\'s runs are not waited for', async () => {
    let done = false;
    noteAfterReply(7, later(60).then(() => { done = true; }));
    await afterReplyDone(7);
    assert.equal(done, true);
    noteAfterReply(8, Promise.reject(new Error('down')));
    await afterReplyDone(8);
    noteAfterReply(9, new Promise(() => {}));
    await afterReplyDone(10);
});

test('expected runs that have not begun are given a short while; runs that never end are left after the limit', async () => {
    let done = false;
    setTimeout(() => noteAfterReply(20, later(50).then(() => { done = true; })), 120);
    await afterReplyDone(20, { expected: true });
    assert.equal(done, true);
    const asked = Date.now();
    await afterReplyDone(21, { expected: true, graceMs: 150 });
    assert.ok(Date.now() - asked < 1500);
    noteAfterReply(22, new Promise(() => {}));
    await afterReplyDone(22, { maxMs: 40 });
});
