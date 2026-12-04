// The off-screen cast's calls always have something to answer: "none" when nothing changed or nobody fits (owner play reports 2 and 3 Dec: a
// thinking model with nothing to say ended "after thinking without content", and the sought call showed as a refusal). A "none" answer moves no
// one, brings no one and leaves no Problem; a swipe, a Re-read and a rebuild agree with the live state.
import test from 'node:test';
import assert from 'node:assert/strict';

import { SOUGHT_SYSTEM, castRequest, readCast } from '../../../../modules/cast/cast/plan.js';
import { OPENING, castHost, castSource, createFakeModel, entry, people, receipts, said, settle, validatorErrors } from './helpers.js';

const inPack = ({ fields, ...own }) => ({ ...own, role: fields.Calling }); // a world pack's cast has no custom `fields`: a calling is its `role`
const quiet = t => t.mock.method(console, 'warn', () => {});
const ORIN = entry('orin', { start: { place: 'Kesh', goal: 'mend the mill wheel', routine: 'at the mill by day' }, drawnTo: ['the mill'] });
const MIRA = entry('mira', { name: 'Mira Vell', fields: { Calling: 'Herbalist, healer' }, start: { place: 'Kesh', goal: 'gather marsh herbs', routine: 'the herb shed' } });
const callOf = mode => castRequest({ mode, people: [{ ref: 'orin', name: 'Orin', where: 'Harrow', met: false }], now: 'June 4', place: 'Harrow', texts: { reader: 'Is there a healer here?', reply: 'Rain.' } });
const EMPTY_WORDS = /answer nothing|nothing at all|none at all is fine/i;

test('every cast call ends by asking for "none" when there is nothing to say, never for an empty answer', () => {
  for (const mode of ['batch', 'judge', 'sought']) {
    const { prompt } = callOf(mode);
    assert.match(prompt, /\banswer: none\b|\bor none when nobody fits\b/, `${mode}: says what to answer when nothing fits`);
    assert.doesNotMatch(prompt, EMPTY_WORDS, `${mode}: no empty answer is offered`);
  }
  assert.match(SOUGHT_SYSTEM, /When nobody fits, answer: none/);
  assert.doesNotMatch(SOUGHT_SYSTEM, EMPTY_WORDS);
});

test('"none" in any form reads as no lines in every mode', () => {
  const refs = new Map([['orin', 'test:orin']]);
  const keys = new Set(['test:orin']);
  const modes = [{}, { come: keys, die: keys }, { come: keys }, { seek: keys }];
  for (const answer of ['none', 'None.', '<think>nothing moved</think>\nnone', '**none**']) {
    for (const allow of modes) {
      const out = readCast(answer, { refs, allow, texts: ['Is there a healer here?', ''] });
      assert.deepEqual([out.moves, out.comes, out.died, out.sought], [[], [], [], undefined], `${JSON.stringify(answer)} with ${Object.keys(allow).join('+') || 'batch'}`);
    }
  }
});

test('a day passes and the planner answers "none": nobody moves or comes, no Problem, and a swipe, Re-read and rebuild agree', async t => {
  quiet(t);
  const model = createFakeModel([], { fallback: () => 'none' });
  const host = await castHost({ source: castSource([ORIN]), model });
  try {
    await host.send('Hello.', said('Dawn.', OPENING));
    await host.send('Rest.', said('Night falls.', ['~ time June 4, 1200, 08:00 am']));
    await settle();
    assert.equal(model.calls.length, 1, 'asked once after the day changed');
    assert.match(model.calls[0].prompt, /If nothing changed for anyone, answer: none/);
    const before = Object.values(people(host))[0];
    await host.send('Look around.', said('Smoke rises.'));
    const after = Object.values(people(host))[0];
    assert.deepEqual([after.where, after.met], [before.where, null], 'not moved, not met');
    assert.equal(receipts(host, 'cast.meet').length, 0);
    assert.deepEqual(host.store.problems(), []);
    await host.swipe(said('Smoke rises slowly.'));
    assert.equal(model.calls.length, 1, 'a swipe does not ask again');
    const swiped = JSON.stringify(host.head());
    assert.equal((await host.sdk.reread(host.ctx.chat.length - 1)).ok, true);
    assert.equal(JSON.stringify(host.head()), swiped, 'a Re-read keeps the steps');
    host.store.rebuild();
    assert.equal(JSON.stringify(host.head()), swiped, 'a rebuild gives the live state');
    assert.deepEqual(validatorErrors(host), []);
  } finally {
    host.close();
  }
});

test('the sought call answers "none": nobody comes, nothing is told, no Problem', async t => {
  quiet(t);
  const model = createFakeModel([], { fallback: call => (/People who might fit/.test(call.prompt) ? 'none' : '') });
  const host = await castHost({ source: castSource([inPack(MIRA)]), model });
  try {
    await host.send('Hello.', said('Dawn in Harrow.', OPENING));
    await host.send('Is there a healer or a herbalist around?', said('Nobody answers.'));
    await settle();
    const asked = model.calls.filter(call => /People who might fit/.test(call.prompt));
    assert.equal(asked.length, 1, 'the sought call was made');
    assert.match(asked[0].prompt, /or none when nobody fits/);
    await host.send('I wait.', said(`Rain. ${host.everyone()}`));
    const mira = Object.values(people(host))[0];
    assert.equal(mira.met, null);
    assert.equal(receipts(host, 'cast.meet').length + receipts(host, 'cast.rumor').length, 0);
    assert.deepEqual(host.store.problems(), []);
  } finally {
    host.close();
  }
});
