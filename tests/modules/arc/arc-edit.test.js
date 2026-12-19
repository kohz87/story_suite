// The running arc edited as its plan text (owner, 14 Dec: Edit opened empty): it opens with the arc in it; a line changed, cleared, added, renamed or deleted is written and
// nothing else is; a line or date that cannot be read refuses the whole edit; replay equals live.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createFakeModel, createHost } from '../../../testkit/index.js';
import { reload, clone } from '../../core/helpers/timeline.js';
import { createModule } from '../../../modules/director/module.js';

const said = (text, lines = []) => (lines.length ? `${text}\n<Changes>\n${lines.join('\n')}\n</Changes>` : text);
const PLAN = ['ARC: The Drowned Bell — the old bell rings', 'BEAT: Bell Rings — it tolls | on: June 5, 1200 | place: Harbour', 'BEAT: Diver Missing — gone | after: Bell Rings',
    'AGENDA: Mira — wants the bell | now: asking about', 'CLOCK: Tide — high water | due: June 9, 1200', 'SECRET: Bell Curse — ashes'].join('\n');
const module = () => createModule();

async function setUp(t) {
    t.mock.method(console, 'warn', () => {});
    const host = await createHost({ callModel: createFakeModel([]), modules: [module()] });
    t.after(() => host.close());
    await host.send('Hello.', said('The harbour.', ['~ time June 3, 1200, 08:00 am', '+ hook Old Debt — Mira owes the guild']));
    assert.equal((await host.sdk.command('director.arc.accept', { plan: PLAN })).ok, true);
    return host;
}
const textOf = host => host.sdk.query('director.arc.text');
async function change(host, fn) {
    const { arc, text } = textOf(host);
    return host.sdk.command('director.arc.edit', { arc, from: text, plan: fn(text) });
}
const threads = host => host.head().domains.director.threads;
const named = (host, key) => Object.values(threads(host)).find(thread => thread.key === key);
async function same(t, host, label) {
    const picture = from => JSON.stringify([from.head().domains.arc, from.head().domains.director]);
    const live = picture(host);
    host.store.rebuild();
    assert.equal(picture(host), live, `${label}: a rebuild equals live`);
    const cold = await reload(createHost, { chat: clone(host.ctx.chat), metadata: clone(host.ctx.chatMetadata) }, [module()], {});
    t.after(() => cold.close());
    assert.equal(picture(cold), live, `${label}: a reload equals live`);
}

test('it opens with the whole arc; saved as it is, no thread changes', async t => {
    const host = await setUp(t);
    const { text } = textOf(host);
    assert.deepEqual(text.split('\n').map(line => line.split(' — ')[0]), ['ARC: The Drowned Bell', 'BEAT: Bell Rings', 'BEAT: Diver Missing', 'AGENDA: Mira', 'CLOCK: Tide', 'SECRET: Bell Curse']);
    assert.match(text, /BEAT: Bell Rings — it tolls \| on: June 5 \| place: Harbour/);
    const before = JSON.stringify(threads(host));
    assert.equal((await change(host, each => each)).ok, true);
    assert.equal(JSON.stringify(threads(host)), before);
});

test('a line changed, a part cleared, a new date, a line added, one renamed, one deleted, the arc renamed', async t => {
    const host = await setUp(t);
    const ids = { bell: named(host, 'Bell Rings').id, count: Object.keys(threads(host)).length };
    const done = await change(host, text => text.replace('ARC: The Drowned Bell — the old bell rings', 'ARC: The Bell Below — something answers it')
        .replace(/it tolls \| on: [^|]*\| place: Harbour/, 'it tolls twice | on: in 4 days').replace('BEAT: Bell Rings', 'BEAT: Bell Rings').replace('AGENDA: Mira', 'AGENDA: Mira Vane')
        .replace(/\nSECRET: .*/, '') + '\nHOOK: Salt Cart — who sent it');
    assert.equal(done.ok, true, done.message);
    const bell = named(host, 'Bell Rings');
    assert.deepEqual([bell.id, bell.summary, bell.fields.place, /June 7/.test(bell.fields.on)], [ids.bell, 'it tolls twice', undefined, true]);
    assert.deepEqual([named(host, 'Mira'), named(host, 'Mira Vane').fields.now, named(host, 'Bell Curse')], [undefined, 'asking about', undefined]);
    assert.equal(named(host, 'Salt Cart').track.arc, textOf(host).arc);
    assert.equal(Object.keys(threads(host)).length, ids.count, 'one gone, one added, the rest are the same threads');
    assert.equal(named(host, 'Old Debt').summary, 'Mira owes the guild', 'a thread outside the arc is left alone');
    assert.equal(host.sdk.query('director.arcs')[0].key, 'The Bell Below');
    await same(t, host, 'edited');
    // (a second edit of the same line is no different from the first)
    assert.equal((await change(host, text => text.replace('it tolls twice', 'it tolls all night'))).ok, true);
    assert.equal(named(host, 'Bell Rings').summary, 'it tolls all night');
    await same(t, host, 'edited again');
});

test('a beat renamed is followed by the beat that comes after it', async t => {
    const host = await setUp(t);
    assert.equal((await change(host, text => text.replace('BEAT: Bell Rings', 'BEAT: The First Toll'))).ok, true);
    assert.equal(named(host, 'Diver Missing').fields.after, 'The First Toll');
    await same(t, host, 'renamed');
});

test('what cannot be read refuses the whole edit and changes nothing', async t => {
    const host = await setUp(t);
    const before = JSON.stringify([host.head().domains.arc, threads(host)]);
    const refused = async (fn, why) => {
        const answer = await change(host, fn);
        assert.equal(answer.ok, false);
        assert.match(answer.message, why);
        assert.equal(JSON.stringify([host.head().domains.arc, threads(host)]), before);
    };
    await refused(text => text.replace(/^ARC: .*\n/, ''), /no ARC line/);
    await refused(text => `${text}\njust some words`, /has no label/);
    await refused(text => text.replace(/on: June 5 /, 'on: the day of frogs '), /is not a date still to come/);
    await refused(text => text.replace('CLOCK: Tide', 'HOOK: Tide').replace(/ \| due: .*/, ''), /"Tide" is a clock/);
    await refused(text => `${text}\nHOOK: Bell Rings — again`, /twice/);
});

test('a beat already played is not listed; after the arc ends there is nothing to edit', async t => {
    const host = await setUp(t);
    await host.send('I listen.', said('It tolls.', ['- beat Bell Rings — it tolled']));
    assert.doesNotMatch(textOf(host).text, /Bell Rings —/);
    const { arc, text } = textOf(host);
    assert.equal((await host.sdk.command('director.arc.end', {})).ok, true);
    assert.equal(textOf(host), null);
    assert.equal((await host.sdk.command('director.arc.edit', { arc, from: text, plan: text })).ok, false);
});

test('a name the story already follows is refused; a hook the arc took up is let go of, not deleted', async t => {
    const host = await setUp(t);
    const refused = await change(host, text => `${text}\nBEAT: Old Debt — she pays`);
    assert.equal(refused.ok, false);
    assert.match(refused.message, /already the name of a hook the story follows/);
    const { arc } = textOf(host);
    assert.equal((await host.sdk.command('director.arc.update', { arc, line: 'HOOK: Old Debt — Mira owes the guild a ship' })).ok, true);
    assert.equal((await change(host, text => text.replace('HOOK: Old Debt', 'HOOK: The Guild Debt'))).ok, true);
    assert.match(textOf(host).text, /The Guild Debt/);
    assert.equal((await change(host, text => text.replace(/\nHOOK: The Guild Debt.*/, ''))).ok, true);
    assert.doesNotMatch(textOf(host).text, /Guild Debt/);
    assert.equal(named(host, 'The Guild Debt').status, 'active');
    await same(t, host, 'let go');
});
