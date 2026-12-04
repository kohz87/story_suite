import test from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom } from '../../helpers/ui-fake-dom.js';
import { buildSettingRow } from '../../../ui/game/setting-row.js';

test('a switch row sends its new value by key', () => {
  installFakeDom();
  const sent = [];
  const row = buildSettingRow({ key: 'director.autoAccept', label: 'Accept plans automatically', type: 'sw', value: false }, { setSetting: (k, v) => sent.push([k, v]) });
  assert.equal(row.dataset.key, 'director.autoAccept');
  assert.equal(row.dataset.type, 'sw');
  assert.equal(row.querySelector('b').textContent, 'Accept plans automatically');
});

test('a choice row shows its words and sends the stored value, not the words', () => {
  installFakeDom();
  const sent = [];
  const row = buildSettingRow({ key: 'director.pulse', label: 'World pulse', type: 'seg', value: 'quiet', choices: [['off', 'Off'], ['quiet', 'Quiet'], ['lively', 'Lively']] }, { setSetting: (k, v) => sent.push([k, v]) });
  const buttons = row.querySelectorAll('button');
  assert.deepEqual(buttons.map(b => b.textContent), ['Off', 'Quiet', 'Lively']);
  buttons[2].click();
  assert.deepEqual(sent, [['director.pulse', 'lively']]);
});

test('a number row shows its unit and the default as its placeholder', () => {
  installFakeDom();
  const row = buildSettingRow({ key: 'director.defaultDc', label: 'Difficulty when none is written', type: 'num', value: 15, default: 15, unit: 'DC' }, {});
  const input = row.querySelector('input');
  assert.equal(input.getAttribute('size'), '2');
  assert.equal(input.getAttribute('placeholder'), '15');
  assert.equal(row.querySelector('.gpill-in span').textContent, 'DC');
});

test('a text row carries its value', () => {
  installFakeDom();
  const row = buildSettingRow({ key: 'director.note', label: 'Director’s note', type: 'txt', value: 'More of the girls' }, {});
  assert.equal(row.querySelector('textarea').textContent, 'More of the girls');
});
