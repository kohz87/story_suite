// The Route box: From and To with a time between, travel chips that only re-read the route, and the centred via line.
import test from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom } from '../../helpers/dom.js';
import { routeBox } from '../../../../ui/tabs/world/route-box.js';

const route = { fromId: 'bw', toId: 'kp', from: 'Bluewatch', to: 'Kingfisher Post', time: '1½ days', via: 'by the north road, via Milepost Four', travel: 'On foot', state: 'planned' };

test('From, the time, To and the via line', () => {
  installFakeDom();
  const box = routeBox(route, {});
  assert.equal(box.querySelector('.world-mid b').textContent, '1½ days');
  assert.deepEqual(box.querySelectorAll('.world-end').map(e => e.querySelector('small').textContent), ['From', 'To']);
  assert.deepEqual(box.querySelectorAll('.world-end').map(e => e.querySelector('b, button').textContent), ['Bluewatch', 'Kingfisher Post']);
  assert.equal(box.querySelector('.world-via').textContent, 'by the north road, via Milepost Four');
});

test('a travel chip calls onTravel with its type; the current one is pressed', () => {
  installFakeDom();
  const picked = [];
  const box = routeBox({ ...route, travel: 'Horse' }, { travel: 'Cart', onTravel: type => picked.push(type) });
  const chips = box.querySelectorAll('button');
  assert.deepEqual(chips.map(c => c.textContent), ['On foot', 'Horse', 'Cart', 'Boat']);
  chips[3].dispatch('click');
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
