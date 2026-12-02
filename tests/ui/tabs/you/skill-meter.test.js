import test from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom } from '../../../helpers/ui-fake-dom.js';
import { skillMeter } from '../../../../ui/tabs/you/skill-meter.js';

const skill = { id: 'sk_aaaaaaaa', name: 'Arc Step', rank: 'Adept', word: 'skilled', description: 'a lightning-quick dash', strain: 'straining', pct: 35, label: '35 / 100' };

test('a skill shows its name, rank tag, description with the Strain tag, and 35 / 100', () => {
  installFakeDom();
  const el = skillMeter(skill);
  assert.equal(el.dataset.skill, 'sk_aaaaaaaa');
  assert.equal(el.querySelector('b').textContent, 'Arc Step');
  assert.equal(el.querySelector('.you-rk').textContent, 'Adept');
  assert.equal(el.querySelector('.you-sk-what').textContent.includes('a lightning-quick dash'), true);
  assert.equal(el.querySelector('.you-strain').textContent, ' · straining');
  assert.equal(el.querySelector('.you-sk-num').textContent, '35 / 100');
});

test('the meter is a fill of the practice, read by assistive tech as a percentage', () => {
  installFakeDom();
  const el = skillMeter(skill);
  const meter = el.querySelector('.you-meter');
  assert.equal(meter.getAttribute('aria-valuenow'), '35');
  assert.equal(meter.querySelector('i').style.getPropertyValue('width'), '35%');
});

test('a free skill with no description has no strain tag and no rank tag when unranked', () => {
  installFakeDom();
  const el = skillMeter({ id: 'sk_bbbbbbbb', name: 'Haggling', rank: '', word: '', description: '', strain: null, pct: 100, label: 'Top rank' });
  assert.equal(el.querySelector('.you-rk'), null);
  assert.equal(el.querySelector('.you-strain'), null);
  assert.equal(el.querySelector('.you-meter i').style.getPropertyValue('width'), '100%');
});
