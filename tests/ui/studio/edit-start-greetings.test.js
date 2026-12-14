// The greetings in the world Start editor (studio/edit/start-greetings.js): the card's name and description, add, edit, own date and place,
// up, down and remove, the start line's preview, and the checker's problems under their fields.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { installFakeDom } from '../../helpers/ui-fake-dom.js';
import { editSection } from '../../../studio/edit/start.js';
import { buildRefs } from '../../../studio/model/refs.js';

const WORLD = JSON.parse(readFileSync(new URL('../../packs/studio/fixtures/world4-mini.json', import.meta.url), 'utf8'));
const DATE = { era: 'CY', year: 611, month: 10, day: 1, hour: 7 };
const TWO = [{ label: 'Main', text: 'Hello.' }, { label: 'Before', text: 'Earlier.', date: { year: 599, month: 10, day: 1 }, place: 'reedmoor' }];

function setup(start, problems = []) {
    installFakeDom();
    const pack = structuredClone(WORLD);
    pack.content.start = structuredClone(start);
    const calls = [];
    const ctx = { doc: pack, kind: 'world', legacy: false, other: null, refs: buildRefs(pack), problems, focus: null,
        commit: patches => { calls.push(patches[0]); return { ok: true }; }, go: () => {}, keep: () => ({}) };
    const root = document.createElement('div');
    root.append(...editSection({ key: 'start', where: 'content', value: pack.content.start, count: 1 }, ctx));
    document.body.replaceChildren(root);
    return { root, calls };
}
const field = (root, key) => root.querySelector(`[data-key="${key}"]`);
const edit = (root, key, value, tag = 'input') => { const input = field(root, key).querySelector(tag); input.value = value; input.dispatch('change'); };
const set = (path, value) => ({ op: 'set', path: ['content', 'start', ...path], value });
const gone = (...path) => ({ op: 'remove', path: ['content', 'start', ...path] });
const cards = root => root.querySelectorAll('.st-greeting');

test('with none: Add a greeting writes "Main"; the next gets a free label; eight is the most', () => {
    const empty = setup({});
    assert.equal(cards(empty.root).length, 0);
    empty.root.querySelector('.st-gadd').click();
    assert.deepEqual(empty.calls, [set(['greetings'], [{ label: 'Main', text: '' }])]);
    const one = setup({ greetings: [{ label: 'Greeting 2', text: 'a' }] });
    one.root.querySelector('.st-gadd').click();
    assert.equal(one.calls[0].value[1].label, 'Greeting 3');
    const full = setup({ greetings: Array.from({ length: 8 }, (_, n) => ({ label: `g${n}`, text: 't' })) });
    assert.equal(full.root.querySelector('.st-gadd').getAttribute('disabled'), '');
});

test('the card\'s name and description: typed text is kept, blank takes the key out, an empty card goes', () => {
    const { root, calls } = setup({});
    edit(root, 'card.name', 'The Fen');
    edit(root, 'card.description', '   ', 'textarea');
    assert.deepEqual(calls, [set(['card'], { name: 'The Fen' })]);
    const both = setup({ card: { name: 'A', description: 'B' } });
    edit(both.root, 'card.name', '');
    assert.deepEqual(both.calls, [set(['card'], { description: 'B' })]);
    const last = setup({ card: { name: 'A' } });
    edit(last.root, 'card.name', '');
    assert.deepEqual(last.calls, [gone('card')]);
});

test('label, text and place are one change each; the place picker offers the pack\'s start place first', () => {
    const { root, calls } = setup({ date: DATE, place: 'fenhold', greetings: TWO });
    edit(root, 'greetings.1.label', 'Prologue');
    edit(root, 'greetings.1.text', 'Long ago.', 'textarea');
    assert.deepEqual(calls, [set(['greetings', 1, 'label'], 'Prologue'), set(['greetings', 1, 'text'], 'Long ago.')]);
    field(root, 'greetings.0.place').querySelector('.st-pickbtn').click();
    const items = document.querySelectorAll('.slist button');
    assert.deepEqual(items.map(item => item.dataset.id), ['', 'fenhold', 'reedmoor']);
    items[2].click();
    assert.deepEqual(calls.at(-1), set(['greetings', 0, 'place'], 'reedmoor'));
    field(root, 'greetings.1.place').querySelector('.st-pickbtn').click();
    document.querySelectorAll('.slist button')[0].click();
    assert.deepEqual(calls.at(-1), gone('greetings', 1, 'place'));
});

test('the date is the pack\'s until an own one is added, which starts at the pack\'s day', () => {
    const { root, calls } = setup({ date: DATE, greetings: TWO });
    cards(root)[0].querySelector('.st-gadddate').click();
    assert.deepEqual(calls.at(-1), set(['greetings', 0, 'date'], { year: 611, month: 10, day: 1 }));
    edit(root, 'greetings[1].date.year', '600');
    assert.deepEqual(calls.at(-1), set(['greetings', 1, 'date', 'year'], 600));
    const count = calls.length;
    edit(root, 'greetings[1].date.day', '');
    assert.equal(calls.length, count);
    assert.match(field(root, 'greetings[1].date.day').querySelector('.st-problem').textContent, /Day is needed/);
    cards(root)[1].querySelector('.st-gdropdate').click();
    assert.deepEqual(calls.at(-1), gone('greetings', 1, 'date'));
});

test('up, down and remove change the whole list; the last one removed takes the key with it', () => {
    const { root, calls } = setup({ greetings: TWO });
    assert.equal(cards(root)[0].querySelector('.st-gup').getAttribute('disabled'), '');
    assert.equal(cards(root)[1].querySelector('.st-gdown').getAttribute('disabled'), '');
    cards(root)[1].querySelector('.st-gup').click();
    cards(root)[0].querySelector('.st-gdown').click();
    for (const call of calls) assert.deepEqual(call, set(['greetings'], [TWO[1], TWO[0]]));
    cards(root)[0].querySelector('.st-gremove').click();
    assert.deepEqual(calls.at(-1), set(['greetings'], [TWO[1]]));
    const one = setup({ greetings: [TWO[0]] });
    one.root.querySelector('.st-gremove').click();
    assert.deepEqual(one.calls, [gone('greetings')]);
});

test('the preview is the composed line, or says why there is none', () => {
    const line = (start, n) => cards(setup(start).root)[n].querySelector('.st-gline');
    const dated = { date: DATE, place: 'fenhold', greetings: TWO };
    assert.equal(line(dated, 0).querySelector('code').textContent, '<!-- ~ start CY 611-10-01 07:00 | place: Fenhold -->');
    assert.equal(line(dated, 1).querySelector('code').textContent, '<!-- ~ start CY 599-10-01 07:00 | place: Reedmoor -->');
    const placeOnly = line({ greetings: [{ label: 'a', text: 't', place: 'reedmoor' }] }, 0);
    assert.equal(placeOnly.querySelector('code'), null);
    assert.match(placeOnly.textContent, /so its place is not used/);
    assert.match(line({ date: DATE, greetings: [{ label: 'a', text: 't', place: 'nowhere' }] }, 0).textContent, /cannot be written/);
});

test('the checker\'s problems show under their fields; a list or a record that is not one can be removed', () => {
    const at = path => ({ path: `content.start.${path}`, message: `bad ${path}` });
    const { root } = setup({ date: DATE, greetings: TWO, card: {} }, ['greetings[0].text', 'greetings[1].label', 'greetings[1].date', 'greetings[1].date.month', 'greetings[1].place', 'card.name', 'greetings'].map(at));
    const said = key => field(root, key).querySelector('.st-problem')?.textContent;
    assert.equal(said('greetings.0.text'), 'bad greetings[0].text');
    assert.equal(said('greetings.1.label'), 'bad greetings[1].label');
    assert.equal(said('greetings[1].date.month'), 'bad greetings[1].date.month');
    assert.equal(said('greetings.1.place'), 'bad greetings[1].place');
    assert.equal(said('card.name'), 'bad card.name');
    assert.equal(said('greetings'), 'bad greetings');
    assert.equal(said('greetings.0.label'), undefined);
    assert.ok(cards(root)[1].querySelectorAll('.st-problem').some(node => node.textContent === 'bad greetings[1].date'));
    const broken = setup({ greetings: { label: 'x' } });
    broken.root.querySelector('.st-gdrop').click();
    assert.deepEqual(broken.calls, [gone('greetings')]);
    const odd = setup({ greetings: ['text'] });
    assert.match(cards(odd.root)[0].textContent, /not a record/);
    odd.root.querySelector('.st-gremove').click();
    assert.deepEqual(odd.calls, [gone('greetings')]);
});

test('the start line row says when a chat on the open game pack, or the Built-in game, would refuse the line', () => {
    const said = (greeting, other = null, start = {}) => {
        installFakeDom();
        const pack = structuredClone(WORLD);
        pack.content.start = { date: DATE, ...start, greetings: [greeting] };
        const ctx = { doc: pack, kind: 'world', legacy: false, other, refs: buildRefs(pack), problems: [], focus: null, commit: () => ({ ok: true }), go: () => {}, keep: () => ({}) };
        const root = document.createElement('div');
        root.append(...editSection({ key: 'start', where: 'content', value: pack.content.start, count: 1 }, ctx));
        return root.querySelector('.st-grefused')?.textContent ?? '';
    };
    const greeting = date => ({ label: 'A', text: 'x', date: { year: 599, month: 10, day: 1, ...date } });
    assert.equal(said(greeting({})), '');
    assert.match(said(greeting({ era: 'AR' })), /With the Built-in game, a chat will not use this line: "AR" is not this story's era/);
    assert.match(said(greeting({ month: 13 })), /"13" is not a month here/);
    assert.match(said(greeting({ month: 2, day: 40 })), /not a date/);
    assert.match(said({ label: 'A', text: 'x' }, null, { date: { ...DATE, hour: 30 } }), /24-hour time/);
    const game = { name: 'Two months', content: { calendar: { months: [{ name: 'Sow', days: 30 }, { name: 'Reap', days: 30 }] } } };
    assert.match(said(greeting({}), game), /With Two months, a chat will not use this line: "10" is not a month here/);
});

test('a greeting\'s month hint does not send the author to Pairing; the start date\'s still does', () => {
    const { root } = setup({ date: { ...DATE, month: 13 }, greetings: [{ label: 'A', text: 'x', date: { year: 1, month: 13, day: 1 } }] });
    assert.match(field(root, 'date.month').querySelector('small').textContent, /see Pairing$/);
    assert.match(field(root, 'greetings[0].date.month').querySelector('small').textContent, /this month never comes$/);
});

test('how the reader starts (you and money) is on the preview line, stays through every change, and its problems are said', () => {
    const own = { ...TWO[1], you: { age: 35, outfit: 'rags' }, money: 0 };
    const { root, calls } = setup({ date: DATE, greetings: [TWO[0], own] }, [{ path: 'content.start.greetings[1].you.body', message: 'bad body' }]);
    assert.equal(cards(root)[1].querySelector('.st-gline code').textContent, '<!-- ~ start CY 599-10-01 07:00 | place: Reedmoor | age: 35 | outfit: rags | money: 0 -->');
    assert.ok(cards(root)[1].querySelectorAll('.st-problem').some(node => node.textContent === 'bad body'));
    edit(root, 'greetings.1.text', 'Long ago.', 'textarea');
    assert.deepEqual(calls, [set(['greetings', 1, 'text'], 'Long ago.')], 'one field is written, the rest of the greeting is left');
    cards(root)[1].querySelector('.st-gup').click();
    root.querySelector('.st-gadd').click();
    assert.deepEqual(calls[1].value, [own, TWO[0]]);
    assert.deepEqual(calls[2].value[1], own);
});
