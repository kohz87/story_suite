// The page's NPC list memo: kept only while a read scope is open, dropped when the outermost scope ends, never an empty list.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createListMemo } from '../../modules/people/adapter/list-memo.js';

test('inside a scope one list answers every read and is made once', () => {
    const memo = createListMemo();
    let made = 0;
    const make = () => { made += 1; return [{ id: 'a' }]; };
    memo.scope(() => {
        const first = memo.list(make);
        assert.equal(memo.list(make), first);
        assert.equal(made, 1);
    });
});

test('outside a scope nothing is kept: a reply that changes the people in place reads what it changed', () => {
    const memo = createListMemo();
    let made = 0;
    const make = () => { made += 1; return [{ id: `n${made}` }]; };
    assert.equal(memo.list(make)[0].id, 'n1');
    assert.equal(memo.list(make)[0].id, 'n2');
});

test('the scope drops the list when the outermost one ends; a nested one keeps it', () => {
    const memo = createListMemo();
    let made = 0;
    const make = () => { made += 1; return [{ id: `n${made}` }]; };
    memo.scope(() => {
        memo.list(make);
        memo.scope(() => memo.list(make));
        assert.equal(memo.list(make)[0].id, 'n1', 'the inner scope ending keeps it');
    });
    memo.scope(() => assert.equal(memo.list(make)[0].id, 'n2', 'a new scope reads fresh'));
});

test('an empty list is never kept, and a throwing read still closes the scope', () => {
    const memo = createListMemo();
    let made = 0;
    memo.scope(() => { memo.list(() => { made += 1; return []; }); memo.list(() => { made += 1; return []; }); });
    assert.equal(made, 2);
    assert.throws(() => memo.scope(() => { throw new Error('boom'); }), /boom/);
    assert.equal(memo.list(() => { made += 1; return [{ id: 'x' }]; })[0].id, 'x');
    assert.equal(memo.list(() => { made += 1; return [{ id: 'y' }]; })[0].id, 'y', 'depth is back to zero: nothing kept');
});

test('what is built from a list is made once for that list inside a scope, and always outside one', () => {
    const memo = createListMemo();
    let made = 0;
    const build = list => { made += 1; return { size: list.length }; };
    const one = [{ id: 'a' }];
    memo.scope(() => {
        assert.equal(memo.per(one, build), memo.per(one, build));
        assert.equal(made, 1);
        assert.equal(memo.per([{ id: 'a' }], build).size, 1);
        assert.equal(made, 2);
    });
    memo.per(one, build);
    memo.per(one, build);
    assert.equal(made, 4);
    assert.equal(memo.per(null, () => 'none'), 'none');
});
