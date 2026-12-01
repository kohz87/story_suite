import test from 'node:test';
import assert from 'node:assert/strict';
import { skillMeters } from '../../../ui/select/you-skills.js';

const row = (over = {}) => ({ id: 'sk_aaaaaaaa', name: 'Archery', description: 'bow and sling', cost: 'free', rank: 3, rankName: 'Expert', rankWord: 'expert', progress: 62, next: 100, label: '62 / 100', ...over });

test('a skill is a meter toward its next rank, with its rank, description and label', () => {
  const [meter] = skillMeters([row()]);
  assert.deepEqual(meter, { id: 'sk_aaaaaaaa', name: 'Archery', rank: 'Expert', word: 'expert', description: 'bow and sling', cost: 'free', strain: null, progress: 62, pct: 62, label: '62 / 100' });
});

test('the Strain cost is the tag; free has none', () => {
  const [straining, very] = skillMeters([row({ cost: 'straining' }), row({ id: 'sk_bbbbbbbb', cost: 'very straining' })]);
  assert.equal(straining.strain, 'straining');
  assert.equal(very.strain, 'very straining');
});

test('Legend has no next rank: the meter is full and says so', () => {
  const [top] = skillMeters([row({ rankName: 'Legend', progress: 0, next: 100 })]);
  assert.equal(top.pct, 100);
  assert.equal(top.label, 'Top rank');
});

test('practice is clamped to the rank, and the order learned is kept', () => {
  const out = skillMeters([row({ id: 'sk_1aaaaaaa', progress: 150 }), row({ id: 'sk_2aaaaaaa', name: 'Swimming', progress: -4 })]);
  assert.deepEqual(out.map(m => [m.name, m.pct, m.label]), [['Archery', 100, '100 / 100'], ['Swimming', 0, '0 / 100']]);
});

test('rows without an id or a name, and a non-list, give nothing', () => {
  assert.deepEqual(skillMeters([{ name: 'Nameless' }, null, row({ id: 7 })]), []);
  assert.deepEqual(skillMeters(null), []);
});
