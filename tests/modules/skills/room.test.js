// The room a skill's description gives a container of its name (skills/room.js): each phrase, each rank, stray numbers, the clamp, and the last
// words that said a number, kept once the words say none (the reader's Edit, a story's reword with and without the rule mark, a merge).
import test from 'node:test';
import assert from 'node:assert/strict';
import { keptWords, roomOf, roomPhrase } from '../../../modules/skills/room.js';
import { validateSkills } from '../../../modules/skills/validate.js';
import { initialSkills } from '../../../modules/skills/state.js';
import { skillRow } from '../../../modules/skills/row.js';
import { begin, reply } from './host-setup.js';

const HOLLOW = 'Stores unattended nonliving matter by focused touch; 20 more per rank; time runs on inside';
const ranks = description => [0, 1, 2, 3, 4, 5, 6].map(rank => roomOf({ description }, rank));

test('each phrase at each rank', () => {
    assert.deepEqual(ranks(HOLLOW), [20, 40, 60, 80, 100, 120, 140]);
    assert.deepEqual(ranks('holds 50, 20 more per rank'), [50, 70, 90, 110, 130, 150, 170]);
    assert.deepEqual(ranks('Holds 100'), Array(7).fill(100));
    assert.deepEqual(ranks('holds 7 at first, 3 more per rank'), [7, 10, 13, 16, 19, 22, 25], 'any whole number');
});

test('the close plain forms', () => {
    for (const text of ['+20 per rank', '20 per rank', 'Holds 20 per rank', 'keeps things; +20 per rank', '20 more each rank', 'holds 20 more per rank', 'stores 20 more per rank', 'carries 20 per rank', 'room for 20 more per rank', 'opens a hall; can hold 20 more per rank', 'A void — 20 more per rank']) assert.deepEqual(roomPhrase(text), { per: 20 }, text);
    for (const text of ['hold 50', 'Can hold up to 50 small items.', 'holds 50 things; quiet', 'holds 50 at every rank']) assert.deepEqual(roomPhrase(text), { holds: 50 }, text);
    for (const text of ['holds 50 plus 20 per rank', 'holds 50 +20 per rank', 'holds 50 and 20 more per rank', 'Holds 50. 20 more per rank', 'holds 50,20 more per rank']) assert.deepEqual(roomPhrase(text), { holds: 50, per: 20 }, text);
    assert.deepEqual([roomPhrase('holds 1,000'), roomPhrase('holds 1,000 per rank'), roomPhrase('holds 200 per rank')], [{ holds: 1000 }, { per: 1000 }, { per: 200 }]);
});

test('no other number is room', () => {
    for (const text of ['', undefined, 'stores matter', '3 times a day', 'one breath per rank', 'holds 3 breaths', 'holds 3 breaths per rank', 'holds 3 times a day', 'heals 20 per rank', '20 more damage per rank',
        '2.5 more per rank', '2-20 more per rank', 'holds 0.5', 'holds 100%', 'cannot hold 50', 'threshold 50', 'withholds 50', 'holds 50; holds 60', '5 more per rank; 20 more per rank', '-20 per rank',
        'Heals 20 more per rank', 'heals 5 more per rank', 'Lasts 10 minutes, 5 more per rank', 'Lasts ten minutes; +5 per rank', 'Lasts 10 minutes. 5 more per rank', 'does not yet hold 50', 'can\u2019t yet hold 50', 'does not hold 20 more per rank', '2 - 20 more per rank']) assert.equal(roomPhrase(text), null, String(text));
});

test('at most 1000, however large the number', () => {
    assert.deepEqual([roomOf({ description: 'holds 99999999999999999999' }, 0), roomOf({ description: '400 more per rank' }, 6)], [1000, 1000]);
});

test('what a row keeps: the last words that said a number, and the first ones of an older row; the validator knows them', () => {
    assert.deepEqual(roomPhrase('holds 50 and heals 20 more per rank'), { holds: 50 }, 'the healing is no room');
    assert.deepEqual(keptWords(null, HOLLOW), { said: HOLLOW });
    assert.deepEqual(keptWords({ description: HOLLOW, said: HOLLOW }, 'a quiet place'), { said: HOLLOW });
    assert.deepEqual(keptWords({ description: HOLLOW }, 'a quiet place'), { first: HOLLOW }, 'a skill made before the words were kept');
    assert.deepEqual(keptWords({ description: HOLLOW }, 'holds 300'), { said: 'holds 300', first: HOLLOW });
    assert.deepEqual(keptWords({ description: 'quiet' }, 'quieter'), {});
    assert.equal(roomOf({ description: 'quiet', said: 'holds 50, 20 more per rank', first: 'holds 7' }, 2), 90);
    assert.equal(roomOf({ description: 'quiet', first: 'holds 7' }, 2), 7);
    assert.equal(roomOf({ description: 'holds 10', said: HOLLOW }, 2), 10, 'words that say one win');
    const slice = said => ({ ...initialSkills(), skills: { sk_hollow01: { ...skillRow({ id: 'sk_hollow01', name: 'Hollow' }), said } } });
    assert.deepEqual(validateSkills(slice(HOLLOW)), []);
    for (const bad of ['', 7, 'x'.repeat(121)]) assert.match(validateSkills(slice(bad)).join(), /said is text/);
});

const rooms = host => (host.sdk.query('skills.rooms', {}) ?? []).map(row => [row.name, row.skill, row.room]);
const apply = async (host, write, body) => { const done = await host.sdk.command('skills.apply', { write, ...body }, { cause: 'ui' }); assert.equal(done.ok, true, done.message); };
const idOf = (host, name) => host.sdk.query('skills.list', {}).find(row => row.name === name).id;

test('skills.rooms: by name and former name, at the rank held; the Edit and a merge keep the number', async t => {
    const { host, live } = await begin(t);
    assert.deepEqual(rooms(host), [], 'Archery says none');
    await apply(host, 'wr_hollow01', { skills: [{ name: 'Hollow', rank: 'Adept', description: HOLLOW }] });
    assert.deepEqual(rooms(host), [['Hollow', 'Hollow', 60]]);
    await apply(host, 'wr_hollow02', { skills: [{ id: idOf(host, 'Hollow'), name: 'Still Vault', description: 'a quiet place' }] });
    assert.deepEqual(rooms(host), [['Still Vault', 'Still Vault', 60], ['Hollow', 'Still Vault', 60]]);
    await apply(host, 'wr_hollow03', { merge: [{ from: idOf(host, 'Still Vault'), into: idOf(host, 'Archery') }] });
    assert.deepEqual(rooms(host).map(row => row[2]), [60, 60, 60], 'one skill now, Archery at Adept, with the number it took over');
    live('merged');
});

test('a story\'s reword that says no number keeps the last one; a new number is followed; an older reply keeps nothing', async t => {
    const { host, live } = await begin(t);
    await apply(host, 'wr_hollow01', { skills: [{ name: 'Hollow', rank: 'Apprentice', description: HOLLOW }] });
    const say = (words, line) => host.send(`(OOC: change the description of Hollow to: ${words})`, reply('Done.', line ?? `~ skill Hollow | desc: ${words}`));
    await say('a quiet place under the skin');
    assert.equal(host.sdk.query('skills.list', {}).find(row => row.name === 'Hollow').description, 'a quiet place under the skin');
    assert.deepEqual(rooms(host), [['Hollow', 'Hollow', 40]]);
    const at = host.ctx.chat.length - 1;
    assert.equal((await host.sdk.reread(at)).ok, true);
    assert.deepEqual(rooms(host), [['Hollow', 'Hollow', 40]]);
    live('dropped');
    await say('holds 30, 5 more per rank');
    assert.deepEqual(rooms(host), [['Hollow', 'Hollow', 35]]);
    await say('only a hush');
    assert.deepEqual(rooms(host), [['Hollow', 'Hollow', 35]]);
    live('dropped again');
    await host.st.deleteMessage(at);
    assert.deepEqual(rooms(host), [['Hollow', 'Hollow', 35]]);
    live('middle delete');

    const old = await begin(t);
    await apply(old.host, 'wr_hollow01', { skills: [{ name: 'Hollow', rank: 'Apprentice', description: HOLLOW }] });
    const { setRuleMarks } = old.host.store;
    old.host.store.setRuleMarks = (index, names) => { names.splice(names.indexOf('skillRoom'), 1); return setRuleMarks(index, names); };
    await old.host.send('(OOC: change the description of Hollow to: a quiet place)', reply('Done.', '~ skill Hollow | desc: a quiet place'));
    old.host.store.setRuleMarks = setRuleMarks;
    assert.deepEqual(rooms(old.host), []);
    assert.equal((await old.host.sdk.reread(old.host.ctx.chat.length - 1)).ok, true);
    assert.deepEqual(rooms(old.host), []);
    old.live('older');
});
