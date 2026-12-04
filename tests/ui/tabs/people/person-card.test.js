import test from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom } from '../../../helpers/ui-fake-dom.js';
import { initialOf, portraitDisc } from '../../../../ui/tabs/people/person-card.js';

test('initialOf drops titles; portraitDisc uses safe URLs only and falls back to the initial', () => {
  installFakeDom();
  assert.equal(initialOf({ name: 'Sister Temiwa' }), 'T');
  assert.equal(initialOf({ name: 'Old Marro' }), 'M');
  assert.equal(initialOf({}), '?');
  const safe = portraitDisc({ name: 'A', portrait: 'img/a.webp' });
  assert.match(safe.style.getPropertyValue('background-image'), /url\("img\/a\.webp"\)/);
  assert.equal(safe.textContent, '');
  const bad = portraitDisc({ name: 'Bea', portrait: 'x") ;evil(' });
  assert.equal(bad.style.getPropertyValue('background-image'), '');
  assert.equal(bad.textContent, 'B');
  const word = portraitDisc({ name: 'Cy', portrait: 'cy' });
  assert.equal(word.textContent, 'C');
  assert.equal(word.dataset.portrait, 'cy');
});
