// A meter record replay remade (dossier-middle-delete.test.js) gets its reply window (`turn`) from an empty one and the parts a later reply changed. The
// meters must stay valid: a live meter command checks the whole slice, so one refused record stops everyone's lines and new people. One definition of a
// sound window serves the holder, the people validator and the meter check; it also takes the partial window an older replay could save.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { suite } from './helpers/pacing-suite.js';
import { castModule, people, problems, quiet, drop, same } from './helpers/remade-torka.js';
import { validateNpcSlice } from '../../modules/people/meters/npc-meters-slice.js';
import { validatePeople } from '../../modules/people/domain/validate.js';
import { remakeBond } from '../../modules/people/domain/bond-holder.js';
import { moveMeters } from '../../modules/people/meters/npc-meters-slice-parts/moves.js';
import { BUILT_IN_METERS } from '../../modules/people/meters/npc-meters-config-parts/built-in-meters.js';

const ILSE = ['+ npc Ilse | trapper | braid'];
const CASES = [
    { name: 'a generated person met with no meter move, one delete', meet: ILSE, later: [['~ npc Ilse | goal: rest'], ['~ npc Ilse | trust: +1']] },
    { name: 'met with a goal only, then two goals', meet: [...ILSE, '~ npc Ilse | goal: a'], later: [['~ npc Ilse | goal: b'], ['~ npc Ilse | goal: c']] },
    { name: 'a pack person met with a goal only', meet: ['+ present Torka', '~ npc Torka | goal: a'], later: [['~ npc Torka | goal: b'], ['~ npc Torka | goal: c']], pack: true },
    { name: 'two deletes: the meeting, then the reply after it', meet: [...ILSE, '~ npc Ilse | trust: +1'], later: [['~ npc Ilse | goal: rest'], ['~ npc Ilse | trust: +1']], deletes: 2 },
    { name: 'a delete, then a Re-read of the remaking reply', meet: [...ILSE, '~ npc Ilse | trust: +1'], later: [['~ npc Ilse | goal: rest'], ['~ npc Ilse | trust: +1']], reread: true },
];

for (const { name, meet, later, pack = false, deletes = 1, reread = false } of CASES) {
    test(`${name}: the meters stay valid and a new person is still added`, async () => {
        const s = await suite({ lines: true, levelOn: true, modules: pack ? [castModule({ installed: true })] : [], records: {} });
        const at = await s.say(meet);
        for (const lines of later) await s.say(lines);
        for (let n = 0; n < deletes; n++) await drop(s, at);
        if (reread) assert.equal((await quiet(() => s.host.sdk.reread(at))).ok, true);
        assert.deepEqual(validateNpcSlice(people(s).bonds), []);
        s.host.store.rebuild();   // (an old chat loaded and rebuilt: the new person is added on what the replay made)
        assert.deepEqual(validateNpcSlice(people(s).bonds), []);
        await s.say(['+ npc Oren | smith | bald', '~ npc Oren | trust: +1']);
        assert.equal(people(s).npcs.npc_oren?.role, 'smith');
        assert.equal(people(s).bonds.npcs.npc_oren?.meters.trust, 1);
        await s.say(['~ npc Oren | trust: +1']);
        assert.equal(people(s).bonds.npcs.npc_oren.meters.trust, 2);
        assert.deepEqual(validateNpcSlice(people(s).bonds), []);
        same(s, name);
    });
}

test('a Continue that moves a meter on the reply a window without its start belongs to', async () => {
    const s = await suite({ lines: true, levelOn: true, records: {} });
    const at = await s.say(ILSE);
    await s.say(['~ npc Ilse | goal: rest']);
    await s.say(['~ npc Ilse | trust: +1']);
    await drop(s, at);
    await quiet(() => s.host.cont('\n\n<Changes>\n~ npc Ilse | affection: +1\n</Changes>'));
    await s.adapter.ticked();
    const [bond] = Object.values(people(s).bonds.npcs);
    assert.equal(bond.meters.affection, 1);
    assert.deepEqual(validateNpcSlice(people(s).bonds), []);
    assert.deepEqual(problems(s), []);
    same(s, 'Continue');
});

test('a person with a dossier loses the reply of their first meter record: the remade record is sound and a new person is added', async () => {
    const s = await suite({ lines: true });
    const at = await s.say(['~ npc Oren | goal: a']);
    await s.say(['~ npc Oren | goal: b']);
    await s.say(['~ npc Oren | goal: c']);
    await drop(s, at);
    s.host.store.rebuild();
    assert.deepEqual(validateNpcSlice(people(s).bonds), []);
    await s.say(['+ npc Zed | cook | thin', '~ npc Oren | trust: +1']);
    assert.equal(people(s).npcs.npc_zed?.role, 'cook');
    assert.equal(people(s).bonds.npcs.npc_oren.meters.trust, 1);
    assert.deepEqual(validateNpcSlice(people(s).bonds), []);
    assert.deepEqual(problems(s), []);
    same(s, 'seeded');
});

test('the holder, the people validator and the meter check share one window: partial ones an older replay saved are sound, broken ones are not', () => {
    const remade = remakeBond('npc_a', { npcs: { npc_a: { name: 'A', relationship: {} } } });
    assert.deepEqual(remade.turn, { from: {} });
    const verdicts = turn => {
        const bonds = { npcs: { npc_a: { ...structuredClone(remade), turn } }, problems: [] };
        return [validateNpcSlice(bonds).length === 0, validatePeople({ v: 1, order: [], npcs: {}, bonds }).length === 0];
    };
    for (const turn of [remade.turn, { reply: 'sw_a', at: 4 }, { reply: 'sw_a', at: 4, from: { trust: 1 } }, { reply: 3, story: ['trust'] }]) {
        assert.deepEqual(verdicts(turn), [true, true], JSON.stringify(turn));
    }
    for (const turn of [null, 'x', { reply: {} }, { from: [] }, { from: { trust: 'a' } }, { reply: 'sw_a', at: -1 }, { reply: 3, at: 3 }, { story: [1] }]) {
        assert.deepEqual(verdicts(turn), [false, false], JSON.stringify(turn));
    }
    const record = { meters: { trust: 2 }, turn: { reply: 'sw_a', at: 4 } };
    const defs = BUILT_IN_METERS.map(meter => ({ ...meter, min: -100, max: 100, start: 0 }));
    moveMeters(record, [{ meter: 'trust', mode: 'add', value: 1 }], { defs, cap: 5, reply: 'sw_a', at: 4, limit: true });
    assert.deepEqual([record.meters.trust, record.turn.from], [3, { trust: 2 }]);
});

// The fixture was made by the build before dossiers were remade (c33b0da2a): Ilse met by a `+ npc` line, two goals, the meeting deleted (the later lines
// were skipped), then Oren added. Loaded now, the replay remakes Ilse.
test('a chat the older build made, loaded and rebuilt, keeps NPC State working: Ilse is back and a new person is added', async () => {
    const old = JSON.parse(readFileSync(new URL('./fixtures/remade-window-old-chat.json', import.meta.url), 'utf8'));
    const s = await suite({ lines: true, records: {} });
    s.host.ctx.chat.splice(0, s.host.ctx.chat.length, ...old.chat);
    for (const key of Object.keys(s.host.ctx.chatMetadata)) delete s.host.ctx.chatMetadata[key];
    Object.assign(s.host.ctx.chatMetadata, old.meta);
    s.host.store.rebuild();
    assert.ok(people(s).npcs.npc_ilse, 'the replay remade her');
    assert.deepEqual(validateNpcSlice(people(s).bonds), []);
    await s.say(['+ npc Zed | cook | thin', '~ npc Oren | trust: +1']);
    assert.equal(people(s).npcs.npc_zed?.role, 'cook');
    assert.equal(people(s).bonds.npcs.npc_oren.meters.trust, 2);
    assert.deepEqual(validateNpcSlice(people(s).bonds), []);
    assert.deepEqual(problems(s), []);
});
