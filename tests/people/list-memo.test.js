// The page's NPC list memo: one list while the token holds, fresh when it changes, never kept for a missing token or an empty list.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createListMemo } from '../../modules/people/adapter/list-memo.js';

test('the same token gives the same list and makes it once', () => {
    const memo = createListMemo();
    let made = 0;
    const make = () => { made += 1; return [{ id: 'a' }]; };
    const first = memo.list('r1|', make);
    assert.equal(memo.list('r1|', make), first);
    assert.equal(made, 1);
});

test('a changed token (a swipe, a rewind, a new reply, who is in the scene) reads fresh', () => {
    const memo = createListMemo();
    let made = 0;
    const make = () => { made += 1; return [{ id: `n${made}` }]; };
    memo.list('r1|Ana', make);
    assert.equal(memo.list('r1|Ana,Bo', make)[0].id, 'n2');
    assert.equal(memo.list('r2|Ana,Bo', make)[0].id, 'n3');
    assert.equal(memo.list('r1|Ana', make)[0].id, 'n4');
});

test('no token, or an empty list, is never kept', () => {
    const memo = createListMemo();
    let made = 0;
    const make = () => { made += 1; return []; };
    memo.list('r1|', make);
    memo.list('r1|', make);
    assert.equal(made, 2);
    const some = () => { made += 1; return [{ id: 'a' }]; };
    memo.list(null, some);
    memo.list(null, some);
    assert.equal(made, 4);
});

test('what is built from a list is made once for that list, and again for another', () => {
    const memo = createListMemo();
    let made = 0;
    const build = list => { made += 1; return { size: list.length }; };
    const one = [{ id: 'a' }];
    assert.equal(memo.per(one, build), memo.per(one, build));
    assert.equal(made, 1);
    assert.equal(memo.per([{ id: 'a' }], build).size, 1);
    assert.equal(made, 2);
    assert.deepEqual(memo.per(null, () => 'none'), 'none');
});
