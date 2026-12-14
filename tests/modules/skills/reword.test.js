// The `~ skill` line on the real host: a skill renamed or reworded because the reader's message asks; rank, practice and id stay; refused unasked; swipes,
// deletes, Re-read and rebuild agree.
import test from 'node:test';
import assert from 'node:assert/strict';
import { asksReword } from '../../../modules/skills/reword-line.js';
import { begin, reply } from './host-setup.js';

const list = host => host.sdk.query('skills.list', {}).map(row => [row.name, row.rankName, row.progress, row.description]);
const id = host => host.sdk.query('skills.list', {})[0].id;
const problems = host => host.turn.problems().map(item => item.message).join(' ');
const ASK = '(OOC: rename Archery to Still Hand: he closes his hand on the flame)';
const LINE = '~ skill Archery | name: Still Hand | desc: closes his bare hand on a weaker soul';

test('asked for in the message, the skill takes its new name and words and keeps the rest', async t => {
    const { host, live } = await begin(t);
    const was = id(host);
    await host.send('I practise.', reply('You shoot.', '~ practice Archery — a long shot | gain: 2'));
    const [, rank, progress] = list(host)[0];
    assert.ok(progress > 0);
    await host.send(ASK, reply('Done.', LINE));
    assert.deepEqual(list(host), [['Still Hand', rank, progress, 'closes his bare hand on a weaker soul']]);
    assert.equal(id(host), was);
    live('renamed');
    assert.match(host.sdk.receipts().at(-1).receipt.summary, /Archery is now Still Hand/);
    await host.send('Go on.', reply('You reach.', '~ practice Still Hand — held it | gain: 1'));
    assert.ok(list(host)[0][2] > progress);
    live('practised under the new name');
    // (the practice before the rename goes with its reply, the rename stays)
    await host.st.deleteMessage(3);
    live('middle delete');
    assert.equal(list(host)[0][0], 'Still Hand');
});

test('a swipe without the line gives the old name back; a swipe back and a Re-read rename it again', async t => {
    const { host, live } = await begin(t);
    await host.send(ASK, reply('Done.', LINE));
    await host.swipe('He nods.');
    assert.equal(list(host)[0][0], 'Archery');
    live('swiped');
    await host.st.swipeTo(host.ctx.chat.length - 1, 0);
    assert.equal(list(host)[0][0], 'Still Hand');
    assert.equal((await host.sdk.reread(host.ctx.chat.length - 1)).ok, true);
    assert.equal(list(host)[0][0], 'Still Hand');
    live('Re-read');
});

test('nobody asked: the skill stays, and the reason is said', async t => {
    const { host } = await begin(t);
    await host.send('I draw and use Archery on him.', reply('The arrow flies.', LINE));
    assert.deepEqual(list(host).map(row => row[0]), ['Archery']);
    assert.match(problems(host), /did not ask to change it/);
});

test('a name another skill has is refused; a skill not there is not made; a line with neither is refused', async t => {
    const { host } = await begin(t);
    await host.sdk.command('skills.apply', { write: 'wr_second01', skills: [{ name: 'Soul Sight' }] }, { cause: 'ui' });
    await host.send('(OOC: rename Archery to Soul Sight)', reply('Done.', '~ skill Archery | name: Soul Sight'));
    assert.match(problems(host), /already has Soul Sight/);
    await host.send('(OOC: rename Sailing to Rowing)', reply('Done.', '~ skill Sailing | name: Rowing'));
    assert.match(problems(host), /no skill called Sailing/);
    await host.send('(OOC: change Archery)', reply('Done.', '~ skill Archery'));
    assert.deepEqual(list(host).map(row => row[0]).sort(), ['Archery', 'Soul Sight']);
});

test('words alone are changed when asked, and the case of a name', async t => {
    const { host } = await begin(t);
    await host.send('OOC: update the description of archery, he shoots by ear', reply('Done.', '~ skill archery | desc: shoots by ear'));
    assert.deepEqual([list(host)[0][0], list(host)[0][3]], ['Archery', 'shoots by ear']);
    await host.send('OOC: rename Archery to ARCHERY', reply('Done.', '~ skill Archery | name: ARCHERY'));
    assert.equal(list(host)[0][0], 'ARCHERY');
});

test('what counts as asking', () => {
    const mori = { name: 'Mori', next: 'Soul Grasp' };
    for (const said of ['OOC: Mori is Soul Grasp from now on', '(rename Mori)', 'Can you change "Mori" please?', 'MORI should be called something else', 'ooc update Mori: needs a hand']) assert.equal(asksReword(said, mori), true, said);
    for (const said of ['', undefined, 'I use Mori.', 'I rename my dog.', 'Memento Moria is renamed', 'Soul Grasp!']) assert.equal(asksReword(said, mori), false, String(said));
    assert.equal(asksReword('Le Mori devient Poigne d’âme', { name: 'Mori', next: "Poigne d'âme" }), true, 'any language, when the new name is given');
});
