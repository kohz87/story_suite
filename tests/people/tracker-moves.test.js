// The tracking model and things already owned, on the real host: a reply with no item line has its moves written, one with an item line is not asked, a new thing never lands, and replay == live.
import test from 'node:test';
import assert from 'node:assert/strict';
import { assistSections } from '../../core/capture.js';
import { bindTracker } from '../../core/tracker/switch.js';
import { ersveilLines } from './helpers/ersveil-lines.js';

const until = async (check, why) => { for (let i = 0; i < 200; i += 1) { if (check()) return; await new Promise(resolve => setTimeout(resolve, 10)); } assert.fail(why); };
const block = lines => `<Changes>\n${lines.join('\n')}\n</Changes>`;
const START = ['~ place Bluewatch Village', '+ item Deep Sack | kind: bag', '+ item Tallow keg | qty: 2', '+ item Rope | qty: 2', '+ mount Ash handcart | kind: cart | where: with the party', '~ item Tallow keg | on: Ash handcart'];

async function rig(answer) {
    const calls = [];
    const s = await ersveilLines({ core: { trackerOn: true }, callModel: async (...args) => { calls.push(JSON.stringify(args)); return answer(calls.length); } });
    bindTracker({ people: () => ({ rules: 'RULES', context: 'CONTEXT', dossiers: 'DOSSIERS' }) });
    return { s, calls, close: () => { bindTracker({ people: null }); s.close(); } };
}
const stored = (s, at) => assistSections(s.host.ctx.chat[at].mes).now;
const where = (s, name) => { const { defs, stacks } = s.host.head().domains.inventory; return Object.values(stacks).filter(stack => defs[stack.def].name === name).map(stack => [stack.qty, stack.in ? defs[stacks[stack.in].def].name : stack.on ?? stack.place ?? 'carried']).sort(); };

test('the moves of a reply with no item line land on it; a new thing, coins and too many do not; rebuild and Re-read give the same', async t => {
    t.mock.method(console, 'warn', () => {});
    const { s, calls, close } = await rig(n => (n === 1 ? block([]) : block(['~ npc Torka | goal: reach the mill', '- item Tallow keg | qty: 2 | to: Deep Sack', '- item Rope | qty: 5', '+ item Gold ring | qty: 1', '+ coin 50 silver'])));
    try {
        await s.say('The yard.', START);
        await until(() => calls.length === 1, 'asked');
        assert.doesNotMatch(calls[0], /Then the things/, 'the reply wrote its own item lines');
        assert.deepEqual(where(s, 'Tallow keg'), [[2, 'm:ash handcart']]);
        const at = await s.say('Torka watches the kegs go into the sack.', ['+ present Torka']);
        await until(() => stored(s, at).length, 'stored');
        assert.match(calls[1], /Then the things .* already has[\s\S]*Tallow keg x2 \(on Ash handcart\)/);
        assert.deepEqual(stored(s, at), ['~ npc Torka | goal: reach the mill', '- item Tallow keg | qty: 2 | to: Deep Sack']);
        assert.deepEqual([where(s, 'Tallow keg'), where(s, 'Rope'), where(s, 'Gold ring')], [[[2, 'Deep Sack']], [[2, 'carried']], []]);
        const live = JSON.stringify(s.host.head().domains.inventory);
        s.host.store.rebuild();
        assert.equal(JSON.stringify(s.host.head().domains.inventory), live, 'rebuild');
        await s.host.sdk.reread(at);
        assert.equal(JSON.stringify(s.host.head().domains.inventory), live, 'Re-read');
        assert.equal(calls.length, 2);
    } finally { close(); }
});
