import test from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom } from '../helpers/dom.js';
import { park } from '../../../ui/kit/park.js';

const names = node => node.childNodes.map(child => child.dataset?.name ?? child.className);

function tree() {
  const doc = installFakeDom();
  const parent = doc.createElement('div');
  for (const name of ['a', 'b', 'c']) {
    const node = doc.createElement('p');
    node.dataset.name = name;
    parent.appendChild(node);
  }
  return { doc, parent, get: name => parent.childNodes.find(node => node.dataset?.name === name) };
}

test('park leaves a hidden marker where a node was and restore puts it back in order', () => {
  const { doc, parent, get } = tree();
  const b = get('b');
  const parked = park([b]);
  assert.deepEqual(names(parent), ['a', 'park-mark', 'c']);
  assert.equal(parent.childNodes[1].hasAttribute('hidden'), true);
  const window = doc.createElement('div');
  window.appendChild(b);
  assert.equal(b.parentNode, window, 'a parked node can be moved on, and keeps its identity');
  parked.restore();
  assert.equal(b.parentNode, parent);
  assert.deepEqual(names(parent), ['a', 'b', 'c']);
  assert.equal(get('b'), b);
});

test('park takes several nodes and restores them in their own places, each one once', () => {
  const { parent, get } = tree();
  const parked = park([get('a'), get('c')]);
  assert.deepEqual(names(parent), ['park-mark', 'b', 'park-mark']);
  parked.restore();
  parked.restore();
  assert.deepEqual(names(parent), ['a', 'b', 'c']);
});

test('park skips a node with no parent and nothing to park gives a restore that does nothing', () => {
  const { doc, parent } = tree();
  const loose = doc.createElement('i');
  const parked = park([loose, null, undefined]);
  assert.deepEqual(names(parent), ['a', 'b', 'c']);
  parked.restore();
  assert.equal(parent.childNodes.length, 3);
  assert.equal(park().restore(), undefined);
});

test('restore after the marker has left the page does not throw', () => {
  const { parent, get } = tree();
  const parked = park([get('b')]);
  parent.childNodes[1].remove();
  assert.doesNotThrow(() => parked.restore());
});
