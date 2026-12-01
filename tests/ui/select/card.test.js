import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { selectCard } from '../../../ui/select/card.js';
import { CARD_SHAPE } from '../../../ui/contract/card.js';
import { checkShape } from '../../../ui/contract/shapes.js';
import { ANSWERS } from './recorded.js';

describe('selectCard', () => {
  it('builds a card that matches the contract', () => {
    const card = selectCard(ANSWERS, { persona: 'Astra', portrait: 'astra.webp' });
    assert.deepEqual(checkShape(card, CARD_SHAPE), []);
    assert.equal(card.scene.date, 'Goldwane 13, 611');
    assert.equal(card.scene.time, '9:30 am');
    assert.equal(card.scene.place, 'Bluewatch · Guild Office');
    assert.equal(card.scene.weekday, null);
    assert.equal(card.you.name, 'Astra');
    assert.equal(card.you.portrait, 'astra.webp');
    assert.deepEqual(card.chips.pace, { kmDay: 25, by: 'Burr', slowed: true, why: '1 on foot' });
    assert.equal(card.statuses[0].id, 'encumbered');
  });

  it('has no level, bars or party parts', () => {
    const card = selectCard(ANSWERS, { persona: 'Astra' });
    assert.equal('bars' in card, false);
    assert.equal('exp' in card, false);
    assert.equal('levelText' in card.you, false);
    assert.equal('party' in card.chips, false);
  });

  it('falls back to the scene place and survives an empty answer set', () => {
    const card = selectCard({ 'scene.place': { name: 'Gate', region: 'North' } });
    assert.equal(card.scene.place, 'Gate');
    assert.equal(card.scene.region, 'North');
    const empty = selectCard();
    assert.deepEqual(checkShape(empty, CARD_SHAPE), []);
    assert.equal(empty.scene.time, '');
    assert.equal(empty.you.portrait, null);
  });
});
