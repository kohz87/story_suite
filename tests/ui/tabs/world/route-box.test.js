// The Route box: From and To with a time between, travel chips that only re-read the route, and the centred via line.
import test from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom } from '../../helpers/dom.js';
import { routeBox } from '../../../../ui/tabs/world/route-box.js';

const route = {
  fromId: 'bw', toId: 'kp', from: 'Bluewatch', to: 'Kingfisher Post',
  modes: { 'On foot': { time: '1½ days', via: 'by north road, via Milepost Four' }, Horse: { time: '1 day', via: 'by north road' }, Cart: { time: '2 days', via: '' }, Boat: { time: 'no water route', via: '' } },
};

test('From, the time, To and the via line, on foot at first', () => {
  installFakeDom();
  const box = routeBox(route, {});
  assert.equal(box.querySelector('.world-mid b').textContent, '1½ days');
  assert.deepEqual(box.querySelectorAll('.world-end').map(e => e.querySelector('small').textContent), ['From', 'To']);
  assert.deepEqual(box.querySelectorAll('.world-end').map(e => e.querySelector('b').textContent), ['Bluewatch', 'Kingfisher Post']);
  assert.equal(box.querySelector('.world-via').textContent, 'by north road, via Milepost Four');
});

test('a travel chip shows that type\'s answer and calls onTravel with it; the one chosen before is pressed', () => {
  installFakeDom();
  const picked = [];
  const box = routeBox(route, { travel: 'Horse', onTravel: type => picked.push(type) });
  assert.equal(box.querySelector('.world-mid b').textContent, '1 day');
  const chips = box.querySelectorAll('.world-travel button');
  assert.deepEqual(chips.map(c => c.textContent), ['On foot', 'Horse', 'Cart', 'Boat']);
  assert.equal(chips[1].getAttribute('aria-pressed'), 'true');
  chips[3].dispatch('click');
  assert.equal(box.querySelector('.world-mid b').textContent, 'no water route');
  assert.deepEqual(picked, ['Boat']);
});

test('place names open their sheet when given onOpenPlace; no route gives nothing', () => {
  installFakeDom();
  const opened = [];
  const box = routeBox(route, { onOpenPlace: id => opened.push(id) });
  box.querySelector('[data-place="kp"]').dispatch('click');
  assert.deepEqual(opened, ['kp']);
  assert.equal(routeBox(null, {}), null);
});
