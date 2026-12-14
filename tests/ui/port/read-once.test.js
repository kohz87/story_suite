// One view read asks each question once, and the next read (a new reply, another chat, a changed setting) asks again.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readOnce } from '../../../ui/port/read-once.js';
import { createSbPort } from '../../../ui/port/sb-port.js';

test('the same question with the same arguments is asked once; other arguments are another question', () => {
  const asked = [];
  const read = readOnce((name, args) => { asked.push([name, args]); return name === 'none' ? null : { n: asked.length }; });
  assert.equal(read('a', {}), read('a', {}));
  assert.equal(read('none'), null);
  assert.equal(read('none'), null);
  read('a', { id: 1 });
  read('a');
  assert.deepEqual(asked, [['a', {}], ['none', undefined], ['a', { id: 1 }], ['a', undefined]]);
});

test('nothing is kept between two view reads: a new reply, another chat and a changed setting are seen', () => {
  let story = 'first reply';
  let asked = 0;
  const port = createSbPort({ sdk: { query: () => { asked += 1; return { story }; } }, selectors: { card: read => [read('x', {}).story, read('x', {}).story] } });
  assert.deepEqual(port.view('card'), ['first reply', 'first reply']);
  assert.equal(asked, 1);
  for (const now of ['second reply', 'another chat', 'a changed setting']) {
    story = now;
    assert.deepEqual(port.view('card'), [now, now]);
  }
  assert.equal(asked, 4);
});
