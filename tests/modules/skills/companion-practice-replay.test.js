// A companion's practice is counted, not written over the dossier row: a middle delete takes back only that reply's practice, a swipe changes only
// its own, and NPC State rewriting the dossier keeps the practice. The rebuild equals live at every step.
import test from 'node:test';
import assert from 'node:assert/strict';
import { begin, reply, sai } from './host-setup.js';

const last = host => host.ctx.chat.length - 1;
const strike = (host, n) => host.send(`${n}.`, reply('Sai calls it down.', `? check Lightning — the gate ${n} | who: Sai | dc: hard`));
const points = host => { const row = sai(host); return row.rank * 100 + row.progress; };

test("a middle delete takes back only that reply's practice for a companion", async t => {
    const { host, live } = await begin(t);
    await strike(host, 1);
    const first = last(host);
    await strike(host, 2);
    await strike(host, 3);
    const all = points(host);
    assert.ok(all > 100, 'practice raised the points above the dossier row');
    live('three practiced checks');
    await host.st.deleteMessage(first);
    const without = points(host);
    assert.ok(without < all && without > 100, 'only the first reply\'s practice is gone');
    live('first reply deleted');
});

test("NPC State rewriting a companion's dossier keeps the practice counted on the side", async t => {
    const { host, live, setAbilities } = await begin(t);
    await strike(host, 1);
    const gained = points(host) - 100;
    assert.ok(gained > 0);
    await setAbilities([{ name: 'Lightning', description: 'calls it down', rank: 1 }]);
    assert.equal(points(host), 100 + gained);
    live('dossier rewritten');
});
