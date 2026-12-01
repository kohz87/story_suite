import test from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom } from '../../../../helpers/ui-fake-dom.js';
import { lastChange, stageLine, withYouSection } from '../../../../../ui/tabs/people/dossier-view/with-you.js';

test('the last change to a meter skips a held-back move and a zero', () => {
  const changes = [
    { meter: 'trust', delta: 1, heldBack: true },
    { meter: 'trust', delta: 0, heldBack: false },
    { meter: 'trust', delta: 2, heldBack: false, reply: 66 },
    { meter: 'affection', delta: -1, heldBack: false },
  ];
  assert.equal(lastChange(changes, 'trust'), 2);
  assert.equal(lastChange(changes, 'desire'), null);
});

test('the stage line shows the stage word and the next step', () => {
  installFakeDom();
  assert.equal(stageLine(null), null);
  assert.equal(stageLine({ now: 'Bonded', next: 'Sworn' }).textContent, 'Bonded · next Sworn');
  assert.equal(stageLine({ now: 'Bonded' }).textContent, 'Bonded');
});

test('the section has a tile per meter with its last change, the Between you sentence and the stage', () => {
  installFakeDom();
  const sec = withYouSection({
    meters: { trust: 82, affection: 74, desire: 20, tension: 12 }, changes: [{ meter: 'trust', delta: 2 }], toward: 'Trusting, fond.',
    stage: { now: 'Bonded' }, extraMeters: [{ key: 'awe', label: 'Awe', value: 2, min: 0, max: 4 }],
  }, { youName: 'you' });
  assert.equal(sec.dataset.section, 'with');
  assert.match(sec.textContent, /With you/);
  assert.match(sec.textContent, /Trust/);
  assert.match(sec.textContent, /82/);
  assert.match(sec.textContent, /\+2/);
  assert.match(sec.textContent, /Tension/);
  assert.match(sec.textContent, /Between you/);
  assert.match(sec.textContent, /Trusting, fond\./);
  assert.match(sec.textContent, /Bonded/);
  assert.match(sec.textContent, /Awe/);
  assert.ok(sec.querySelector('[data-meter="trust"] u'));
});

test('a dossier with no meters, extras or stage gets no section', () => {
  installFakeDom();
  assert.equal(withYouSection({ toward: 'x' }), null);
});
