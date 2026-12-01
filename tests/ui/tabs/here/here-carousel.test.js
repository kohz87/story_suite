// The Here carousel: pages from the slot pitch and the end of the scroll, arrows step a page, jumpTo finds a person by id and reports whether it did.
import test from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom } from '../../helpers/dom.js';
import { h } from '../../../../ui/kit/dom.js';
import { carousel } from '../../../../ui/tabs/here/here-carousel.js';

const cards = () => ['a', 'b', 'c'].map(id => h('div', { dataset: { personId: id } }, id));

// A laid-out track: `slot` px cards 10 px apart in a `width` px track, as the browser would measure it.
function laidOut(count, slot, width) {
  const car = carousel(Array.from({ length: count }, (_, i) => h('div', { dataset: { personId: `p${i}` } }, `p${i}`)));
  const track = car.el.querySelector('.here-track');
  track.children.forEach((child, i) => { child.offsetLeft = i * (slot + 10); child.offsetWidth = slot; });
  Object.assign(track, { clientWidth: width, scrollWidth: count * (slot + 10) - 10, scrollLeft: 0 });
  track.scrollTo = ({ left }) => { track.scrollLeft = left; };
  const scrollTo = left => { track.scrollLeft = left; track.dispatch('scroll'); };
  const lit = () => car.el.querySelectorAll('.here-dots span').findIndex(dot => dot.classList.contains('on'));
  return { car, track, scrollTo, lit };
}

test('the lit dot follows the slot pitch, gap included', () => {
  installFakeDom();
  const { car, scrollTo, lit } = laidOut(12, 146, 366);
  for (const [at, dot] of [[938, 6], [1251, 8], [1408, 9]]) {
    scrollTo(at);
    assert.equal(lit(), dot, `scrolled to ${at}`);
  }
  assert.equal(car.el.dataset.paged, 'true');
});

test('there is one dot per page: the last is the end of the scroll, and a jump past it lands there', () => {
  installFakeDom();
  const { car, track, scrollTo, lit } = laidOut(4, 146, 364);
  scrollTo(0);
  assert.equal(car.el.querySelectorAll('.here-dots span').length, 3, 'four cards, two and a half showing: three pages');
  assert.equal(car.jumpTo('p3'), true);
  assert.equal(track.scrollLeft, 250);
  assert.equal(lit(), 2);
});

test('when every card fits there is one page, and the dots and arrows are marked away', () => {
  installFakeDom();
  const { car, scrollTo } = laidOut(4, 280, 1150);
  scrollTo(0);
  assert.equal(car.el.dataset.paged, 'false');
  assert.equal(car.step(1), 0);
});

test('before the track is laid out there is one dot per card and the first is on', () => {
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
