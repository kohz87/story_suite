import test from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom } from '../helpers/dom.js';
import { editField, editInput, editSelect, editArea } from '../../../ui/kit/edit-field.js';

test('editField wraps a caption, its control and a hint in one label', () => {
  installFakeDom();
  const control = editInput({ value: 'Archery' });
  const field = editField('Name', control, { hint: 'Shown on the You tab' });
  assert.equal(field.tagName, 'LABEL');
  assert.equal(field.className, 'ew-field');
  assert.equal(field.querySelector('.ew-label').textContent, 'Name');
  assert.equal(field.querySelector('input'), control);
  assert.equal(field.querySelector('.ew-hint').textContent, 'Shown on the You tab');
});

test('editField with no hint has no hint line', () => {
  installFakeDom();
  const field = editField('Rank', editInput({ type: 'number', value: 3 }));
  assert.equal(field.querySelector('.ew-hint'), null);
  assert.equal(field.querySelector('input').value, '3');
});

test('editInput takes its type, bounds and placeholder, and calls onInput with the text', () => {
  installFakeDom();
  const seen = [];
  const input = editInput({ type: 'number', value: 62, min: 0, max: 100, step: 1, placeholder: 'Practice', onInput: value => seen.push(value) });
  assert.equal(input.className, 'ew-input');
  assert.equal(input.getAttribute('type'), 'number');
  assert.equal(input.getAttribute('min'), '0');
  assert.equal(input.getAttribute('max'), '100');
  assert.equal(input.getAttribute('placeholder'), 'Practice');
  assert.equal(input.getAttribute('autocomplete'), 'off');
  input.value = '70';
  input.dispatch('input');
  assert.deepEqual(seen, ['70']);
});

test('editInput with no value is empty, and disabled is set only when asked', () => {
  installFakeDom();
  const plain = editInput();
  assert.equal(plain.value, '');
  assert.equal(plain.getAttribute('disabled'), null);
  assert.notEqual(editInput({ disabled: true }).getAttribute('disabled'), null);
});

test('editSelect lists [value, label] pairs or plain strings, selects the given value, and calls onChange', () => {
  installFakeDom();
  const seen = [];
  const select = editSelect({ value: 'goods', options: [['supplies', 'Supplies'], 'goods'], onChange: value => seen.push(value) });
  assert.equal(select.className, 'ew-input ew-select');
  const options = select.querySelectorAll('option');
  assert.deepEqual(options.map(option => option.textContent), ['Supplies', 'goods']);
  assert.equal(options[1].getAttribute('selected') !== null, true);
  assert.equal(options[0].getAttribute('selected'), null);
  select.value = 'supplies';
  select.dispatch('change');
  assert.deepEqual(seen, ['supplies']);
});

test('editArea is a textarea of three rows by default, holds its text and calls onInput', () => {
  installFakeDom();
  const seen = [];
  const area = editArea({ value: 'Quiet, careful.', onInput: value => seen.push(value) });
  assert.equal(area.tagName, 'TEXTAREA');
  assert.equal(area.className, 'ew-input ew-area');
  assert.equal(area.getAttribute('rows'), '3');
  assert.equal(area.value, 'Quiet, careful.');
  area.value = 'Quiet.';
  area.dispatch('input');
  assert.deepEqual(seen, ['Quiet.']);
  assert.equal(editArea({ rows: 6 }).getAttribute('rows'), '6');
});
