// The room a before-reply line of Story Director has: given as { text, keep: true } it is sent whole at a large and a small note budget beside the cast's
// four kept lines. The module keeps four lines in all, so the first part's line is safe and the cast's fourth becomes an ordinary one.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHost } from '../../../testkit/index.js';
import { createModule, PARTS } from '../../../modules/director/module.js';
import { estimateTokens } from '../../../core/prompt.js';

// (longer than the longest request: both paragraphs, a secret of full length and the Continue sentence)
const REQUEST = `[Director] In this reply, ${'one true thing slips out, '.repeat(75)}END OF THE REQUEST.`;
const cast = i => `[Cast] Person ${i} ${'crosses your path and '.repeat(16)}END OF CAST ${i}.`;
const asker = { context: { tail: () => ({ lines: [], optional: [] }), budget: 450 }, hooks: { beforeGenerate: () => ({ lines: [{ text: REQUEST, keep: true }] }) } };
const filler = { id: 'zz-filler', name: 'Filler', context: { static: () => '', tail: () => ({ lines: Array.from({ length: 120 }, (_, i) => `Filler ${i} ${'and more words '.repeat(12)}`), optional: [] }), budget: 20000 } };

async function tailAt(tailBudget) {
    const parts = [['ready', asker], ...PARTS.map(([name, part]) => (name === 'cast' ? [name, { ...part, hooks: { ...part.hooks, beforeGenerate: () => [1, 2, 3, 4].map(i => ({ text: cast(i), keep: true })) } }] : [name, part]))];
    const host = await createHost({ modules: [createModule({ parts }), filler], settings: { core: { tailBudget } }, st: { contextSize: 200000 } });
    try {
        await host.send('Hello.', 'Hi.');
        return host.st.promptLog.filter(entry => entry.key === 'story_suite_tail_1' && entry.value).at(-1).value;
    } finally { host.close(); }
}

test('a long kept request is whole at budgets 5000 and 1500, with the cast\'s kept lines beside it', async () => {
    assert.ok(estimateTokens(REQUEST) > 450, 'a request at its longest');
    const [large, small] = [await tailAt(5000), await tailAt(1500)];
    assert.ok(estimateTokens(large) > estimateTokens(small) + 2000, 'the two budgets do cut the note differently');
    for (const tail of [large, small]) {
        assert.ok(tail.includes(REQUEST), 'whole');
        for (const i of [1, 2, 3]) assert.ok(tail.includes(cast(i)), `the cast's line ${i} is whole`);
        assert.equal(/\[Happened\][^[]*one true thing slips out/.test(tail), false, 'not under [Happened]');
    }
});
