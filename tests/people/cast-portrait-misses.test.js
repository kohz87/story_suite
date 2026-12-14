// A pack picture that could not be read is tried again after a few minutes, at most three times, and the newest miss names the person for Diagnostics.
import test from 'node:test';
import assert from 'node:assert/strict';
import { MISS_RETRY_MS, createPortraitMisses } from '../../modules/people/runtime/cast-portrait-misses.js';

test('a miss blocks the picture for a few minutes, then lets it be asked again, and stops after three tries', () => {
    let clock = 1_000;
    const misses = createPortraitMisses({ now: () => clock });
    const key = 'chat-a|npc_pim|/user/files/pim.webp';
    assert.equal(misses.blocks(key), false, 'nothing missed yet');
    misses.note(key, { chatKey: 'chat-a', name: 'Pim Ashby', file: 'pim.webp', reason: 'it took over 8 seconds' });
    assert.equal(misses.blocks(key), true, 'just missed');
    clock += MISS_RETRY_MS - 1;
    assert.equal(misses.blocks(key), true, 'still inside the wait');
    clock += 1;
    assert.equal(misses.blocks(key), false, 'asked again after the wait');
    misses.note(key, { chatKey: 'chat-a', name: 'Pim Ashby', file: 'pim.webp', reason: 'the server answered 503' });
    clock += MISS_RETRY_MS;
    misses.note(key, { chatKey: 'chat-a', name: 'Pim Ashby', file: 'pim.webp', reason: 'the server answered 503' });
    clock += MISS_RETRY_MS * 10;
    assert.equal(misses.blocks(key), true, 'three misses: not asked again this session');
    assert.deepEqual(misses.last('chat-a'), { name: 'Pim Ashby', file: 'pim.webp', reason: 'the server answered 503', tries: 3, stopped: true });
    misses.note('chat-a|new:pack:pim|/user/files/pim.webp', { chatKey: 'chat-a', name: 'Pim Ashby', file: 'pim.webp' });
    assert.equal(misses.last('chat-a').stopped, false, 'a miss at the making is never blocked');
    assert.equal(misses.last('chat-b'), null, 'another chat has no miss');
});

test('a picture read after all is forgotten, and a chat change clears everything', () => {
    let clock = 0;
    const misses = createPortraitMisses({ now: () => clock });
    misses.note('a', { chatKey: 'c', name: 'Wren Tallow', file: 'wren.webp', reason: 'it could not be read' });
    misses.given('a');
    assert.equal(misses.blocks('a'), false);
    assert.equal(misses.last('c'), null, 'no Diagnostics line once the picture came');
    misses.note('b', { chatKey: 'c', name: 'Marlow', file: 'marlow.webp' });
    misses.clear();
    assert.equal(misses.blocks('b'), false);
    assert.equal(misses.last('c'), null);
});
