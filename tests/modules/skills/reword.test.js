// The `~ skill` line on the real host: a skill renamed or reworded because the reader's message asks; rank, practice and id stay; refused unasked; swipes,
// deletes, Re-read and rebuild agree.
import test from 'node:test';
import assert from 'node:assert/strict';
import { rewordAsked } from '../../../modules/skills/reword-asked.js';
import { killSkills } from '../../../modules/skills/kill-practice.js';
import { namedSkills } from '../../../modules/skills/named-practice.js';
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

test('only the part asked for is taken: a rename leaves your description, a reword your name', async t => {
    const { host } = await begin(t);
    const edit = async description => assert.equal((await host.sdk.command('skills.apply', { write: `wr_edit${description.length.toString().padStart(4, '0')}`, skills: [{ id: id(host), description }] }, { cause: 'ui' })).ok, true);
    await edit('mine, word for word');
    await host.send('(OOC: rename Archery to Still Hand)', reply('Done.', '~ skill Archery | name: Still Hand | desc: a hand that never shakes'));
    assert.deepEqual([list(host)[0][0], list(host)[0][3]], ['Still Hand', 'mine, word for word']);
    assert.match(host.sdk.receipts().at(-1).receipt.summary, /did not ask to change the description/);
    await host.send('OOC: update the description of still hand, he shoots by ear', reply('Done.', '~ skill Still Hand | name: Earshot | desc: shoots by ear'));
    assert.deepEqual([list(host)[0][0], list(host)[0][3]], ['Still Hand', 'shoots by ear']);
    assert.match(host.sdk.receipts().at(-1).receipt.summary, /The description was: "mine, word for word"/, 'what was there can be put back');
    assert.equal(host.sdk.receipts().at(-1).receipt.data.v2 && host.sdk.receipts().at(-1).receipt.data.card.detail, 'The description was: "mine, word for word".', 'on the card');
    await host.send('OOC: rename Still Hand to STILL HAND', reply('Done.', '~ skill Still Hand | name: STILL HAND'));
    assert.equal(list(host)[0][0], 'STILL HAND');
});

test('the old name still means the skill: in the renaming reply, in later ones, in a check and after your own Edit; a skill that has the name now comes first', async t => {
    const { host, live } = await begin(t);
    const was = id(host);
    await host.send(ASK, reply('Done.', LINE, '? check Archery — a far mark | dc: normal', '~ practice Archery — held it | gain: 1'));
    await host.send('Again.', reply('You loose.', '? check Archery — a far mark | dc: normal'));
    await host.send('Again.', reply('You loose.', '~ practice archery — held it | gain: 1'));
    assert.deepEqual(list(host).map(row => row[0]), ['Still Hand'], 'no second skill');
    assert.equal(id(host), was);
    assert.doesNotMatch(problems(host), /no skill called/);
    live('old name');
    await host.sdk.command('skills.apply', { write: 'wr_edit9999', skills: [{ id: was, name: 'Quiet Hand' }] }, { cause: 'ui' });
    const before = list(host)[0][2];
    await host.send('Again.', reply('You loose.', '~ practice Still Hand — held it | gain: 1'));
    assert.ok(list(host)[0][2] > before, 'renamed under Edit');
    await host.send('I learn the bow anew.', reply('You learn.', '+ skill Archery | rank: Novice'));
    await host.send('Again.', reply('You loose.', '~ practice Archery — held it | gain: 1'));
    // (rule mark oneSkill: a + skill line by a name the skill had is refused, as one by its present name; the practice goes to the skill it was)
    assert.deepEqual(list(host).map(row => [row[0], row[2] > 0]), [['Quiet Hand', true]]);
    live('a + skill of the old name');
});

test('deleting the renaming reply leaves one skill, under its old name', async t => {
    const { host, live } = await begin(t);
    await host.send(ASK, reply('Done.', LINE));
    const at = host.ctx.chat.length - 1;
    await host.send('Again.', reply('You loose.', '? check Archery — a far mark | dc: normal'));
    await host.st.deleteMessage(at);
    live('deleted');
    assert.deepEqual(list(host).map(row => row[0]), ['Archery']);
});

test('what counts as asking, for the name and for the words', () => {
    const row = { name: 'Mori', description: 'cuts the soul' };
    const both = { next: 'Soul Grasp', description: 'closes his bare hand on a weaker soul' };
    const asked = (said, over = {}) => { const out = rewordAsked(said, { ...row, ...over }, both); return `${out.name ? 'name' : ''}${out.description ? ' words' : ''}`.trim(); };
    const said = {
        name: ['OOC: Mori is Soul Grasp from now on please', '(rename Mori)', '(OOC: rename Mori to Soul Grasp)', 'MORI is called Soul Grasp', 'ooc: give it a cooler name', 'ooc: yes, the second one', 'rename it to Soul Grasp',
            'Can you change the name of Mori to Soul Grasp?', '(OOC: Mori should be called Soul Grasp now)', "(OOC: rename Mori to Soul Grasp but don't change the description)", 'Can you change the name of Mori to something darker?',
            'Can you give Mori a cooler name?', '(OOC: change only the name of Mori, keep its description)', '(OOC: make Mori Soul Grasp instead)',
            '(OOC: rename Mori to Soul Grasp: he closes his bare hand on the flame)', "(OOC: I'd like Mori renamed to Soul Grasp from now on, that fits him better with the story.)", 'I close my hand on the weaker soul. (OOC: rename Mori to Soul Grasp)',
            '(OOC: rename Mori to Soul Grasp. The description stays the same.)', '(OOC: rename Mori to Soul Grasp, the description is fine as it is)', '(OOC: rename Mori to Soul Grasp, same description)', '(OOC: rename Mori to Soul Grasp, no need to touch the description)',
            '(OOC: rename Mori to Soul Grasp, do not alter my own description)', '(OOC: pick a name for Mori that fits its description)', '(OOC: rename Mori to Soul Grasp. Also, give me shorter descriptions of rooms)',
            '(OOC: give Mori a new name that fits the description)', '(OOC: Mori needs a new name to match the description)', '(OOC: find a better name for Mori, the description is great)', "(OOC: rename Mori to Soul Grasp, I'll update the description myself)",
            '(OOC: rename Mori to Soul Grasp, it matches the new description I wrote)', '(OOC: rename Mori to Soul Grasp, and please write more descriptive text)', "(OOC: let's call Mori Soul Grasp from here on, same skill with a new name)"],
        words: ['ooc: tweak Mori so it needs a hand', 'Please reword Mori', 'ooc: make Mori only work by touch', '(OOC: reword Mori)', '(OOC: reword the description of Mori, keep the name)', 'Please tweak Mori, it needs touch', "(ooc: describe Mori better, don't rename it)", "(OOC: fix Mori's description, name is fine)", '(OOC: the description of Mori should say it needs touch)'],
        'name words': ['(OOC: rename Mori to Soul Grasp and update the description)', '(OOC: rename Mori to Soul Grasp and reword it)', '(OOC: rename Mori to Soul Grasp, new description: he closes his hand on the flame)'],
        '': ['', undefined, 'I use Mori.', 'I use Mori instead of fighting.', 'I make him stop and call out.', 'I rename my dog.', 'Memento Moria is renamed', 'Soul Grasp!', 'She called while I kept Mori up.', '(OOC: do not rename Mori, do not reword it)', "(OOC: don't change the name or description of Mori)", '(OOC: what does Mori do again?)', '(OOC: what rank is Mori?)'],
    };
    for (const [want, messages] of Object.entries(said)) for (const message of messages) assert.equal(asked(message), want, String(message));
    assert.equal(asked('(OOC: rename Mori to Soul Grasp)', { description: '' }), 'name words', 'no words yet: it may be given some');
    assert.equal(rewordAsked('影歩を闇渡りに変えて', { name: '影歩', description: 'x' }, { next: '闇渡り' }).name, true, 'written without spaces');
    assert.equal(rewordAsked('rename shadowstep to Veil', { name: 'Shadow Step', description: 'x' }, { next: 'Veil' }).name, true);
});

test('a kill or a name in backticks under an old name counts for the skill, unless another has that name now', () => {
    const rows = [{ id: 'a', name: 'Still Hand', was: ['Archery'] }, { id: 'b', name: 'Sight', was: ['Eyes'] }];
    const kill = how => [{ data: { died: true, byYou: how } }];
    assert.deepEqual(killSkills(kill('slain by You with Archery'), rows), ['a']);
    assert.deepEqual(killSkills(kill('slain by You with Archery'), [...rows, { id: 'c', name: 'Archery' }]), ['c']);
    assert.deepEqual(namedSkills('He used `Eyes` and `Still Hand`.', rows, true), ['a', 'b']);
});

test('a companion\'s skill is not renamed this way, nor yours in its place', async t => {
    const { host } = await begin(t);
    await host.send('(OOC: rename Sai\'s Archery to Still Hand)', reply('Done.', `${LINE} | who: Sai`));
    assert.equal(list(host)[0][0], 'Archery');
});
