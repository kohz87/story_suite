// A world pack's `start.greetings` and `start.card`: the caps and the refusals, and that the checked pack, and so the chat frame's hash, does not hold them.
import test from 'node:test';
import assert from 'node:assert/strict';
import { hashJson } from '../../core/replay.js';
import { resolveFrame, updateNote } from '../../core/runtime/frame-parts/resolve.js';
import { checkPairing, validatePack } from '../../packs/validate.js';
import { createInstalled } from '../../packs/installed.js';
import { pairPacks } from '../../studio/pairing.js';
import { check, sample } from './helpers/world-pack-sample.js';

const clone = value => JSON.parse(JSON.stringify(value));
const DATE = { era: 'CY', year: 611, month: 10, day: 5, hour: 7 };
const MAIN = { label: 'Main', text: 'Morning at the desk. {{user}} looks at {{char}}.' };
const packWith = start => { const world = clone(sample); world.content.start = clone({ date: DATE, place: 'ledgerford', ...start }); return world; };
const run = start => check(packWith(start));
const accepted = start => { const result = run(start); assert.equal(result.ok, true, JSON.stringify(result.errors)); return result; };
const refused = (start, path, pattern) => {
    const result = run(start);
    assert.equal(result.ok, false, `should be refused: ${JSON.stringify(start).slice(0, 200)}`);
    const lines = result.errors.map(error => `${error.path}: ${error.message}`);
    assert.ok(lines.some(line => line.startsWith(`${path}: `) && pattern.test(line)), `${path} ${pattern} not in ${JSON.stringify(lines)}`);
};
const one = change => ({ greetings: [{ ...MAIN, ...change }] });
const AT = 'content.start.greetings[0]';

test('greetings and a card are accepted, with a date and a place each or the pack\'s', () => {
    accepted({ greetings: [MAIN, { label: 'Prologue', text: 'Years before.', date: { year: 599, month: 10, day: 1 }, place: 'tidehaven' }], card: { name: 'The Marches', description: 'A world.' } });
    accepted(one({ date: { ...DATE, hour: 23, minute: 59 } }));
    accepted(one({ date: { ...DATE, hour: 0 } }));
    accepted({ card: {} });
    accepted({ card: { description: '' } });
});

test('1 to 8 greetings', () => {
    const many = count => ({ greetings: Array.from({ length: count }, (_, n) => ({ label: `Opening ${n}`, text: 'Hi.' })) });
    accepted(many(8));
    for (const start of [many(9), many(0), { greetings: {} }, { greetings: 'Hi' }, { greetings: null }]) refused(start, 'content.start.greetings', /1 to 8 greetings/);
    for (const record of ['Hi', null, ['Hi'], 5]) refused({ greetings: [record] }, AT, /a greeting must be/);
    refused(one({ weather: 'rain' }), `${AT}.weather`, /"weather" is not a greeting field/);
});

test('a label: 1 to 40 plain characters, no two alike', () => {
    accepted(one({ label: 'x'.repeat(40) }));
    accepted(one({ label: '🌧'.repeat(40) }));
    for (const label of ['', '   ', 'x'.repeat(41), 'two\nlines', 'a <b>', '{{user}}', 5, undefined]) refused(one({ label }), `${AT}.label`, /label must be plain text of 1 to 40/);
    refused({ greetings: [MAIN, { ...MAIN, label: ' main ' }] }, 'content.start.greetings[1].label', /two greetings are labelled "main"/);
});

test('a text: 1 to 8000 characters, longer than other pack text may be', () => {
    accepted(one({ text: 'x'.repeat(8000) }));
    accepted(one({ text: 'x'.repeat(4001) }));
    refused(one({ text: 'x'.repeat(8001) }), `${AT}.text`, /8000/);
    for (const text of ['', ' \n ', 5, undefined, ['Hi']]) refused(one({ text }), `${AT}.text`, /text must be text of 1 to 8000/);
    // Only a greeting's text is longer: another `text`, and the card's description, keep the 4000 of every string.
    const world = packWith({});
    world.content.lore[0].text = 'x'.repeat(4001);
    assert.ok(check(world).errors.some(error => error.code === 'TOO_LONG' && error.path === 'content.lore[0].text'));
    accepted({ card: { description: 'x'.repeat(4000) } });
    refused({ card: { description: 'x'.repeat(4001) } }, 'content.start.card.description', /4000/);
});

test('a text may not hold comment marks or a start line of its own, and the safety rules still hold', () => {
    for (const text of ['<!-- hidden -->Hi', 'Hi <!-- open', 'Go --> there']) refused(one({ text }), `${AT}.text`, /may not hold "<!--" or "-->"/);
    for (const text of ['~ start 599-10-01\nHi', 'Hi\n  ~START 599-10-01', 'Hi\r~ start\rthere', 'Hi\u2028~ start 1-1-1']) refused(one({ text }), `${AT}.text`, /may not hold a line starting "~ start"/);
    accepted(one({ text: 'The ~ start of it.\n~ started to rain.\n{{user}} -> {{char}}' }));
    refused(one({ text: '<script>go()</script>' }), `${AT}.text`, /HTML tag/);
});

test('a greeting\'s date: a start.date whose time is a clock time, on the pack\'s day or before', () => {
    for (const day of [{ year: 611, month: 10, day: 5 }, { year: 611, month: 10, day: 4 }, { year: 611, month: 9, day: 30 }, { year: 610, month: 12, day: 31 }]) accepted(one({ date: day }));
    accepted(one({ date: { ...DATE, hour: 23 } }));
    for (const day of [{ year: 611, month: 10, day: 6 }, { year: 611, month: 11, day: 1 }, { year: 612, month: 1, day: 1 }]) refused(one({ date: day }), `${AT}.date`, /may not be after the pack's start\.date/);
    refused(one({ date: '599-10-01' }), `${AT}.date`, /greeting date must be/);
    refused(one({ date: { year: 599, month: 10 } }), `${AT}.date.day`, /day is required/);
    refused(one({ date: { ...DATE, weekday: 1 } }), `${AT}.date.weekday`, /"weekday" is not a greeting date field/);
    refused(one({ date: { ...DATE, hour: 24 } }), `${AT}.date.hour`, /0 to 23/);
    refused(one({ date: { ...DATE, minute: 60 } }), `${AT}.date.minute`, /0 to 59/);
    // Month and day against a calendar are the pairing's, as for start.date; with no start.date there is no later day.
    accepted(one({ date: { year: 600, month: 40, day: 90 } }));
    accepted({ date: undefined, greetings: [{ ...MAIN, date: { year: 9999, month: 1, day: 1 } }] });
});

test('a greeting\'s place is a place of this pack', () => {
    accepted(one({ place: 'tidehaven' }));
    refused(one({ place: 'nowhere' }), `${AT}.place`, /names "nowhere", which is not the id of a place/);
    for (const place of ['Tidehaven', '', 5, null]) refused(one({ place }), `${AT}.place`, /must be a place id/);
});

test('a card: a name of 1 to 80 characters and a description; nothing else', () => {
    accepted({ card: { name: 'x'.repeat(80) } });
    for (const name of ['', '  ', 'x'.repeat(81), 5, null]) refused({ card: { name } }, 'content.start.card.name', /1 to 80/);
    refused({ card: { description: 5 } }, 'content.start.card.description', /at most 4000/);
    refused({ card: { personality: 'x' } }, 'content.start.card.personality', /"personality" is not a card field/);
    for (const card of ['x', null, []]) refused({ card }, 'content.start.card', /start\.card must be/);
});

test('a game pack takes neither', () => {
    const game = content => validatePack({ id: 'g', format: 4, kind: 'game', version: '1.0.0', requires: { suite: '^0.1' }, content });
    assert.equal(game({}).ok, true);
    for (const [key, value] of [['greetings', [MAIN]], ['card', { name: 'x' }]]) {
        const result = game({ start: { [key]: value } });
        assert.equal(result.ok, false);
        assert.ok(result.errors.some(error => error.path.startsWith(`content.start.${key}`)), JSON.stringify(result.errors));
    }
});

const CARD = { greetings: [MAIN, { label: 'Prologue', text: 'x'.repeat(6000), date: { year: 599, month: 1, day: 1 } }], card: { name: 'The Marches' } };

test('the checked pack leaves them out: same pack, same hash, with or without them', () => {
    const plain = accepted({}).pack, carded = accepted(CARD).pack;
    assert.deepEqual(carded, plain);
    assert.equal(hashJson(carded), hashJson(plain));
    assert.deepEqual(Object.keys(carded.start).sort(), ['date', 'place']);
    const bare = start => { const world = clone(sample); if (start) world.content.start = start; return check(world).pack; };
    assert.deepEqual(bare({ greetings: [MAIN] }), bare(null), 'greetings alone make no start');
    assert.equal(bare({ greetings: [MAIN] }).start, null);
});

test('in a running chat: adding them says nothing; a version bump alone says the pack changed', () => {
    const packs = pack => ({ selected: () => ({ world: pack.id, game: null }), packs: () => [pack] });
    const frame = { set: true, ...resolveFrame(packs(accepted({}).pack)) };
    assert.equal(updateNote(frame, packs(accepted(CARD).pack)), null);
    const versioned = version => { const world = packWith(CARD); world.version = version; return check(world).pack; };
    assert.match(updateNote(frame, packs(versioned('1.0.1'))).message, /changed since this chat began \(1\.0\.0 → 1\.0\.1\)\.$/);
    assert.match(updateNote(frame, packs(versioned('2.0.0'))).message, /Start a new chat to be safe\.$/);
});

test('a greeting with a place and no date needs the pack\'s start.date: no line could be written', () => {
    refused({ date: undefined, ...one({ place: 'tidehaven' }) }, `${AT}.date`, /a greeting with a place needs a date when the pack has no start\.date/);
    accepted({ date: undefined, greetings: [{ ...MAIN, place: 'tidehaven', date: { year: 600, month: 1, day: 1 } }] });
    accepted({ date: undefined, greetings: [MAIN] });
    accepted(one({ place: 'tidehaven' }));
});

test('a greeting era that is not start.date\'s is warned of, not refused', () => {
    const warned = result => (result.warnings ?? []).filter(item => item.code === 'START_GREETING_ERA').map(item => [item.path, item.message]);
    const other = accepted(one({ date: { era: 'AR', year: 599, month: 10, day: 1 } }));
    assert.equal(warned(other).length, 1);
    assert.equal(warned(other)[0][0], `${AT}.date.era`);
    assert.match(warned(other)[0][1], /"AR" is not start\.date's "CY"/);
    assert.deepEqual(warned(accepted(one({ date: { era: 'cy', year: 599, month: 10, day: 1 } }))), []);
    assert.deepEqual(warned(accepted(one({ date: { year: 599, month: 10, day: 1 } }))), []);
});

test('pairing reads the greetings as the file writes them: a month or day the game calendar has not got is an error of the pair', () => {
    const world = accepted({}).pack;
    const game = { id: 'g', name: 'Two months', calendar: { months: [{ name: 'Sow', days: 30 }, { name: 'Reap', days: 20 }] }, content: {} };
    const greetings = [{ label: 'Fine', text: 'x', date: { year: 600, month: 2, day: 20 } }, { label: 'Late', text: 'x', date: { year: 600, month: 2, day: 21 } }, { label: 'None', text: 'x' }, { label: 'Far', text: 'x', date: { year: 600, month: 3, day: 1 } }];
    const found = rules => checkPairing(world, rules, { greetings }).errors.filter(item => item.code === 'PAIR_GREETING_DATE');
    assert.deepEqual(found(game).map(item => [item.path, item.part.id]), [['content.start.greetings[1].date', 'Late'], ['content.start.greetings[3].date', 'Far']]);
    assert.match(found(game)[0].message, /Reap has 20 days in Two months's calendar/);
    assert.deepEqual(found(null), [], 'the built-in calendar has them all');
    assert.deepEqual(checkPairing(world, null, { greetings: [{ label: 'Leap', date: { year: 599, month: 2, day: 29 } }] }).errors.filter(item => item.code === 'PAIR_GREETING_DATE').length, 1);
    assert.deepEqual(checkPairing(world, game).errors.filter(item => item.code === 'PAIR_GREETING_DATE'), [], 'none given, none checked');
});

test('Studio\'s pair check and the installed pair read the greetings too; a line refused for another reason is a warning', () => {
    const world = packWith({ greetings: [{ label: 'Far', text: 'x', date: { year: 600, month: 13, day: 1 } }, { label: 'Era', text: 'x', date: { era: 'AR', year: 600, month: 1, day: 1 } }] });
    const paired = pairPacks(JSON.stringify(world), null);
    assert.deepEqual(paired.errors.filter(item => item.code.startsWith('PAIR_GREETING')).map(item => item.part.id), ['Far']);
    assert.deepEqual(paired.warnings.filter(item => item.code === 'PAIR_GREETING_LINE').map(item => item.part.id), ['Era']);
    assert.match(paired.warnings.find(item => item.code === 'PAIR_GREETING_LINE').message, /"AR" is not this story's era/);
    const settings = {};
    const installed = createInstalled({ settings: { read: () => settings, save: () => {} } });
    return installed.install(JSON.stringify(world)).then(done => {
        assert.equal(done.ok, true, JSON.stringify(done.errors));
        const pack = installed.get(done.id);
        assert.deepEqual(installed.pair(pack, null).errors.filter(item => item.code === 'PAIR_GREETING_DATE').map(item => item.part.id), ['Far']);
    });
});

test('a greeting may say how the reader starts: you (age, body, always, outfit) and money, each field left out or at its limit', () => {
    accepted(one({ you: { age: 35, body: 'an old bite scar', always: 'does not age', outfit: 'rags' }, money: 0 }));
    accepted(one({ you: { age: 0 }, money: 1_000_000_000 }));
    accepted(one({ you: { age: 999, body: 'é'.repeat(300), always: '𝒜'.repeat(120).replace(/^./u, 'a'), outfit: 'x'.repeat(60) } }));
    accepted(one({ you: {} }));
});

test('a bad you or money is refused under its own field, in words', () => {
    for (const age of [-1, 1000, 3.5, '35', null]) refused(one({ you: { age } }), `${AT}.you.age`, /age must be a whole number from 0 to 999/);
    for (const [key, max] of [['body', 300], ['always', 120], ['outfit', 60]]) {
        for (const value of ['', '  ', '...', 'x'.repeat(max + 1), 7]) refused(one({ you: { [key]: value } }), `${AT}.you.${key}`, new RegExp(`${key} must be text of 1 to ${max} characters`));
        for (const value of ['a | b', 'a < b', 'a > b', '{{user}}', 'a }', 'a\nb', 'a\tb']) refused(one({ you: { [key]: value } }), `${AT}.you.${key}`, /one line of plain text without/);
    }
    for (const money of [-1, 1_000_000_001, 2.5, '0', null]) refused(one({ money }), `${AT}.money`, /money .* must be a whole number from 0 to 1000000000/);
    refused(one({ you: { look: 'tall' } }), `${AT}.you.look`, /"look" is not a field of a greeting's you \(age, body, always, outfit\)/);
    for (const you of [null, [], 'thin']) refused(one({ you }), `${AT}.you`, /you must be \{ "age"/);
    refused({ date: undefined, place: undefined, ...one({ money: 0 }) }, `${AT}.date`, /"you" or "money" needs a date/);
});

test('starting skills and items: what the start line can hold', () => {
    accepted(one({ skills: [{ name: 'Stillcut', rank: 'Adept', desc: 'Quickdraw' }], items: [{ name: 'Dagger', equipped: true }, { name: 'Dried fish', qty: 3 }] }));
    refused(one({ skills: [{ name: 'Stillcut', rank: 'Superb' }] }), `${AT}.skills[0]`, /this skill has a rank that is none of/);
    refused(one({ items: [{ name: 'Rope' }, { name: 'rope' }] }), `${AT}.items[1]`, /same item as an earlier one/);
    refused(one({ items: [] }), `${AT}.items`, /list of 1 to 12/);
});
