// A `+ npc` line for someone already listed with no role or look yet (rule mark `stubFills`) fills what is missing; nothing written is replaced. Replay equals live.
import test from 'node:test';
import assert from 'node:assert/strict';
import { suite, dossiers } from './helpers/pacing-suite.js';
import { unmarked } from '../modules/skills/skills-pass-helpers.js';

const people = s => s.host.head().domains.people;
const oren = s => people(s).npcs.npc_oren;
const same = (s, why) => { const live = JSON.stringify(people(s)); s.host.store.rebuild(); assert.equal(JSON.stringify(people(s)), live, why); };
const quiet = async run => { const original = console.warn; console.warn = () => {}; try { return await run(); } finally { console.warn = original; } };
const titled = (extra = {}) => { const records = dossiers(); Object.assign(records.npc_oren, { name: 'Master Oren' }, extra); return records; };
const LINE = '+ npc Oren | master compounder | narrow shoulders, stained cuffs | knows: Compounding, Alchemy';

test('a bare person takes the role, the look and the abilities, and nobody new is made', async () => {
    const s = await suite({ lines: true, records: titled() });
    const count = Object.keys(people(s).npcs).length;
    const at = await s.say([LINE]);
    assert.deepEqual([oren(s).name, oren(s).role, oren(s).appearance], ['Master Oren', 'master compounder', 'narrow shoulders, stained cuffs']);
    assert.deepEqual(oren(s).abilities.map(item => item.name), ['Compounding', 'Alchemy']);
    assert.equal(Object.keys(people(s).npcs).length, count);
    same(s, 'rebuild');
    const live = JSON.stringify(oren(s));
    assert.equal((await s.host.sdk.reread(at)).ok, true);
    assert.equal(JSON.stringify(oren(s)), live, 'Re-read');
    await s.swipe([]);
    assert.ok(!oren(s).role, 'a swipe takes it back');
    same(s, 'swipe');
});

test('only what is missing is filled; a full profile, a dead person and an older reply are refused as before', async () => {
    const half = await suite({ lines: true, records: titled({ role: 'apothecary' }) });
    await half.say([LINE]);
    assert.deepEqual([oren(half).role, oren(half).appearance], ['apothecary', 'narrow shoulders, stained cuffs']);
    for (const extra of [{ role: 'apothecary', appearance: 'tall' }, { lifeState: 'deceased' }]) {
        const s = await suite({ lines: true, records: titled(extra) });
        const before = JSON.stringify(oren(s));
        await quiet(() => s.say([LINE]));
        assert.equal(JSON.stringify(oren(s)), before);
    }
    const old = await suite({ lines: true, records: titled() });
    const restore = unmarked(old.host, 'stubFills');
    await quiet(() => old.say([LINE]));
    restore();
    assert.ok(!oren(old).role);
});
