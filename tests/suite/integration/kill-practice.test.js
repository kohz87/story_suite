// A kill made with one of the reader's skills practises it (rule mark killPractice, owner, 12 Dec), on the suite host with NPC State: "died | how: Rav …
// with Mori" and no practice line gives a practice of gain 1, once a reply, the same on swipe, Re-read, rebuild and delete; an older reply gives none.
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadSuite, suiteHost } from '../break/helpers/suite.js';
import { unmarked } from '../../modules/skills/skills-pass-helpers.js';

const loaded = await loadSuite();
const options = loaded.skip ? { skip: loaded.skip } : {};

async function begin(t) {
    const host = await suiteHost(loaded, { linesMode: () => true });
    t.after(() => host.close());
    host.ctx.name1 = 'Rav';
    await host.send('Hello.', host.reply('Two travellers stop.', ['+ npc Kester | tanner | stocky, grizzled', '+ npc Wat | cooper | pale, young']));
    const made = await host.cmd('skills.apply', { write: 'wr_create01', skills: [{ name: 'Mori' }, { name: 'Stealth' }] }, { cause: 'ui' });
    assert.equal(made.ok, true, made.message);
    const points = name => host.q('skills.skill', { name }).progress;
    const agree = async label => {
        const before = JSON.stringify(host.head());
        host.store.rebuild();
        assert.equal(JSON.stringify(host.head()), before, `${label}: rebuild == live`);
        const domains = JSON.stringify(host.head().domains);
        assert.equal((await host.sdk.reread(host.ctx.chat.length - 1)).ok, true);
        assert.equal(JSON.stringify(host.head().domains), domains, `${label}: Re-read == live`);
    };
    return { host, points, agree };
}

const KILL = '~ npc Kester | died | how: Rav severed her guttering soul-flame from behind the barrow shaft with Mori.';

test('a kill with a skill and no practice line practises it once; a swipe and a delete take it back', options, async t => {
    const { host, points, agree } = await begin(t);
    await host.send('I end it.', host.reply('Her breath stops.', [KILL, "~ npc Wat | died | how: Mori, in Rav's hand."]));
    assert.deepEqual([points('Mori'), points('Stealth')], [10, 0], 'two kills in one reply are one practice');
    await agree('kill');
    await host.swipe(host.reply('She runs.', ['~ npc Kester | mood: afraid']));
    assert.equal(points('Mori'), 0);
    await agree('swiped');
    await host.send('I end it.', host.reply('Her breath stops.', [KILL]));
    assert.equal(points('Mori'), 10);
    await host.st.deleteMessage(host.ctx.chat.length - 1);
    assert.equal(points('Mori'), 0);
});

test('a practice line or a check of the same reply pays instead, and no problem is shown', options, async t => {
    const { host, points, agree } = await begin(t);
    await host.send('I end it.', host.reply('Her breath stops.', [KILL, '~ practice Mori — a clean cut | gain: 2']));
    assert.equal(points('Mori'), 20);
    assert.deepEqual(host.turn.problems().filter(item => !item.quiet && /Mori|skill|practi/iu.test(item.message)).map(item => item.message), []);
    await agree('practice line');
    await host.send('Now Wat.', host.reply('He falls.', ['? check Mori — the cut | dc: fair', '~ npc Wat | died | how: Rav cut him down with Mori.']));
    const [row] = host.q('checks.recent', {});
    assert.equal(points('Mori'), 20 + row.practice.gained);
    await agree('check');
});

test('a death that does not name the reader, and one already told, practise nothing', options, async t => {
    const { host, points } = await begin(t);
    await host.send('I watch.', host.reply('Wat strikes.', ['~ npc Kester | died | how: Wat stabbed her, shouting about Mori.']));
    assert.equal(points('Mori'), 0);
    await host.send('I look.', host.reply('She is dead.', [KILL]));
    assert.equal(points('Mori'), 0);
});

test('an older reply (no mark) practises nothing, live and on Re-read', options, async t => {
    const { host, points, agree } = await begin(t);
    const restore = unmarked(host, 'killPractice');
    await host.send('I end it.', host.reply('Her breath stops.', [KILL]));
    restore();
    assert.equal(points('Mori'), 0);
    await agree('older');
});

test('a Continue that writes the practice line, or a check, takes the place of the kill\'s own practice: live == Re-read', options, async t => {
    for (const [line, pays] of [['~ practice Mori — a clean cut | gain: 3', () => 30], ['~ practice Mori — a clean cut | gain: 1', () => 10], ['? check Mori — the cut | dc: fair', host => host.q('checks.recent', {})[0].practice.gained]]) {
        const { host, points, agree } = await begin(t);
        await host.send('I end it.', host.reply('Her breath stops.', [KILL]));
        assert.equal(points('Mori'), 10);
        await host.st.generate('continue', { reply: `\n\n<Changes>\n${line}\n</Changes>` });
        assert.equal(points('Mori'), pays(host), line);
        const before = points('Mori');
        host.store.rebuild();
        assert.equal(points('Mori'), before, `${line}: rebuild`);
        assert.equal((await host.sdk.reread(host.ctx.chat.length - 1)).ok, true);
        assert.equal(points('Mori'), before, `${line}: Re-read`);
    }
});

test('with Skills off a kill practises nothing; switched off later, a Re-read keeps the practice', options, async t => {
    const { host, points, agree } = await begin(t);
    await host.send('I end it.', host.reply('Her breath stops.', [KILL]));
    const on = () => host.head().domains.skills.skills;
    const total = () => Object.values(on()).find(row => row.name === 'Mori').points;
    host.features.set('skills.enabled', false);
    await agree('switched off');
    assert.equal(total(), 10);
    await host.send('Now Wat.', host.reply('He falls.', ['~ npc Wat | died | how: Rav cut him down with Mori.']));
    assert.equal(total(), 10);
});

test('a name with a title counts whole: "Lady Ann", not "Lady"', options, async t => {
    const { host, points } = await begin(t);
    host.ctx.name1 = 'Lady Ann';
    await host.send('I end it.', host.reply('Her breath stops.', ['~ npc Kester | died | how: A lady of the court cut her with Mori.']));
    assert.equal(points('Mori'), 0);
    await host.send('Now Wat.', host.reply('He falls.', ['~ npc Wat | died | how: Lady Ann’s Mori took him.']));
    assert.equal(points('Mori'), 10);
});

test('a name of one word counts as it is written: rav, J.R., 2B', options, async t => {
    for (const name of ['rav', 'J.R.', '2B']) {
        const { host, points } = await begin(t);
        host.ctx.name1 = name;
        await host.send('I end it.', host.reply('Her breath stops.', [`~ npc Kester | died | how: ${name} took her with Mori.`]));
        assert.equal(points('Mori'), 10, name);
    }
});

test('a name that is also a word counts only with its capital', options, async t => {
    const { host, points } = await begin(t);
    host.ctx.name1 = 'Rose';
    await host.send('I look.', host.reply('Her breath stops.', ['~ npc Kester | died | how: Wat cut her down with Mori as she rose.']));
    assert.equal(points('Mori'), 0);
    await host.send('Now Wat.', host.reply('He falls.', ['~ npc Wat | died | how: Rose took him with Mori.']));
    assert.equal(points('Mori'), 10);
});

test('a kill that passes a rank is taken back by what it gave (Apprentice 90 to Adept): live == Re-read', options, async t => {
    const { host } = await begin(t);
    const total = () => Object.values(host.head().domains.skills.skills).find(row => row.name === 'Mori').points;
    assert.equal((await host.cmd('skills.apply', { write: 'wr_edit0002', skills: [{ name: 'Mori', rank: 'Apprentice', progress: 90 }] }, { cause: 'ui' })).ok, true);
    await host.send('I end it.', host.reply('Her breath stops.', [KILL]));
    assert.equal(total(), 200);
    await host.st.generate('continue', { reply: '\n\n<Changes>\n~ practice Mori — a clean cut | gain: 2\n</Changes>' });
    assert.equal(total(), 210);
    assert.equal((await host.sdk.reread(host.ctx.chat.length - 1)).ok, true);
    assert.equal(total(), 210);
});
