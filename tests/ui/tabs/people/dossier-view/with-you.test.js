import test from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom } from '../../../../helpers/ui-fake-dom.js';
import { lastChange, stagePill, withYouSection } from '../../../../../ui/tabs/people/dossier-view/with-you.js';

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

test('the stage pill shows the stage word with its place on the ladder, the next step as its tooltip', () => {
  installFakeDom();
  assert.equal(stagePill(null), null);
  assert.equal(stagePill({ now: 'Bonded', at: 3, of: 5 }).textContent, 'Bonded 3/5');
  const pill = stagePill({ now: 'Bonded', next: 'Sworn', needs: 'Trust 90' });
  assert.equal(pill.textContent, 'Bonded');
  assert.equal(pill.getAttribute('title'), 'Next: Sworn (needs Trust 90)');
});

test('Between you carries the sentence, the last counted reason and the stage', () => {
  installFakeDom();
  const sec = withYouSection({ meters: {}, toward: 'Trusting, fond', stage: { now: 'Bonded', at: 3, of: 5 },
    changes: [{ meter: 'trust', delta: 1, why: 'held one', heldBack: true }, { meter: 'trust', delta: 2, why: 'you let them take the test', heldBack: false }] });
  assert.equal(sec.querySelector('.dbtw .dfmt').textContent, 'Trusting, fond. Last: you let them take the test. Bonded 3/5', 'the stage pill follows the sentence in its paragraph');
  assert.match(sec.querySelector('.dbtw').textContent, /Bonded 3\/5$/);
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

test('the four built-in meters share one track with zero in the middle, so the dots stand in the order of their numbers', () => {
  installFakeDom();
  const sec = withYouSection({ meters: { trust: -80, affection: 0, desire: 82, tension: -4 }, changes: [] });
  const keys = ['trust', 'affection', 'desire', 'tension'];
  const style = (key, tag, prop) => sec.querySelector(`[data-meter="${key}"] ${tag}`).style.getPropertyValue(prop);
  assert.deepEqual(keys.map(key => style(key, 'u', 'left')), ['10%', '50%', '91%', '48%']);
  assert.deepEqual(keys.map(key => [style(key, 's', 'left'), style(key, 's', 'width')]), [['10%', '40%'], ['50%', '0%'], ['50%', '41%'], ['48%', '2%']]);
});

test('a tile adds the part of a point gathered so far to its value, below 0 too', async () => {
  installFakeDom();
  const shown = d => withYouSection({ changes: [], ...d }).querySelector('.dmt b').textContent;
  assert.equal(shown({ meters: { trust: 36 }, meterParts: { trust: 0.75 } }), '36.75');
  assert.equal(shown({ meters: { trust: -36 }, meterParts: { trust: -0.2 } }), '-36.2');
  assert.equal(shown({ meters: { trust: 36 } }), '36');
  const { selectDossier } = await import('../../../../../ui/select/dossier.js');
  const dossier = { id: 'npc_a', name: 'A', relationship: { trust: 36 } };
  assert.deepEqual(selectDossier({ dossier, meters: { progress: { trust: 0.75 } } }).meterParts, { trust: 0.75 });
  assert.equal(Object.hasOwn(selectDossier({ dossier, meters: {} }), 'meterParts'), false);
});
