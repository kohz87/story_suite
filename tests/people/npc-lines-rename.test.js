import test from 'node:test';
import assert from 'node:assert/strict';
import { suite, dossiers } from './helpers/pacing-suite.js';
import { peopleRig, record as rigRecord } from './helpers/people-rig.js';
import { selectDossier } from '../../ui/select/dossier.js';
import { selectPeople } from '../../ui/select/people.js';
import { selectParty } from '../../ui/select/party.js';
import { partyRenamed } from '../../ui/select/party-renamed.js';
import { readRecord } from '../../core/persist.js';
import { buildLinesRules } from '../../modules/people/core/core-prompts-lines-parts/rules.js';
import { castLinkTargets, normalizeCast } from '../../modules/people/dossier/cast-dossier.js';
import { dossierFor } from '../../modules/people/dossier/cast-dossier-parts/dossier-lookup.js';
import { person } from './cast-dossier.helpers.js';

// `~ npc Old | name: New` (lines mode, a reply with the `npcRename` rule mark): the new name becomes the dossier's name, the old one stays as another name.
const OLD = 'frost-dragon girl';
const NEW = 'Rime';
const blank = () => ({ trust: 0, affection: 0, desire: 0, tension: 0 });
const girl = (extra = {}) => ({ id: 'npc_girl', name: OLD, aliases: [], present: true, memories: [], memoryStamps: {}, relationship: blank(), fieldChangeMessages: {}, ...extra });
const records = (extra = {}) => ({ ...dossiers(), npc_girl: girl(extra) });
const make = (extra = {}, options = {}) => suite({ lines: true, records: records(extra), ...options });
const her = s => s.host.head().domains.people.npcs.npc_girl;
const bonds = s => s.host.head().domains.people.bonds.npcs;
const problems = s => JSON.stringify(s.host.head().domains.people.bonds.problems);
const snap = s => JSON.stringify(s.host.head().domains.people);
const same = (s, why) => { const live = snap(s); s.host.store.rebuild(); assert.equal(snap(s), live, why); };
const reread = async (s, at) => assert.equal((await s.host.sdk.reread(at)).ok, true);
const line = (next = NEW, who = OLD) => `~ npc ${who} | name: ${next}`;
const told = s => s.host.store.receipts().map(item => item.receipt.summary).join('\n');

test('the rename makes the new name hers, keeps the old one once as another name, keeps everything else and says so', async () => {
    const s = await make({ aliases: ['the foundling'], role: 'a foundling', goal: 'Find her mother.', castFrom: { key: 'p:girl', pack: 'p', id: 'girl' } });
    await s.say([`~ npc ${OLD} | trust: up`]);
    const meters = structuredClone(bonds(s).npc_girl.meters);
    const at = await s.say([line()]);
    assert.equal(her(s).name, NEW);
    assert.deepEqual(her(s).aliases, ['the foundling', OLD]);
    assert.equal(her(s).role, 'a foundling');
    assert.equal(her(s).goal, 'Find her mother.');
    assert.deepEqual(her(s).castFrom, { key: 'p:girl', pack: 'p', id: 'girl' }, 'a pack person keeps castFrom');
    assert.equal(bonds(s).npc_girl.name, NEW);
    assert.deepEqual(bonds(s).npc_girl.meters, meters);
    assert.equal(her(s).fieldChangeMessages.name, at);
    assert.equal(her(s).fieldChangeMessages.aliases, at);
    assert.match(told(s), /frost-dragon girl: now called Rime/);
    assert.equal(selectDossier({ dossier: her(s) }).name, NEW);
    assert.equal(s.host.sdk.query('people.list', {}).find(row => row.id === 'npc_girl').name, NEW);
    same(s, 'replay equals live');
});

test('either name finds her afterwards, also later in the same reply; no second dossier or entry is made', async () => {
    const s = await make();
    await s.say([line(), `~ npc ${OLD} | trust: up`, `~ npc ${NEW} | goal: learn to fly`]);
    await s.say([`~ npc ${OLD} | affection: up`]);
    await s.say([`+ npc ${OLD} | a child | pale hair`, `+ npc ${NEW} | a child | pale hair`]);
    assert.equal(her(s).goal, 'learn to fly');
    assert.equal(bonds(s).npc_girl.meters.trust, 1);
    assert.equal(bonds(s).npc_girl.meters.affection, 1);
    assert.equal(bonds(s).npc_girl.name, NEW);
    assert.deepEqual(Object.keys(s.host.head().domains.people.npcs).sort(), ['npc_girl', 'npc_oren', 'npc_temiwa']);
    for (const name of [OLD, NEW]) assert.equal(s.npc(name).meters.trust, 1, name);
    assert.equal(s.host.sdk.query('people.dossier', { name: OLD }).id, 'npc_girl');
    same(s, 'replay equals live');
});

test('refused with a Problem: another listed person\'s name or alias, the player or the played character, nothing, the same name; the line\'s other labels apply', async () => {
    const s = await make({}, { players: ['Astra', 'The Narrator'] });
    s.delta.records.npc_oren.aliases = [];
    for (const [next, why] of [['Oren', /name: Oren is already Oren/], ['sister temiwa', /is already Sister Temiwa/], ['Astra', /player or the character you play/], ['the narrator', /player or the character you play/],
        ['{{user}}', /player or the character you play/], ['', /says nothing/], ['unknown', /says nothing/], [OLD, /already their name/], ['Frost-Dragon Girl', /already their name/]]) {
        await s.say([`${line(next)} | trust: up | impact: meaningful`]);
        assert.equal(her(s).name, OLD, `"${next}"`);
        assert.deepEqual(her(s).aliases, [], `"${next}"`);
        assert.match(problems(s), why, `"${next}"`);
    }
    assert.ok(bonds(s).npc_girl.meters.trust > 0);
    const full = await make({ aliases: ['a1', 'a2', 'a3', 'a4', 'a5', 'a6', 'a7', 'a8'] });
    await full.say([line()]);
    assert.equal(her(full).name, OLD);
    assert.match(problems(full), /the old name could not be kept/);
    const locked = await make({ manualProfileFields: ['name'] });
    await locked.say([line()]);
    assert.equal(her(locked).name, OLD);
    assert.match(problems(locked), /name is locked by you/);
});

test('a name that is already one of her other names becomes the name; with aka on the same line both old and other names are kept', async () => {
    const s = await make({ aliases: [NEW] });
    await s.say([`${line()} | aka: Little Frost`]);
    assert.equal(her(s).name, NEW);
    assert.deepEqual([...her(s).aliases].sort(), ['Little Frost', OLD].sort());
    same(s, 'replay equals live');
});

test('another person\'s tie to the old name is hers under the new one too, so it can be added to and taken away by the new name', async () => {
    const s = await make();
    await s.say([`~ tie Oren | with: ${OLD} | tag: +friend`]);
    await s.say([line()]);
    await s.say([`~ tie Oren | with: ${NEW} | tag: +ally`]);
    assert.deepEqual(s.host.sdk.query('people.dossier', { name: 'Oren' }).keyRelationships, [`${NEW} — friend, ally`]);
    await s.say([`~ tie Oren | with: ${NEW} | tag: -friend`]);
    assert.deepEqual(s.host.sdk.query('people.dossier', { name: 'Oren' }).keyRelationships, [`${NEW} — ally`]);
    same(s, 'replay equals live');
});

test('lines mode off, or a Re-read of a reply without the npcRename mark: name is an unknown label; with the mark a Re-read equals live', async () => {
    const off = await make({}, { lines: false });
    await off.say([`${line()} | trust: up`]);
    assert.equal(her(off).name, OLD);
    assert.match(problems(off), /\\"name\\" is not a meter/);
    const s = await make();
    const at = await s.say([`${line()} | trust: up`]);
    const live = snap(s);
    await reread(s, at);
    assert.equal(snap(s), live, 'with the mark');
    const record = readRecord(s.host.ctx.chat[at]);
    record.rules.splice(record.rules.indexOf('npcRename'), 1);
    await reread(s, at);
    assert.equal(her(s).name, OLD);
    assert.equal(bonds(s).npc_girl.name, OLD);
    assert.match(problems(s), /\\"name\\" is not a meter/);
    same(s, 'unmarked Re-read replay equals live');
});

test('swipe, swipe back, a middle delete of the rename reply (the old name is back) and a reload equal live', async () => {
    const s = await make();
    await s.say([`~ npc ${OLD} | trust: up`]);
    const second = await s.say([line()]);
    const renamedSnap = snap(s);
    await s.swipe([]);
    assert.equal(her(s).name, OLD);
    assert.equal(bonds(s).npc_girl.name, OLD);
    same(s, 'swipe');
    await s.host.st.swipeTo(second, 0);
    assert.equal(snap(s), renamedSnap, 'swipe back');
    await s.say([`~ npc ${NEW} | goal: fly`]);
    await s.say([`~ npc ${NEW} | trust: up`]);
    await s.host.st.deleteMessage(second);
    await s.host.st.deleteMessage(second - 1);
    assert.equal(her(s).name, OLD, 'the rename reply is gone: the old name is back');
    assert.deepEqual(her(s).aliases, []);
    assert.equal(bonds(s).npc_girl.name, OLD);
    same(s, 'middle delete');
    await s.host.turn.onChatChanged();
    same(s, 'reload');
});

test('NPC State\'s own cache takes the rename: its next change and a reload keep the new name', async t => {
    const rig = await peopleRig(t, { linesMode: true });
    await rig.reply('A child on the ice.', state => { state.npcs.push(rigRecord('girl', { name: OLD })); });
    await rig.host.send('Name her.', `She is yours.\n\n<Changes>\n${line()}\n</Changes>`);
    assert.equal(await rig.settle(), true);
    const live = () => rig.live.state.npcs.find(npc => npc.id === 'npc_girl');
    assert.equal(live().name, NEW);
    // (portraits and chatter find a person through NPC State's own queries, by whichever name they are given)
    for (const name of [OLD, NEW]) assert.equal(rig.host.sdk.query('npc.dossier', { name })?.name, NEW, name);
    await rig.reply('On we go.', state => { state.npcs.find(npc => npc.id === 'npc_girl').role = 'a foundling'; });
    assert.equal(rig.host.head().domains.people.npcs.npc_girl.name, NEW);
    assert.equal(rig.host.head().domains.people.npcs.npc_girl.role, 'a foundling');
    assert.ok(rig.host.head().domains.people.npcs.npc_girl.aliases.includes(OLD));
    const again = await rig.reload();
    assert.equal(await again.settle(), true);
    assert.equal(again.host.head().domains.people.npcs.npc_girl.name, NEW);
});

test('the cast sync neither remakes nor relinks a renamed pack person', () => {
    const met = normalizeCast([person({ name: OLD, aliases: [], key: 'p:girl', id: 'girl' })]);
    const dossier = girl({ name: NEW, aliases: [OLD], castFrom: { key: 'p:girl', pack: 'p', id: 'girl' } });
    const other = girl({ id: 'npc_other', name: 'Wren', aliases: [] });
    assert.equal(dossierFor([other, dossier], met[0]), dossier);
    assert.deepEqual(castLinkTargets([dossier, other], met), []);
});

test('the People and Party views show the new name; a companion whose Character block keeps the old one stays in the party', async () => {
    const s = await make();
    await s.say([line()]);
    const list = s.host.sdk.query('people.list', {});
    const party = [{ id: 'ac_girl', name: OLD }];
    const card = selectPeople({ list, party }).here.find(item => item.personId === 'npc_girl');
    assert.equal(card.name, NEW);
    assert.equal(card.inParty, true);
    assert.equal(selectDossier({ dossier: her(s), party }).inParty, true);
    const read = (name, args) => s.host.sdk.query(name, args);
    assert.deepEqual(partyRenamed(read, party), { ac_girl: NEW });
    const member = selectParty({ actors: party, renamed: partyRenamed(read, party) }).members[0];
    assert.deepEqual([member.name, member.shownName], [OLD, NEW]);
    const nicknamed = await make({ aliases: ['Frosty'] });
    assert.deepEqual(partyRenamed((name, args) => nicknamed.host.sdk.query(name, args), [{ id: 'ac_x', name: 'Frosty' }]), {}, 'a nickname is no rename');
});

test('the owner-approved sentence closes the other-names rule', () => {
    const sentence = 'When a person takes or is given a new name to go by (named, renamed, a true name revealed), write ~ npc Old name | name: New name once instead: the new name becomes their name and the old one stays as another name.';
    for (const options of [{}, { moodWord: true, levelOn: true }]) assert.ok(buildLinesRules(options).split('\n').some(row => row.startsWith('Other names:') && row.endsWith(sentence)));
});

test('a middle delete of the rename reply keeps what a later reply wrote, another name of hers included', async () => {
    const s = await make({ aliases: ['the foundling'] });
    const at = await s.say([line()]);
    await s.say([`~ npc ${NEW} | aka: Little Frost | goal: fly | trust: up`]);
    await s.host.st.deleteMessage(at);
    await s.host.st.deleteMessage(at - 1);
    assert.equal(her(s).name, OLD);
    assert.deepEqual(her(s).aliases, ['the foundling', 'Little Frost']);
    assert.equal(her(s).goal, 'fly');
    assert.equal(bonds(s).npc_girl.name, OLD);
    assert.equal(bonds(s).npc_girl.meters.trust, 1);
    same(s, 'replay equals live');
});
