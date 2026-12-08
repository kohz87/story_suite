// The Bag text window paints a companion's Inventory header in the companion colour (amber, as their Equipment and the table are), yours violet.
import test from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom } from '../../../helpers/ui-fake-dom.js';
import { paintLine } from '../../../../ui/tabs/bag/bag-text-paint.js';

const rootClass = (raw, people) => paintLine(raw, people)[1].className;

test('a companion\'s Inventory is amber, yours violet; without the people the old colour stays; Place and Assets are teal', () => {
  installFakeDom();
  assert.equal(rootClass('[Inventory > Ys | 30]', ['Ys']), 'bt-rq');
  assert.equal(rootClass('[Inventory > Ys > Brown mare | 120]', ['Ys']), 'bt-rq');
  assert.equal(rootClass('[Inventory > Rav | 40]', ['Ys']), 'bt-rc');
  assert.equal(rootClass('[Inventory > Ys | 30]', []), 'bt-rc');
  assert.equal(rootClass('[Place > Inn > Ys]', ['Ys']), 'bt-rl');
  assert.equal(rootClass('[Assets > Inn]', []), 'bt-rl');
});
