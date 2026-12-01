// "Travelling with you" in NPC State (people/travel): the followed, alive, not-away rows, the query that reads them, the `with you` label and the teaching.
import test from 'node:test';
import assert from 'node:assert/strict';
import { travellingRows } from '../../modules/people/travel/travelling-rows.js';
import { travellingQuery, TRAVELLING_QUERY } from '../../modules/people/travel/travelling-query.js';
import { parseWithYou } from '../../modules/people/travel/travel-field.js';
import { TRAVEL_TEXT, travelTaught } from '../../modules/people/travel/travel-teach.js';

const row = (name, extra = {}) => ({ id: `npc_${name.toLowerCase()}`, name, aliases: [], present: false, followed: false, lifeState: 'alive', ...extra });

test('travelling is the Follow mark on people who are alive and not away; present people come first', () => {
    const rows = [row('Sai', { followed: true }), row('Kel', { followed: true, present: true }), row('Mira'), row('Odda', { followed: true, lifeState: 'deceased' })];
    assert.deepEqual(travellingRows(rows, {}).map(entry => entry.name), ['Kel', 'Sai']);
    assert.equal(travellingRows(rows, {})[0].present, true);
});

test('a followed person who is away (by name, alias or table key) is not travelling', () => {
    const rows = [row('Ren', { followed: true, aliases: ['The Scout'] }), row('Sai', { followed: true })];
    assert.deepEqual(travellingRows(rows, { ren: { name: 'Ren' } }).map(entry => entry.name), ['Sai']);
    assert.deepEqual(travellingRows(rows, { x: { name: 'the scout' } }).map(entry => entry.name), ['Sai']);
});

test('bad input gives an empty list', () => {
    assert.deepEqual(travellingRows(null, null), []);
    assert.deepEqual(travellingRows([null, { followed: true }], undefined), []);
});

test('the query answers null without a people slice and reads people.list and the away table', () => {
    const asked = [];
    const tools = { query: (name, args) => { asked.push([name, args]); return [row('Sai', { followed: true })]; } };
    const state = { domains: { away: { away: {} } } };
    assert.equal(TRAVELLING_QUERY, 'people.travelling');
    assert.deepEqual(travellingQuery(state, {}, tools).map(entry => entry.name), ['Sai']);
    assert.deepEqual(asked, [['people.list', {}]]);
    assert.equal(travellingQuery(state, {}, { query: () => null }), null);
    assert.equal(travellingQuery(state, {}, { query: () => { throw new Error('no'); } }), null);
    assert.equal(travellingQuery(state, {}, undefined), null);
});

test('the with-you label reads yes and no, and says so for anything else', () => {
    assert.deepEqual(parseWithYou('yes'), { on: true });
    assert.deepEqual(parseWithYou(' No. '), { on: false });
    assert.deepEqual(parseWithYou('stays behind'), { on: false });
    assert.match(parseWithYou('maybe').problem, /not yes or no/);
    assert.match(parseWithYou(undefined).problem, /not yes or no/);
});

test('the teaching is quoted and gated on someone alive in NPC State', () => {
    assert.match(TRAVEL_TEXT.static, /with you: yes/);
    assert.match(TRAVEL_TEXT.grammar, /^~ npc Name \| with you: yes\/no/);
    assert.equal(travelTaught({ domains: { people: { npcs: { a: { lifeState: 'alive' } } } } }), true);
    assert.equal(travelTaught({ domains: { people: { npcs: { a: { lifeState: 'deceased' } } } } }), false);
    assert.equal(travelTaught({ domains: {} }), false);
});
