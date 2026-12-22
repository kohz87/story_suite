// A thing gained and put down in one reply: a Re-read, and the rebuild after it, give what the reply gave live (found by the random chats). The put-down
// line holds only while the thing is as it found it (rule k, ctx.whileSame), and replay asks that on the state before the line's whole block.
import test from 'node:test';
import assert from 'node:assert/strict';
import { BUILTIN_MODULES } from '../../../core/modules-list.js';
import { createHost } from '../../../testkit/index.js';

const reply = lines => `They go on.\n\n<Changes>\n${lines.join('\n')}\n</Changes>`;
const things = host => {
    const { defs, stacks } = host.head().domains.inventory;
    return Object.values(stacks).map(stack => `${stack.qty} ${defs[stack.def].name}${stack.place ? ` at ${stack.place}` : ''}`).sort();
};

for (const [title, lines, expected] of [
    ['put down at another place', ['+ item Wool blanket', '- item Wool blanket | left at: Weir'], ['1 Wool blanket at Weir']],
    ['one kept, one left, with lines before and after', ['+ item Rope', '+ item Wool blanket', '+ item Wool blanket | left at: Weir', '+ item Lamp'], ['1 Lamp', '1 Rope', '1 Wool blanket', '1 Wool blanket at Weir']],
]) {
    test(`${title}: Re-read twice and rebuilt, nothing the reply gave is lost`, async t => {
        t.mock.method(console, 'warn', () => {});
        const host = await createHost({ modules: [...BUILTIN_MODULES] });
        t.after(() => host.close());
        await host.send('1', reply(['~ place Sails']));
        await host.send('2', reply(lines));
        const index = host.ctx.chat.length - 1;
        assert.deepEqual(things(host), expected, 'live');
        for (const pass of ['first', 'second']) {
            assert.equal((await host.sdk.reread(index)).ok, true);
            assert.deepEqual(things(host), expected, `${pass} Re-read`);
            host.store.rebuild();
            assert.deepEqual(things(host), expected, `rebuilt after the ${pass}`);
        }
        assert.deepEqual(host.store.problems(), []);
    });
}
