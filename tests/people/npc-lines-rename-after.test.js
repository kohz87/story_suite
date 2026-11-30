import test from 'node:test';
import assert from 'node:assert/strict';
import { suite, dossiers } from './helpers/pacing-suite.js';
import { peopleRig, record as rigRecord } from './helpers/people-rig.js';
import { partyRenamed } from '../../ui/select/party-renamed.js';
import { readRecord } from '../../core/persist.js';

// After a story rename: ties stored under an old name, the scene's list, the Party tab, the reader's own Character and locked other names.
const OLD = 'frost-dragon girl';
const NEW = 'Rime';
const blank = () => ({ trust: 0, affection: 0, desire: 0, tension: 0 });
const girl = (extra = {}) => ({ id: 'npc_girl', name: OLD, aliases: [], present: true, memories: [], memoryStamps: {}, relationship: blank(), fieldChangeMessages: {}, ...extra });
const make = (extra = {}, options = {}) => suite({ lines: true, records: { ...dossiers(), npc_girl: girl(extra) }, ...options });
const her = s => s.host.head().domains.people.npcs.npc_girl;
const problems = s => JSON.stringify(s.host.head().domains.people.bonds.problems);
const snap = s => JSON.stringify(s.host.head().domains.people) + JSON.stringify(s.host.head().domains.scene);
const same = (s, why) => { const live = snap(s); s.host.store.rebuild(); assert.equal(snap(s), live, why); };
const line = (next = NEW, who = OLD) => `~ npc ${who} | name: ${next}`;
const tie = (other, tag) => `~ tie Oren | with: ${other} | tag: ${tag}`;
const rel = s => s.host.sdk.query('people.dossier', { name: 'Oren' }).keyRelationships ?? [];
const stored = s => JSON.parse(s.host.head().domains.people.bonds.npcs.npc_oren.ties);
const present = s => s.host.sdk.query('scene.present', {});
const drop = async (s, at) => { await s.host.st.deleteMessage(at); await s.host.st.deleteMessage(at - 1); };

test('a rename leaves stored tie keys as written; the old name\'s tie is read as hers, and ~ tie by the new name adds to and takes from it', async () => {
    const s = await make();
    await s.say([tie(OLD, '+friend')]);
    await s.say([line()]);
    assert.deepEqual(Object.keys(stored(s)), ['frost-dragon-girl']);
    assert.deepEqual(rel(s), [`${NEW} — friend`]);
    const edge = s.host.sdk.query('people.ties', {}).find(item => item.aId === 'npc_oren' && item.bId === 'npc_girl');
    assert.equal(edge.aToB, 'friend');
    await s.say([tie(NEW, '+ally')]);
    assert.deepEqual(rel(s), [`${NEW} — friend, ally`]);
    await s.say([tie(NEW, '-friend')]);
    assert.deepEqual(rel(s), [`${NEW} — ally`]);
    await s.say([tie(OLD, '-ally')]);
    assert.deepEqual(rel(s), []);
    same(s, 'replay equals live');
});

test('tie, rename, a later tie to someone else, middle delete of the rename: the earlier tie is still shown on her', async () => {
    const s = await make();
    await s.say([tie(OLD, '+friend')]);
    const at = await s.say([line()]);
    await s.say([tie('Sister Temiwa', '+ally')]);
    await drop(s, at);
    assert.equal(her(s).name, OLD);
    assert.deepEqual([...rel(s)].sort(), ['Sister Temiwa — ally', `${OLD} — friend`]);
    same(s, 'replay equals live');
    await s.host.turn.onChatChanged();
    assert.deepEqual([...rel(s)].sort(), ['Sister Temiwa — ally', `${OLD} — friend`], 'reload');
});

test('the same with the later tie naming the new name: after the middle delete both tags are still on her', async () => {
    const s = await make();
    await s.say([tie(OLD, '+friend')]);
    const at = await s.say([line()]);
    await s.say([tie(NEW, '+ally')]);
    await drop(s, at);
    assert.deepEqual(rel(s), [`${OLD} — friend, ally`]);
    same(s, 'replay equals live');
    await s.host.turn.onChatChanged();
    assert.deepEqual(rel(s), [`${OLD} — friend, ally`], 'reload');
});

test('ties under two of her names are one tie; a tie of hers with herself by another name is refused', async () => {
    const s = await make();
    await s.say([line()]);
    await s.say([tie(NEW, '+ally')]);
    await s.say([`~ tie ${NEW} | with: ${OLD} | tag: +friend`]);
    assert.equal(s.host.head().domains.people.bonds.npcs.npc_girl?.ties, undefined, 'refused');
    assert.deepEqual(rel(s), [`${NEW} — ally`]);
});

test('where: is refused for someone the scene lists under another of their names; an unmarked Re-read decides as before', async () => {
    const s = await make({ aliases: ['Little Frost'] });
    await s.say(['+ present Little Frost']);
    const at = await s.say([`~ npc ${OLD} | where: the far docks`]);
    assert.equal(her(s).location, undefined);
    assert.match(problems(s), /this person is here/);
    const record = readRecord(s.host.ctx.chat[at]);
    record.rules.splice(record.rules.indexOf('npcRename'), 1);
    assert.equal((await s.host.sdk.reread(at)).ok, true);
    assert.equal(her(s).location, 'the far docks');
});

test('a rename renames the scene\'s entry, so + present and - present by the new name work with no duplicate; where: stays refused', async () => {
    const s = await make();
    await s.say([`+ present ${OLD}`, '+ present Oren']);
    await s.say([line()]);
    assert.deepEqual([...present(s)].sort(), ['Oren', NEW]);
    await s.say([`~ npc ${NEW} | where: the far docks`]);
    assert.equal(her(s).location, undefined);
    await s.say([`+ present ${NEW}`]);
    assert.deepEqual([...present(s)].sort(), ['Oren', NEW]);
    await s.say([`- present ${NEW}`]);
    assert.deepEqual(present(s), ['Oren']);
    same(s, 'replay equals live');
});

test('+ present by the new name in the rename reply itself leaves one entry; the rename swiped or deleted gives the old entry back', async () => {
    const s = await make();
    await s.say([`+ present ${OLD}`]);
    const at = await s.say([line(), `+ present ${NEW}`]);
    assert.deepEqual(present(s), [NEW]);
    const renamed = snap(s);
    await s.swipe([]);
    assert.deepEqual(present(s), [OLD]);
    await s.host.st.swipeTo(at, 0);
    assert.equal(snap(s), renamed, 'swipe back');
    await s.say([]);
    await drop(s, at);
    assert.deepEqual(present(s), [OLD]);
    same(s, 'replay equals live');
});

test('a rename of someone the scene does not list leaves the scene as it was', async () => {
    const s = await make();
    await s.say(['+ present Oren']);
    await s.say([line()]);
    assert.deepEqual(present(s), ['Oren']);
});

test('refused: the name of the Character the reader plays in the RPG, also when it is neither the persona nor the card', async () => {
    const party = {
        id: 'zz-party', name: 'Party', domains: {},
        queries: { 'party.actors': () => [{ id: 'ac_1', name: 'Kestrel Vane', pc: true }, { id: 'ac_2', name: 'Bram' }], 'party.pc': () => ({ id: 'ac_1' }) },
    };
    const s = await make({}, { modules: [party], players: ['Astra', 'The Narrator'] });
    await s.say([line('kestrel vane')]);
    assert.equal(her(s).name, OLD);
    assert.match(problems(s), /player or the character you play/);
    await s.say([line('Bram')]);
    assert.equal(her(s).name, 'Bram', 'a companion\'s block name is not the reader\'s');
});

test('other names locked by the reader: the rename goes through only when the old name is already kept there, else the locked Problem; the list is not written', async () => {
    const kept = await make({ aliases: [OLD, 'the foundling'], manualProfileFields: ['aliases'] });
    await kept.say([line()]);
    assert.equal(her(kept).name, NEW);
    assert.deepEqual(her(kept).aliases, [OLD, 'the foundling']);
    same(kept, 'replay equals live');
    for (const aliases of [[], ['the foundling'], [OLD, NEW]]) {
        const s = await make({ aliases, manualProfileFields: ['aliases'] });
        await s.say([`${line()} | goal: fly`]);
        assert.equal(her(s).name, OLD, JSON.stringify(aliases));
        assert.deepEqual(her(s).aliases, aliases);
        assert.equal(her(s).goal, 'fly');
        assert.match(problems(s), /name is locked by you; not changed/);
    }
});

test('a record with no stamps container (as a scan makes it) is told as renamed on the Party tab; a later scan\'s stamp survives a delete of the rename', async t => {
    const rig = await peopleRig(t, { linesMode: true });
    await rig.reply('A child on the ice.', state => { state.npcs.push(rigRecord('girl', { name: OLD })); });
    assert.equal(rig.host.head().domains.people.npcs.npc_girl.fieldChangeMessages, undefined);
    await rig.host.send('Name her.', `She is yours.\n\n<Changes>\n${line()}\n</Changes>`);
    const at = rig.host.store.headIndex();
    assert.equal(await rig.settle(), true);
    const read = (name, args) => rig.host.sdk.query(name, args);
    assert.deepEqual(partyRenamed(read, [{ id: 'ac_girl', name: OLD }]), { ac_girl: NEW });
    await rig.reply('On we go.', state => {
        const person = state.npcs.find(npc => npc.id === 'npc_girl');
        person.role = 'a foundling';
        person.fieldChangeMessages = { ...person.fieldChangeMessages, role: rig.host.store.headIndex() };
    });
    await rig.host.st.deleteMessage(at);
    await rig.host.st.deleteMessage(at - 1);
    const after = () => rig.host.head().domains.people.npcs.npc_girl;
    assert.equal(after().name, OLD);
    assert.equal(after().role, 'a foundling');
    assert.equal(after().fieldChangeMessages.name, undefined);
    assert.deepEqual(partyRenamed(read, [{ id: 'ac_girl', name: OLD }]), {});
    const live = JSON.stringify(rig.host.head().domains.people);
    rig.host.store.rebuild();
    assert.equal(JSON.stringify(rig.host.head().domains.people), live);
});

test('the tie rows beside a person\'s relationship lines (also what a Refresh reads) keep the tag, whichever of her names the line uses', async () => {
    for (const written of [OLD, NEW]) {
        const records = { ...dossiers(), npc_girl: girl() };
        records.npc_oren.keyRelationships = [`${written} — a stray`];
        const s = await suite({ lines: true, records });
        await s.say([tie(OLD, '+rival'), '~ npc Oren | trust: up']);
        await s.say([line()]);
        const people = Object.values(s.host.head().domains.people.npcs);
        const rows = s.adapter.dossierMeters(people).npc_oren.notes.ties;
        assert.deepEqual(rows.map(row => [row.name, row.tags]), [[written, ['rival']]], written);
    }
});
