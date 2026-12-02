// "Travelling with you" in NPC State (people/travel): the marked, alive, not-away rows, the query that reads them, the `with you` label, its write and the teaching.
import test from 'node:test';
import assert from 'node:assert/strict';
import { travellingRows } from '../../modules/people/travel/travelling-rows.js';
import { travellingQuery, TRAVELLING_QUERY } from '../../modules/people/travel/travelling-query.js';
import { parseWithYou } from '../../modules/people/travel/travel-field.js';
import { writeWithYou } from '../../modules/people/travel/travel-write.js';
import { buildLinesRules } from '../../modules/people/core/core-prompts-lines-parts/rules.js';
import { NPC_LINES_PROMPT_BLOCKS } from '../../modules/people/lines-prompt-blocks.js';
const TRAVEL_TEXT = NPC_LINES_PROMPT_BLOCKS.find(block => block.id === 'npc-state.lines.travelling').text;

const row = (name, extra = {}) => ({ id: `npc_${name.toLowerCase()}`, name, aliases: [], present: false, followed: false, withYou: false, lifeState: 'alive', ...extra });

test('travelling is the story\'s own mark on people who are alive and not away; present people come first; the Follow star counts for nothing', () => {
    const rows = [row('Sai', { withYou: true }), row('Kel', { withYou: true, present: true }), row('Mira', { followed: true }), row('Odda', { withYou: true, lifeState: 'deceased' })];
    assert.deepEqual(travellingRows(rows, {}).map(entry => entry.name), ['Kel', 'Sai']);
    assert.equal(travellingRows(rows, {})[0].present, true);
});

test('someone away (by name, alias or table key) is not travelling', () => {
    const rows = [row('Ren', { withYou: true, aliases: ['The Scout'] }), row('Sai', { withYou: true })];
    assert.deepEqual(travellingRows(rows, { ren: { name: 'Ren' } }).map(entry => entry.name), ['Sai']);
    assert.deepEqual(travellingRows(rows, { x: { name: 'the scout' } }).map(entry => entry.name), ['Sai']);
});

test('withAway keeps someone away, marked away: true, so a caller can tell away from left', () => {
    const rows = [row('Ren', { withYou: true }), row('Sai', { withYou: true })];
    assert.deepEqual(travellingRows(rows, { ren: { name: 'Ren' } }, { withAway: true }).map(entry => [entry.name, entry.away === true]), [['Ren', true], ['Sai', false]]);
    const state = { domains: { away: { away: { aw_aaaaaaaa: { name: 'Ren', doing: 'scouting', since: 0, back: null, steps: [], rev: 1 } } } } };
    const tools = { query: () => rows };
    assert.deepEqual(travellingQuery(state, { withAway: true }, tools).map(entry => [entry.name, entry.away === true]), [['Ren', true], ['Sai', false]]);
    assert.deepEqual(travellingQuery(state, {}, tools).map(entry => entry.name), ['Sai'], 'without withAway: Ren is not travelling');
});

test('bad input gives an empty list', () => {
    assert.deepEqual(travellingRows(null, null), []);
    assert.deepEqual(travellingRows([null, { withYou: true }], undefined), []);
});

test('the query answers null without a people slice and reads people.list and the away table', () => {
    const asked = [];
    const tools = { query: (name, args) => { asked.push([name, args]); return [row('Sai', { withYou: true })]; } };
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

test('a write goes through people.withYou only when it changes something; the dead and the unknown are refused', () => {
    const calls = [];
    const ctx = { call: (type, payload) => calls.push([type, payload]) };
    const write = (dossier, raw) => writeWithYou(ctx, { key: 'npc_sai', name: 'Sai', dossier, raw });
    assert.deepEqual(write({}, 'yes'), { on: true });
    assert.deepEqual(write({ withYou: true }, 'yes'), {});
    assert.deepEqual(write({}, 'no'), {});
    assert.deepEqual(write({ withYou: true }, 'no'), { on: false });
    assert.match(write({ lifeState: 'deceased' }, 'yes').problem, /is dead/);
    assert.match(write(null, 'yes').problem, /no dossier/);
    assert.deepEqual(calls, [['people.withYou', { id: 'npc_sai', on: true }], ['people.withYou', { id: 'npc_sai', on: false }]]);
});

test('the one-pass rules teach the mark in one quoted sentence', () => {
    assert.match(TRAVEL_TEXT, /~ npc Name \| with you: yes/);
    assert.match(TRAVEL_TEXT, /~ npc Name \| with you: no/);
    assert.ok(buildLinesRules().endsWith(TRAVEL_TEXT));
});
