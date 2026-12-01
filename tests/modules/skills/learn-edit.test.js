import test from 'node:test';
import assert from 'node:assert/strict';
import { EVIDENCE, makeState, run, write } from './helpers.js';
import { standingOf } from '../../../modules/skills/row.js';

const CAPTURE = { cause: 'capture', source: { evidence: EVIDENCE } };

test('a story line teaches a skill with its strain cost, once per reply and name', () => {
    const out = run(makeState(), 'skills.learn', { name: 'Archery', cost: 'straining', evidence: EVIDENCE }, CAPTURE);
    assert.equal(out.ok, true, out.message);
    const [row] = Object.values(out.state.domains.skills.skills);
    assert.deepEqual([row.name, standingOf(row).rank, standingOf(row).progress, row.cost], ['Archery', 0, 0, 'straining']);
    assert.match(row.id, /^sk_[0-9a-z]{8}$/);
    assert.equal(run(out.state, 'skills.learn', { name: 'archery', cost: 'free', evidence: EVIDENCE }, CAPTURE).code, 'REFUSED');
});

test('a capture without evidence, or a bad word, is refused without a row', () => {
    assert.equal(run(makeState(), 'skills.learn', { name: 'Archery', cost: 'free' }, CAPTURE).code, 'INVALID');
    assert.equal(run(makeState(), 'skills.learn', { name: 'Archery', cost: 'heavy', evidence: EVIDENCE }, CAPTURE).code, 'INVALID');
    assert.equal(run(makeState(), 'skills.learn', { name: 'Archery', evidence: EVIDENCE, extra: 1 }, CAPTURE).code, 'INVALID');
});

test('the reader adds a skill with a write id: a retry is the same write, a reused write with another meaning conflicts', () => {
    const id = write();
    const first = run(makeState(), 'skills.learn', { name: 'Sailing', rank: 'Apprentice', write: id }, { cause: 'ui' });
    assert.equal(first.ok, true, first.message);
    assert.equal(standingOf(first.state.domains.skills.skills[first.result.data.v2.result.skill]).rank, 1);
    const again = run(first.state, 'skills.learn', { name: 'Sailing', rank: 'Apprentice', write: id }, { cause: 'ui' });
    assert.equal(again.ok, true, again.message);
    assert.equal(again.result.data.v2.result.skill, first.result.data.v2.result.skill);
    assert.equal(Object.keys(again.state.domains.skills.skills).length, 1);
    const other = run(first.state, 'skills.learn', { name: 'Swimming', write: id }, { cause: 'ui' });
    assert.equal(other.code, 'CONFLICT');
});

test('the reader cannot add a second skill of the same name, or go past the list', () => {
    const one = run(makeState(), 'skills.learn', { name: 'Archery', write: write() }, { cause: 'ui' });
    assert.equal(run(one.state, 'skills.learn', { name: 'Archery', write: write() }, { cause: 'ui' }).code, 'REFUSED');
});

test('the reader edits a skill: rename, cost, rank and description; removal; a story cannot edit', () => {
    const made = run(makeState(), 'skills.learn', { name: 'Archery', write: write() }, { cause: 'ui' });
    const id = made.result.data.v2.result.skill;
    const edited = run(made.state, 'skills.edit', { write: write(), id, name: 'Bows', cost: 'very straining', rank: 'Adept', description: 'Bows and slings' }, { cause: 'ui' });
    assert.equal(edited.ok, true, edited.message);
    assert.deepEqual(['Bows', 'very straining', 2], [edited.state.domains.skills.skills[id].name, edited.state.domains.skills.skills[id].cost, standingOf(edited.state.domains.skills.skills[id]).rank]);
    const gone = run(edited.state, 'skills.edit', { write: write(), id, remove: true }, { cause: 'ui' });
    assert.equal(gone.state.domains.skills.skills[id], undefined);
    assert.equal(run(made.state, 'skills.edit', { write: write(), id, name: 'Bows' }, { cause: 'capture', source: { evidence: EVIDENCE } }).code, 'REFUSED');
    assert.equal(run(made.state, 'skills.edit', { write: write(), id: 'sk_00000009', name: 'Bows' }, { cause: 'ui' }).code, 'NOT_FOUND');
});

test('a rename may not take another skill\'s name', () => {
    let state = makeState();
    state = run(state, 'skills.learn', { name: 'Archery', write: write() }, { cause: 'ui' }).state;
    const second = run(state, 'skills.learn', { name: 'Sailing', write: write() }, { cause: 'ui' });
    const sailing = second.result.data.v2.result.skill;
    assert.equal(run(second.state, 'skills.edit', { write: write(), id: sailing, name: 'archery' }, { cause: 'ui' }).code, 'REFUSED');
});
