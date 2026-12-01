// The Here carousel: one dot per card, arrows step a page, jumpTo finds a person by id and reports whether it did.
import test from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom } from '../../helpers/dom.js';
import { h } from '../../../../ui/kit/dom.js';
import { carousel } from '../../../../ui/tabs/here/here-carousel.js';

const cards = () => ['a', 'b', 'c'].map(id => h('div', { dataset: { personId: id } }, id));

test('one dot per card and the first dot is on', () => {
  installFakeDom();
  const car = carousel(cards());
  assert.equal(car.el.dataset.count, '3');
  assert.equal(car.el.querySelectorAll('.here-dots span').length, 3);
  assert.equal(car.el.querySelectorAll('.here-dots span.on').length, 1);
});

test('arrows step within the track and stop at the ends', () => {
  installFakeDom();
  const car = carousel(cards());
  assert.equal(car.step(1), 1);
  assert.equal(car.step(1), 2);
  assert.equal(car.step(1), 2);
  assert.equal(car.step(-5), 0);
});

test('jumpTo finds the card by person id; an unknown id is false', () => {
  installFakeDom();
  const car = carousel(cards());
  assert.equal(car.jumpTo('c'), true);
  assert.equal(car.jumpTo('zz'), false);
});
