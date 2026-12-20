// Which world events are worth a request (modules/director/ready/events.js), what proves one was told (news-words.js), and the marks as stored.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHost } from '../../../testkit/index.js';
import { createModule, PARTS } from '../../../modules/director/module.js';
import { goneMarks, newsPossible, newsToAsk } from '../../../modules/director/ready/events.js';
import { dullWords, proofWords, quoteProves } from '../../../modules/director/ready/news-words.js';
import { readyDomain } from '../../../modules/director/ready/domain.js';

const DAY = 1440;
const NOW = 100 * DAY + 600;
const heard = (id, extra = {}) => ({
    id, name: 'The Lantern bridge falls · June 3, 1200', summary: 'The Lantern bridge falls into the gorge.', state: 'ongoing', place: 'Highmark', by: `event:world.${id}`,
    since: NOW - 2 * DAY, updated: NOW - 2 * DAY, arrivesAt: NOW - DAY, days: 1, via: 'route', tag: 'fact', news: 'fired', ...extra,
});
const OREN = { name: 'Oren', names: ['Oren', 'Brother Oren'], home: 'a cell in Stonewick' };
const ids = (list, extra = {}) => newsToAsk({ heard: list, now: NOW, people: [OREN], ...extra }).map(item => item.id);

test('news: rumour, refused, far and 15-day-old events left out', () => {
    assert.deepEqual(ids([heard('ok')]), ['ok']);
    assert.deepEqual(ids([heard('rumour', { tag: 'rumour' }), heard('waiting', { judge: 'pending' }), heard('story', { by: undefined }), heard('legacy', { by: 'event:pack.x' }), heard('far', { days: 4 }), heard('old', { arrivesAt: NOW - 14 * DAY - 1 })]), []);
    assert.deepEqual(ids([heard('edge', { arrivesAt: NOW - 14 * DAY })]), ['edge']);
    assert.deepEqual(ids([heard('told'), heard('dropped')], { marks: { told: { s: 'told', turn: 1 }, dropped: { s: 'dropped', turn: 2 } } }), []);
    assert.deepEqual(ids([heard('a')], { now: null }), [], 'no clock, no age');
    assert.deepEqual(ids([heard('ended', { arrivesAt: NOW - 30 * DAY, news: 'ended', endsAt: NOW - DAY, state: 'resolved' })]), ['ended'], 'an end is as old as its own news');
});

test('news: far away still counts when it names someone present or happened at their home', () => {
    const named = heard('named', { days: 9, summary: 'Brother Oren is named in the old prior\'s will.' });
    assert.deepEqual(ids([named, heard('home', { days: 9, place: 'Stonewick' }), heard('other', { days: 9 })]), ['named', 'home']);
    assert.deepEqual(ids([named, heard('home', { days: 9, place: 'Stonewick' })], { people: [] }), []);
});

test('news: an event naming someone present comes first, after what happened here today; then the newest', () => {
    const list = [heard('near'), heard('newer', { arrivesAt: NOW - 60 }), heard('named', { summary: 'Oren\'s old bridge falls.', arrivesAt: NOW - 5 * DAY }), heard('here', { days: 0, via: 'tier', since: 100 * DAY, arrivesAt: 100 * DAY })];
    assert.deepEqual(ids(list), ['here', 'named', 'newer', 'near']);
    const [here, named] = newsToAsk({ heard: list, now: NOW, people: [OREN] });
    assert.deepEqual([here.today, here.teller, named.today, named.teller], [true, '', false, 'Oren']);
    assert.equal(ids([heard('b'), heard('a')]).join(), 'a,b');
});

test('news: an end not heard here yet is not given away by the summary it was written over', () => {
    const [item] = newsToAsk({ heard: [heard('x', { summary: 'The Lantern bridge stands again.', state: 'ongoing', endsAt: NOW + DAY })], now: NOW, people: [] });
    assert.equal(item.text, 'The Lantern bridge falls');
    assert.equal(item.words.includes('stand'), false);
});

test('news: the world\'s own "Ended:" is not read out: what came and went in one day is told as it was, an end heard here as over', () => {
    const texts = extra => newsToAsk({ heard: [heard('x', { summary: 'Ended: Quay market day fills the town.', state: 'resolved', ...extra })], now: NOW })[0].text;
    assert.equal(texts({}), 'Quay market day fills the town.');
    assert.equal(texts({ news: 'ended', endsAt: NOW - DAY }), 'over now: Quay market day fills the town.');
});

test('news: what has been heard here is asked only when some event could still count', () => {
    const table = (...events) => Object.fromEntries(events.map(event => [event.id, event]));
    assert.equal(newsPossible(table(heard('a')), {}, NOW), true);
    assert.equal(newsPossible(table(heard('a')), { a: { s: 'told', turn: 1 } }, NOW), false);
    assert.equal(newsPossible(table(heard('a', { updated: NOW - 45 * DAY }), heard('b', { by: '' })), {}, NOW), false);
    assert.equal(newsPossible(undefined, {}, NOW) || newsPossible(table(heard('a')), {}, null), false);
});

test('news: the date in a name proves nothing, nor do the calendar, the scene\'s place or common words', () => {
    const dull = dullWords({ calendar: { preset: 'custom', months: [{ name: 'Goldwane', days: 30 }], week: ['Marketday'] }, place: 'Highmark' });
    const event = { name: 'Fire near Highmark · Goldwane 12, 1200', summary: 'Marketday fire spreads through the granary.', place: 'Highmark' };
    const words = proofWords(event, dull);
    assert.deepEqual(words, ['sprea', 'grana']);
    const reply = 'It was Goldwane 12 in Highmark. "The granaries are gone," she said, through tears.';
    assert.equal(quoteProves('It was Goldwane 12 in Highmark', reply, words), false);
    assert.equal(quoteProves('she said, through tears', reply, words), false);
    assert.equal(quoteProves('The granaries are gone', reply, words), true, 'another form of the word');
    assert.equal(quoteProves('The granary burned down', reply, words), false, 'not in the reply');
    // a word any scene could have proves nothing alone; two of them do, and so does one of the event's own
    for (const [made, said, proves] of [
        [{ name: 'A feud flares in Vargate' }, 'A fire flared in the hearth beside her.', false], [{ name: 'A feud flares in Vargate' }, 'Vargate is at it again.', true],
        [{ name: 'Lanternshaft starts to recover' }, 'Nasai started to speak.', false], [{ name: 'The wild stirs near Abyssal Throat' }, 'The fire stirs in the grate.', false],
        [{ name: 'The guards return', summary: 'The guards return.' }, 'The guards have returned, all of them.', true], [{ name: 'The guards return' }, 'The guards looked up.', false],
    ]) assert.equal(quoteProves(said, said, proofWords(made, dull)), proves, said);
    const sledge = 'A shout from the quay: "Horn and hide, off the north bank!" A crowd is already running. A hunter stands on the sledge.';
    const windfall = proofWords({ name: 'A hunter brings in a windfall, and the market crowds to bid' }, dull);
    assert.equal(quoteProves('Horn and hide, off the north bank', sledge, windfall), true, 'other words, in a reply that tells it');
    assert.equal(quoteProves('Horn and hide, off the north bank', '"Horn and hide, off the north bank!" a hunter calls.', windfall), false, 'one word of it in the reply is too little');
    const long = `${sledge}\n\n${'The evening goes on and nobody minds. '.repeat(20)}\n\nThe miller sends you off with a loaf. ${'Rain. '.repeat(90)}\n\n${sledge}`;
    assert.equal(quoteProves('The miller sends you off with a loaf', long, windfall), false, 'its words elsewhere in the reply prove nothing');
    assert.equal(quoteProves('Horn and hide ... off the north bank', long, windfall), true, 'a joined quote');
    assert.deepEqual(['The miller sends you off with a loaf', 'The miller keeps the loaf'].map(quote => quoteProves(quote, long, null)), [true, false], 'asked before: any quote that stands');
    assert.equal(quoteProves('Hides and horns from the north', sledge, windfall), false, 'a quote that does not stand');
    assert.deepEqual(proofWords({ name: 'War starts', summary: 'It starts.' }, dull), [], 'no word that could prove it: never asked for');
    assert.deepEqual(newsToAsk({ heard: [heard('x', { name: 'War · May 1', summary: 'War.', place: 'Highmark' })], now: NOW, dull }), [], 'an event with no such word is not asked');
    assert.equal(dullWords({}).has('june'), false);
    assert.equal(dullWords({}).has('septe'), true, 'the default calendar');
});

test('news: event gone from the chronicle is skipped and its mark removed; the marks stand when the replies before them go', async () => {
    assert.deepEqual(goneMarks({ ev_b: {}, ev_a: {}, ev_c: {} }, { ev_c: {} }), ['ev_a', 'ev_b']);
    const asks = [];
    const parts = PARTS.map(([name, part]) => (name === 'ready' ? [name, { ...part, hooks: { beforeGenerate: (view, info) => (info.commit === false || !asks.length ? undefined : { commands: [{ type: 'director.ready.ask', payload: { at: view.chat.length, ...asks.shift() } }] }) } }] : [name, part]));
    const host = await createHost({ modules: [createModule({ parts })] });
    const ready = () => host.head().domains.ready;
    const same = why => { const live = JSON.stringify(host.head().domains); host.store.rebuild(); assert.equal(JSON.stringify(host.head().domains), live, why); assert.deepEqual(readyDomain.validate(ready()), [], why); };
    asks.push({ person: 'npc_a', note: 'sec_a' }, { event: 'ev_a', drop: ['ev_b'] }, { why: 'none', drop: ['ev_c'] }, { why: 'none', gone: ['ev_b', 'ev_x'] });
    for (let i = 0; i < 3; i += 1) await host.send('On.', 'On.');
    assert.deepEqual(ready().news, { ev_b: { s: 'dropped', turn: 2 }, ev_c: { s: 'dropped', turn: 3 } });
    assert.deepEqual(Object.values(ready().rows).find(row => row.event), { event: 'ev_a', day: null, turn: 2, out: null });
    await host.send('On.', 'On.');
    assert.deepEqual(ready().news, { ev_c: { s: 'dropped', turn: 3 } });
    same('four replies');
    await host.st.deleteMessage(4);
    assert.deepEqual(ready().news, { ev_c: { s: 'dropped', turn: 3 } }, 'the mark\'s own reply deleted: its removal is passed over');
    same('middle delete');
    await host.st.deleteMessage(2);
    assert.deepEqual([ready().news, Object.keys(ready().rows).length, ready().now.length], [{ ev_c: { s: 'dropped', turn: 3 } }, 0, 1]);
    same('the first asked reply deleted');
});
