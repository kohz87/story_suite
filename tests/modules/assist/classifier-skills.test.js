import { test } from 'node:test';
import assert from 'node:assert/strict';
import { estimateTokens } from '../../../modules/assist/common.js';
import { classifierPrompt, CLASSIFIER_HEAD, PROMPT_BUDGET } from '../../../modules/assist/classifier-parts/prompt.js';

test('the pre-roll prompt lists the reader\'s own skills after the cached head, and leaves them out when there are none', () => {
  const p = classifierPrompt('I feel the drafts for a way out.', ['Windsense', 'Archery']);
  assert.ok(p.startsWith(CLASSIFIER_HEAD));
  assert.match(p, /The reader's own skills \(name one of these as <skill> when it is what the action uses; when none fits, name the plain skill the try uses, such as persuasion or deception\): Windsense, Archery\n"""/);
  assert.doesNotMatch(classifierPrompt('Hello.'), /own skills/);
});

test('an attack is a risky try: the head no longer sends a fight to none (owner, 3 Dec: no fight board since the rebuild)', () => {
  assert.match(CLASSIFIER_HEAD, /strike a trained fighter/);
  assert.doesNotMatch(CLASSIFIER_HEAD, /a fight(?!er)/);
});

test('the head names the widest word, and its general-word ban covers the reader as well as a companion (owner, 20 Dec)', () => {
  assert.match(CLASSIFIER_HEAD, /<skill> is one or two plain words, the widest that fits: athletics \(climbing, swimming\), animal handling \(riding\), survival \(tracking\), stealth, perception, persuasion, deception, crafting, lore\./);
  assert.match(CLASSIFIER_HEAD, /Never a general word such as magic or combat: for a companion name their skill the try uses; for the reader a listed skill, the power in the message's own words, or the weapon's kind \(blades, archery\)\./);
});

test('40 skills are all named and the prompt stays within 950 tokens, whatever else is long', () => {
  const names = Array.from({ length: 40 }, (_, n) => `Craft${n}`);
  const p = classifierPrompt('word '.repeat(2000), names);
  assert.ok(names.every(name => p.includes(name)));
  const long = Array.from({ length: 40 }, (_, n) => `A skill with a rather long name ${n}`);
  const companions = ['Aaaa Bbbb', 'Cccc', 'Dddd'].map(name => ({ name, skills: Array(8).fill('Lightning manipulation') }));
  const worst = classifierPrompt('word '.repeat(2000), long, companions, { place: 'P'.repeat(80), time: 'Goldwane 12, 611, 06:40 am', weather: 'W'.repeat(60), reply: 'r '.repeat(300) });
  assert.ok(estimateTokens(worst) <= PROMPT_BUDGET, `${estimateTokens(worst)} tokens`);
  assert.ok(worst.includes('A skill with a rather long name 0'), 'whole names, from the first');
});

test('the reader\'s lasting note stands after their skills, on top of the budget, and is left out when there is none', () => {
  const note = 'superhuman strength; always on';
  const p = classifierPrompt('I lift the beam.', ['Stillcut'], [{ name: 'Wren', skills: [] }], null, note);
  assert.match(p, /: Stillcut\nAlways true of the reader's character, also when the message does not say so: superhuman strength; always on\nJudge the reader's own tries with it: [^\n]*\nCompanions here/);
  assert.equal(classifierPrompt('I lift the beam.', ['Stillcut'], [], null, ' '), classifierPrompt('I lift the beam.', ['Stillcut']));
  const scene = { place: 'Hulkrow', time: 'morning', weather: 'rain', reply: 'r '.repeat(600) };
  const plain = classifierPrompt('word '.repeat(2000), ['Archery'], [], scene), noted = classifierPrompt('word '.repeat(2000), ['Archery'], [], scene, 'x'.repeat(500));
  assert.ok(noted.length - plain.length < 420, 'cut to the note\'s own length');
  assert.equal(noted.slice(noted.indexOf('The story just before')), plain.slice(plain.indexOf('The story just before')), 'the rest keeps its room');
});
