// Diagnostics › Model calls: a module's `hooks.redactCalls(text, field)` hides its notes in every text the log keeps, before the length cut;
// a hook that throws, or answers no text, shows "(not shown)".
import test from 'node:test';
import assert from 'node:assert/strict';
import { callLog, logCall, setCallRedactor } from '../../core/diagnostics-parts/call-log.js';
import { createHost } from '../../testkit/index.js';

const mod = hooks => ({ id: 'zz-keeper', name: 'Keeper', hooks });
const hide = (text, field) => String(text).replaceAll('SECRET', `[${field}]`);

test.afterEach(() => { setCallRedactor(null); callLog({ clear: true }); });

test('system, prompt, answer, message and note all go through the hider, with their field', () => {
    setCallRedactor(hide);
    logCall({ who: 'x', system: 'SECRET', prompt: 'SECRET', answer: 'SECRET', message: 'SECRET', note: 'SECRET' });
    const [row] = callLog();
    assert.deepEqual([row.system, row.prompt, row.answer, row.message, row.note], ['[system]', '[prompt]', '[answer]', '[message]', '[note]']);
});

test('a note that stands across the length cut is hidden before the cut', () => {
    setCallRedactor(text => text.replace('SECRET'.repeat(3), ''));
    logCall({ who: 'x', prompt: `${'a'.repeat(119_995)}${'SECRET'.repeat(3)}tail` });
    assert.equal(callLog()[0].prompt, `${'a'.repeat(119_995)}tail`);
});

test('a hider that throws or answers no text stores "(not shown)", for that text only', () => {
    setCallRedactor(text => { if (text === 'bad') throw new Error('no'); return text === 'odd' ? 7 : text; });
    logCall({ who: 'x', prompt: 'bad', answer: 'odd', system: 'fine' });
    const [row] = callLog();
    assert.deepEqual([row.prompt, row.answer, row.system], ['(not shown)', '(not shown)', 'fine']);
});

test('with no hider, texts are kept as they came', () => {
    logCall({ who: 'x', prompt: 'SECRET' });
    assert.equal(callLog()[0].prompt, 'SECRET');
});

test('the host gives the log the registered modules\' redactCalls hooks, in turn; one that fails hides the text', async t => {
    t.mock.method(console, 'warn', () => {});
    const h = await createHost({ modules: [mod({ redactCalls: (text, field) => `${text}|${field}` })] });
    t.after(() => h.close());
    logCall({ who: 'x', prompt: 'p' });
    assert.equal(callLog()[0].prompt, 'p|prompt');
    const h2 = await createHost({ modules: [mod({ redactCalls: () => { throw new Error('boom'); } })] });
    t.after(() => h2.close());
    logCall({ who: 'x', prompt: 'p' });
    assert.equal(callLog()[0].prompt, '(not shown)');
});

test('the host asks every registered module\'s redactCalls, a held one too, and gives it the head state', async t => {
    const seen = [];
    const h = await createHost({ modules: [mod({ redactCalls: (text, field, state) => { seen.push(state); return `${text}|${field}`; } })] });
    t.after(() => h.close());
    h.registry.setEnabled('zz-keeper', false);
    assert.equal(h.registry.hooks('redactCalls').length, 0);
    logCall({ who: 'x', prompt: 'p' });
    assert.equal(callLog()[0].prompt, 'p|prompt');
    assert.ok(seen[0] && typeof seen[0] === 'object' && 'domains' in seen[0]);
});
