// The prompt-block registry: a block is checked when registered, ids are unique, and a module's blocks can be replaced as a set.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createBlockRegistry } from '../../../core/prompt-blocks/registry.js';
import { fillTokens, tokenNames } from '../../../core/prompt-blocks/fill.js';

const wording = (id, module = 'alpha', text = 'Default text.') => ({ id, module, title: `Title ${id}`, kind: 'wording', text });

test('a registered block is kept with its module, title, kind and default, in registration order', () => {
  const registry = createBlockRegistry();
  registry.register(wording('alpha.one'));
  registry.register({ id: 'beta.fixed', module: 'beta', title: 'Shape', kind: 'format', text: '+ npc Name' });
  assert.deepEqual(registry.list().map(block => block.id), ['alpha.one', 'beta.fixed']);
  assert.equal(registry.get('beta.fixed').kind, 'format');
  assert.equal(registry.get('missing'), null);
  assert.deepEqual(registry.modules(), ['alpha', 'beta']);
});

test('a bad block is refused with the reason: id, module, title, kind and default text are all checked', () => {
  const registry = createBlockRegistry();
  assert.throws(() => registry.register({ ...wording('Bad Id') }), /dotted lowercase slug/);
  assert.throws(() => registry.register({ ...wording('ok.id'), module: '' }), /module is required/);
  assert.throws(() => registry.register({ ...wording('ok.id'), title: '  ' }), /title is required/);
  assert.throws(() => registry.register({ ...wording('ok.id'), kind: 'note' }), /kind must be one of wording, format/);
  assert.throws(() => registry.register({ ...wording('ok.id'), text: 12 }), /default text must be a string/);
  assert.throws(() => registry.register(null), /not an object/);
  assert.equal(registry.list().length, 0);
});

test('an id is registered once: a second registration throws and leaves the first', () => {
  const registry = createBlockRegistry();
  registry.register(wording('alpha.one', 'alpha', 'first'));
  assert.throws(() => registry.register(wording('alpha.one', 'alpha', 'second')), /registered twice/);
  assert.equal(registry.get('alpha.one').text, 'first');
});

test('setModuleBlocks replaces every block of one module and leaves the others alone', () => {
  const registry = createBlockRegistry();
  registry.register(wording('alpha.one'));
  registry.register(wording('card.custom-1', 'card'));
  registry.setModuleBlocks('card', [wording('card.custom-2', 'card', 'Keep the hunger.')]);
  assert.deepEqual(registry.list().map(block => block.id), ['alpha.one', 'card.custom-2']);
  registry.setModuleBlocks('card', []);
  assert.deepEqual(registry.list().map(block => block.id), ['alpha.one']);
});

test('token values fill [[name]] and leave unknown names as written; the double brackets are the only token form', () => {
  assert.equal(fillTokens('up to [[max]] lines, {{user}} stays', { max: 3 }), 'up to 3 lines, {{user}} stays');
  assert.equal(fillTokens('[[max]] and [[other]]', { max: 2 }), '2 and [[other]]');
  assert.deepEqual(tokenNames('[[max]] [[chars]] [[max]]'), ['max', 'chars']);
});
