// The `youName` rule mark, the lead review's cases: the player's name is pinned on the reply at its first live capture (a rename and a Re-read read the
// reply as it was); a person made earlier in the reply wins, and lines are read in order (a later Continue never reaches back); a word another person's name holds is never the player,
// for the whole name as for the first name.
import test from 'node:test';
import assert from 'node:assert/strict';
import { suite, dossiers } from './helpers/pacing-suite.js';
import { readRecord } from '../../core/persist.js';

const people = s => s.host.head().domains.people;
const toward = (s, id) => people(s).npcs[id]?.relationshipSummary ?? '';
const same = (s, why) => { const live = JSON.stringify(people(s)); s.host.store.rebuild(); assert.equal(JSON.stringify(people(s)), live, why); };
async function warned(run) {
    const seen = [];
    const original = console.warn;
    console.warn = (...args) => { seen.push(args.join(' ')); };
    try { await run(); } finally { console.warn = original; }
    return seen.join('\n');
}
const blank = { trust: 0, affection: 0, desire: 0, tension: 0 };
const person = (id, name) => ({ id, name, aliases: [], present: true, memories: [], memoryStamps: {}, relationship: { ...blank } });

test('the player\'s name is pinned on the reply: after a persona rename a Re-read and a rebuild give the same state', async () => {
    const s = await suite({ lines: true, user: 'Corvan Ashe' });
    await s.say(['~ tie Oren | with: Corvan | tag: +kin']);
    const at = s.host.store.headIndex();
    assert.equal(toward(s, 'npc_oren'), 'Kin');
    assert.equal(readRecord(s.host.st.ctx.chat[at])?.you, 'Corvan Ashe', 'pinned on the reply');
    const live = JSON.stringify(people(s));
    s.host.st.ctx.name1 = 'Ilse Marr';
    const said = await warned(async () => assert.equal((await s.host.sdk.reread(at)).ok, true));
    assert.doesNotMatch(said, /not used/, said);
    assert.equal(JSON.stringify(people(s)), live, 'the Re-read after the rename');
    assert.equal(readRecord(s.host.st.ctx.chat[at])?.you, 'Corvan Ashe', 'the pin is kept');
    same(s, 'rebuild after the rename');
    const next = await warned(() => s.say(['~ tie Sister Temiwa | with: Ilse | tag: +ally']));
    assert.doesNotMatch(next, /not used/, 'a new reply is pinned with the new name');
    assert.equal(toward(s, 'npc_temiwa'), 'An ally');
});

test('a person made earlier in the reply wins; one made after the line, or by a later Continue, does not reach back (Re-read and rebuild equal live)', async () => {
    const s = await suite({ lines: true, user: 'Corvan Ashe' });
    await warned(() => s.say(['+ npc Corvan | smith | tall, soot on his hands', '~ tie Oren | with: Corvan | tag: +kin']));
    assert.equal(toward(s, 'npc_oren'), '', 'Corvan, made first, is not the player');
    const t = await suite({ lines: true, user: 'Corvan Ashe' });
    await t.say(['~ tie Oren | with: Corvan | tag: +kin']);
    const at = t.host.store.headIndex();
    await warned(async () => { await t.host.cont('\n\n<Changes>\n+ npc Corvan | smith | tall\n</Changes>'); await t.adapter.ticked(); });
    assert.equal(toward(t, 'npc_oren'), 'Kin', 'the tie was read before Corvan was made');
    const live = JSON.stringify(people(t));
    await warned(() => t.host.sdk.reread(at));
    assert.equal(JSON.stringify(people(t)), live, 'the Re-read of the whole reply');
    same(t, 'rebuild');
});

test('a word another person\'s name holds is never the player: a first name, and a whole name two people share', async () => {
    const tull = { ...dossiers(), npc_corvan_tull: person('npc_corvan_tull', 'Corvan Tull') };
    const s = await suite({ lines: true, user: 'Corvan Ashe', records: tull });
    await warned(() => s.say(['~ tie Oren | with: Corvan | tag: +kin']));
    assert.equal(toward(s, 'npc_oren'), '', 'Corvan could be Corvan Tull');
    await warned(() => s.say(['~ tie Oren | with: Corvan Ashe | tag: +kin']));
    assert.equal(toward(s, 'npc_oren'), 'Kin', 'the whole name no one else holds is the player');
    const two = dossiers();
    delete two.npc_oren;
    Object.assign(two, { npc_oren_vale: person('npc_oren_vale', 'Oren Vale'), npc_oren_pike: person('npc_oren_pike', 'Oren Pike') });
    const o = await suite({ lines: true, user: 'Oren', records: two });
    const said = await warned(() => o.say(['~ tie Sister Temiwa | with: Oren | tag: +ally']));
    assert.equal(toward(o, 'npc_temiwa'), '', 'the whole name is two people\'s first name: refused as before');
    assert.match(said, /Oren has no record yet/);
    same(o, 'rebuild');
});
