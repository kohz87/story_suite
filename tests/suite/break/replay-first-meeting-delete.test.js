// A middle delete of the reply where a pack person was first met, on the real suite (Story Block host, Story Director's cast, NPC State
// with change lines on, the shipped Ersveil pair): the later replies' lines keep the person, remade from the chat's own cast list
// (replay rule i), and a later meeting finds that dossier and fills its pack profile again.
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadSuite, suiteHost } from './helpers/suite.js';

const loaded = await loadSuite();
const skip = loaded.skip ?? false;

test('the first-meeting reply of a pack person is deleted: later lines stay, no Problem, one dossier at the next meeting', { skip }, async t => {
    const host = await suiteHost(loaded, { linesMode: () => true });
    t.after(() => host.close());
    const domains = () => host.head().domains;
    const say = async lines => { await host.send('And then?', host.reply('The story goes on.', lines)); await new Promise(resolve => setImmediate(resolve)); return host.store.headIndex(); };
    await say([]);
    await say([]);
    const [key, person] = Object.entries(domains().cast.people).find(([, one]) => !one.met);
    const at = await say([`+ present ${person.name}`, `~ npc ${person.name} | trust: +1`]);
    const mine = () => Object.values(domains().people.npcs).filter(record => record.castFrom?.key === key);
    assert.equal(mine().length, 1, 'the meeting made the dossier');
    const { id } = mine()[0];
    await say([`~ npc ${person.name} | goal: bring the convoy home`]);
    await say([`~ npc ${person.name} | trust: +1 | why: you carried the packs`]);
    const original = console.warn;
    console.warn = () => {};
    t.after(() => { console.warn = original; });
    await host.st.deleteMessage(at);
    await host.st.deleteMessage(at - 1);
    assert.deepEqual(host.store.problems(), []);
    assert.equal(domains().people.npcs[id].goal, 'bring the convoy home');
    assert.deepEqual(domains().people.npcs[id].memories, ['you carried the packs']);
    assert.deepEqual(domains().people.npcs[id].castFrom, { key, pack: person.pack, id: person.eid });
    assert.equal(domains().people.bonds.npcs[id].name, person.name);
    const live = JSON.stringify(domains());
    host.store.rebuild();
    assert.equal(JSON.stringify(domains()), live, 'rebuild == live');
    await say([`+ present ${person.name}`, `~ npc ${person.name} | goal: rest`]);
    assert.deepEqual(mine().map(record => record.id), [id], 'no second dossier');
    assert.equal(domains().people.npcs[id].goal, 'rest');
    // The pack profile is back (the shipped pack's own words are not named here).
    const filled = domains().people.npcs[id];
    assert.ok(filled.role && filled.castFrom.met, 'the pack profile is filled');
    assert.deepEqual(host.store.problems(), []);
    const after = JSON.stringify(domains());
    host.store.rebuild();
    assert.equal(JSON.stringify(domains()), after, 'rebuild == live after the fill');
});
