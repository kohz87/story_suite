// The death check after a reply (owner, 16 Dec: "both"), on the suite host with NPC State and a scripted model: a reply that shows a
// tracked person dead with no died line gets one written by the check, stored on that reply (swipe, delete, Re-read, rebuild agree and never
// ask again); "alive" writes nothing; "unsure", a failed call or the check switched off leave a People-page question instead.
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadSuite, suiteHost } from '../break/helpers/suite.js';
import { ASKS_KEY } from '../../../modules/people/death-check/asks.js';
import { readRecord } from '../../../core/persist.js';
import { FEATURE_DEATH_CHECK } from '../../../modules/people/meters/npc-meters-config-parts/feature-ids-more.js';

const loaded = await loadSuite();
const options = loaded.skip ? { skip: loaded.skip } : {};
// The check runs after the reply is captured, without being awaited by the send.
const settle = () => new Promise(resolve => setTimeout(resolve, 80));

async function begin(t, answers = []) {
    const asked = [];
    const host = await suiteHost(loaded, { linesMode: () => true, callModel: async prompt => {
        asked.push(String(prompt));
        const next = answers.shift();
        if (next instanceof Error) throw next;
        return next ?? '';
    } });
    t.after(() => host.close());
    host.ctx.name1 = 'Rav';
    await host.send('Hello.', host.reply('Two travellers stop.', ['+ npc Kester | tanner | stocky, grizzled', '+ npc Wat | cooper | pale, young']));
    await settle();
    // (a reply always carries a block here: one with none is left to the repair, and the check skips it)
    const say = async (story, lines = ['~ weather drizzle']) => { await host.send('And then?', host.reply(story, lines)); await settle(); return host.ctx.chat.length - 1; };
    return { host, asked, say };
}
const row = (host, name) => (host.q('people.list', {}) ?? []).find(item => item.name === name);
const dead = (host, name) => row(host, name)?.lifeState === 'deceased';
const asks = host => (host.ctx.chatMetadata?.[ASKS_KEY] ?? []).map(item => item.name);
async function agree(host, label) {
    const before = JSON.stringify(host.head());
    host.store.rebuild();
    assert.equal(JSON.stringify(host.head()), before, `${label}: rebuild == live`);
    const domains = JSON.stringify(host.head().domains);
    assert.equal((await host.sdk.reread(host.ctx.chat.length - 1)).ok, true);
    assert.equal(JSON.stringify(host.head().domains), domains, `${label}: Re-read == live`);
}

test('a death shown with no died line is written by the check on that reply; swipe, delete, Re-read and rebuild agree and never ask again', options, async t => {
    const { host, asked, say } = await begin(t, ['Kester: dead | how: found strangled behind the tannery']);
    const at = await say('At dawn Kester was found dead behind the tannery.', ['~ npc Wat | mood: shaken']);
    assert.equal(asked.length, 1, 'one call');
    assert.match(asked[0], /- Kester\n?/);
    assert.doesNotMatch(asked[0].split('People:')[1], /Wat/, 'a person the reply wrote a line for is not asked about');
    assert.equal(dead(host, 'Kester'), true);
    assert.match(row(host, 'Kester').lifeStateReason, /strangled behind the tannery/);
    assert.equal(dead(host, 'Wat'), false);
    assert.match(host.ctx.chat[at].mes, /<Changes-assist>\n~ npc Kester \| died \| how: found strangled behind the tannery \| read: check\n<\/Changes-assist>/);
    assert.deepEqual(asks(host), []);
    await agree(host, 'death');
    await host.swipe(host.reply('Kester waves from the tannery door.', ['~ weather drizzle']));
    await settle();
    assert.equal(dead(host, 'Kester'), false, 'the swipe has no death');
    await host.st.swipeTo(at, 0);
    assert.equal(dead(host, 'Kester'), true, 'swiping back brings the stored line back');
    await host.st.deleteMessage(at);
    assert.equal(dead(host, 'Kester'), false, 'a delete takes it away');
    assert.equal(asked.length, 1, 'no call after the first');
});

test('"alive" writes nothing and asks nothing; "unsure" and a failed call leave a People-page question', options, async t => {
    const { host, asked, say } = await begin(t, ['Kester: alive', 'Wat: unsure', new Error('the connection dropped')]);
    await say('Kester stood over the corpse of a wolf.');
    assert.equal(dead(host, 'Kester'), false);
    assert.deepEqual(asks(host), []);
    const at = await say('Wat was found cold in the river, or so the boy said.');
    assert.equal(dead(host, 'Wat'), false, 'unsure marks no one');
    assert.deepEqual(asks(host), ['Wat']);
    const ask = host.ctx.chatMetadata[ASKS_KEY][0];
    assert.equal(ask.index, at);
    assert.equal(ask.sid, readRecord(host.ctx.chat[at])?.sid, 'the question names the reply it came from');
    assert.equal(typeof ask.sid, 'string');
    await say('Kester lay dead in the mud.');
    assert.equal(asked.length, 3);
    assert.deepEqual(asks(host), ['Wat', 'Kester'], 'a failed call asks about everyone flagged');
    assert.equal(dead(host, 'Kester'), false);
});

test('a written died line, a reply with nothing deadly and the switch off make no call; off, the flagged are asked about', options, async t => {
    const { host, asked, say } = await begin(t, []);
    await say('Kester fell and did not rise.', ['~ npc Kester | died | how: a fall from the tannery roof']);
    assert.equal(dead(host, 'Kester'), true);
    await say('Wat sang all evening.');
    assert.equal(asked.length, 0);
    host.features.set(FEATURE_DEATH_CHECK, false);
    await say('Wat was found dead in the well.');
    assert.equal(asked.length, 0, 'off: no model call');
    assert.equal(dead(host, 'Wat'), false);
    assert.deepEqual(asks(host), ['Wat']);
});

test('a death the check wrote that names the reader is never the reader\'s own kill for practice', options, async t => {
    const { host, say } = await begin(t, ['Kester: dead | how: Rav cut her down with Mori']);
    const made = await host.cmd('skills.apply', { write: 'wr_create01', skills: [{ name: 'Mori' }] }, { cause: 'ui' });
    assert.equal(made.ok, true, made.message);
    await say('Kester was slain at the gate.');
    assert.equal(dead(host, 'Kester'), true);
    assert.equal(host.q('skills.skill', { name: 'Mori' }).progress, 0, 'no practice from a check line');
});
