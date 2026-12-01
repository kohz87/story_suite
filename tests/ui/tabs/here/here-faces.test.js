// The face strip on a reply card: each face picks its person, and the tap does not reach the card around it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom } from '../../helpers/dom.js';
import { faceStrip } from '../../../../ui/tabs/here/here-faces.js';

test('each face shows the person and a tap picks that id without reaching the card', () => {
  installFakeDom();
  const picked = [];
  let bubbled = false;
  const strip = faceStrip([{ personId: 'sai', name: 'Sai' }, { personId: 'ys', name: 'Ys' }], id => picked.push(id));
  strip.addEventListener('click', () => { bubbled = true; });
  const faces = strip.querySelectorAll('.here-face');
  assert.deepEqual(faces.map(f => f.getAttribute('aria-label')), ['Sai', 'Ys']);
  faces[1].dispatch('click');
  assert.deepEqual(picked, ['ys']);
  assert.equal(bubbled, false);
});

test('no people gives an empty strip', () => {
  installFakeDom();
  assert.equal(faceStrip([]).querySelectorAll('.here-face').length, 0);
});
