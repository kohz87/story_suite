import test from 'node:test';
import assert from 'node:assert/strict';
import { memoryValues } from '../../../ui/select/dossier-values.js';

test('a memory takes the counted changes written at its reply as its value', () => {
  const past = [{ date: '1 Oct 611', reply: 66, text: 'Put the ash stick in the mud' }, { date: '3 Jun 611', reply: 41, text: 'Grew past your shoulder' }];
  const changes = [
    { reply: 66, meter: 'trust', delta: 2, heldBack: false },
    { reply: 66, meter: 'affection', delta: 1, heldBack: false },
    { reply: 66, meter: 'desire', delta: 3, heldBack: true },
    { reply: 41, meter: 'tension', delta: 0, heldBack: false },
  ];
  const [first, second] = memoryValues(past, changes);
  assert.equal(first.value, 'Trust +2 · Affection +1');
  assert.equal(first.text, 'Put the ash stick in the mud');
  assert.equal(second.value, undefined);
});

test('a memory with no reply, or a negative change, is returned as it came or signed', () => {
  const out = memoryValues([{ date: '', text: 'Met at the ford' }, { date: 'x', reply: 5, text: 'Argued' }], [{ reply: 5, meter: 'trust', delta: -1 }]);
  assert.equal(out[0].value, undefined);
  assert.equal(out[1].value, 'Trust -1');
});

test('an empty or missing list is an empty list, and the input is not changed', () => {
  assert.deepEqual(memoryValues(undefined, undefined), []);
  const past = [{ reply: 1, text: 'a' }];
  memoryValues(past, [{ reply: 1, meter: 'trust', delta: 1 }]);
  assert.equal(past[0].value, undefined);
});
