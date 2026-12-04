import test from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom } from '../../../../helpers/ui-fake-dom.js';
import { CLAMP_CHARS, setOpen, textBlock } from '../../../../../ui/tabs/people/dossier-view/box-clamp.js';

test('a short text shows in full, with no more button', () => {
  installFakeDom();
  const node = textBlock('quick and teasing');
  assert.equal(node.className, 'dfmt');
  assert.equal(node.textContent, 'quick and teasing');
  assert.equal(node.querySelector('.dmore'), null);
});

test('a text at the limit is still shown in full', () => {
  installFakeDom();
  const node = textBlock('x'.repeat(CLAMP_CHARS));
  assert.equal(node.querySelector('.dmore'), null);
});

test('a long text is clamped, and "more" opens it in place and "less" closes it', () => {
  installFakeDom();
  const long = 'word '.repeat(CLAMP_CHARS / 5 + 10);
  const wrap = textBlock(long);
  const clamped = wrap.querySelector('.clamped');
  const button = wrap.querySelector('.dmore');
  assert.equal(clamped.textContent, long.trim());
  assert.equal(button.textContent, 'more');
  assert.equal(button.getAttribute('aria-expanded'), 'false');
  assert.equal(wrap.classList.contains('open'), false);

  button.click();
  assert.equal(wrap.classList.contains('open'), true);
  assert.equal(button.textContent, 'less');
  assert.equal(button.getAttribute('aria-expanded'), 'true');
  assert.equal(wrap.querySelector('.clamped').textContent, long.trim(), 'the whole text is still in the box');

  button.click();
  assert.equal(wrap.classList.contains('open'), false);
  assert.equal(button.textContent, 'more');
});

test('a list is joined with semicolons, and a long list is clamped too', () => {
  installFakeDom();
  const list = textBlock(['one', 'two']);
  assert.equal(list.querySelectorAll('li').length, 2);
  assert.equal(textBlock(null).textContent, '');
  const wrap = textBlock(Array.from({ length: 30 }, (_, i) => `item ${i}`));
  assert.ok(wrap.querySelector('.clamped'));
});

test('setOpen opens and closes a wrapper without a click', () => {
  installFakeDom();
  const wrap = textBlock('word '.repeat(60));
  setOpen(wrap, true);
  assert.equal(wrap.classList.contains('open'), true);
  assert.equal(wrap.querySelector('.dmore').textContent, 'less');
  setOpen(wrap, false);
  assert.equal(wrap.querySelector('.dmore').textContent, 'more');
});
