import test from 'node:test';
import assert from 'node:assert/strict';
import { EVIDENCE, makeState, run, write } from './helpers.js';
import { part } from '../../../modules/skills/index.js';
import { skillsModule, SKILLS_MODULE_ID } from '../../../modules/skills/module.js';
import { SKILLS_PROMPT_BLOCKS } from '../../../modules/skills/prompt-blocks.js';
const text = id => SKILLS_PROMPT_BLOCKS.find(block => block.id === id).text;
const [HIT_GRAMMAR, HEAL_GRAMMAR, REST_GRAMMAR, SKILL_GRAMMAR, TRAIN_GRAMMAR] = ['hit', 'heal', 'rest', 'skill', 'train'].map(name => text(`skills.line.${name}`));
const SKILL_TEACHING = text('skills.teach.skills');
const CONDITION_TEACHING = text('skills.teach.wounds');
import { applySkillsLine } from '../../../modules/skills/line-dispatch.js';
import { standingOf } from '../../../modules/skills/row.js';

const CAPTURE = { cause: 'capture', source: { evidence: EVIDENCE } };
const line = (kind, name, labels = {}) => ({ kind, name, labels });

test('a + skill line teaches the skill with its cost, rank and words; cost defaults to free', () => {
    const out = run(makeState(), 'line:skill', line('skill', 'Lockpicking', { cost: 'straining', rank: 'Adept', desc: 'Locks and pins' }), CAPTURE);
    assert.equal(out.ok, true, out.message);
    const [row] = Object.values(out.state.domains.skills.skills);
    assert.deepEqual([row.name, standingOf(row).rank, row.cost, row.description], ['Lockpicking', 2, 'straining', 'Locks and pins']);
    const plain = run(makeState(), 'line:skill', line('skill', 'Sailing'), { ...CAPTURE, source: { evidence: 'rp_00000002' } });
    assert.equal(Object.values(plain.state.domains.skills.skills)[0].cost, 'free');
});

test('a + skill line with no evidence is refused, a bad cost fails whole', () => {
    assert.equal(run(makeState(), 'line:skill', line('skill', 'Sailing'), { cause: 'capture', source: null }).code, 'REFUSED');
    assert.equal(run(makeState(), 'line:skill', line('skill', 'Sailing', { cost: 'heavy' }), CAPTURE).code, 'INVALID');
});

test('a ~ train line counts a named skill\'s sessions; an unknown skill is not found', () => {
    let state = run(makeState(), 'skills.learn', { name: 'Archery', write: write() }, { cause: 'ui' }).state;
    const queries = { 'director.replyClock': { minutes: 0 } };
    const trained = run(state, 'line:train', line('train', 'archery', { sessions: '2' }), { cause: 'story', source: null, reply: { sid: 'rp_00000001' }, time: 5 * 1440, queries });
    assert.equal(trained.ok, true, trained.message);
    assert.equal(trained.result.data.v2.result.gained, 2);
    assert.equal(run(state, 'line:train', line('train', 'Swimming'), { cause: 'story', reply: { sid: 'rp_00000001' } }).code, 'NOT_FOUND');
    assert.equal(run(state, 'line:train', line('train', 'Archery', { sessions: 'lots' }), { cause: 'story', reply: { sid: 'rp_00000001' } }).code, 'INVALID');
    state = trained.state;
});

test('a ~ lesson line names a foe kind; an unknown kind is refused', () => {
    const state = run(makeState(), 'skills.learn', { name: 'Archery', write: write() }, { cause: 'ui' }).state;
    const out = run(state, 'line:lesson', line('lesson', 'Archery', { from: 'Elite' }), { cause: 'story', reply: { sid: 'rp_00000001' }, checks: { defaultDc: 15 } });
    assert.equal(out.ok, true, out.message);
    assert.equal(out.result.data.v2.result.gained, 15);
    assert.equal(run(state, 'line:lesson', line('lesson', 'Archery', { from: 'dragonkin' }), { cause: 'story', reply: { sid: 'rp_00000001' } }).code, 'INVALID');
});

test('the capture dispatch refuses a line of another kind', () => {
    const ctx = { fail: (code, message) => { throw Object.assign(new Error(message), { code }); } };
    assert.throws(() => applySkillsLine(ctx, { kind: 'check', name: 'x', labels: {} }), error => error.code === 'INVALID');
});

test('the kinds: their heads, grammars for skill and train (lesson is not taught), each under the Skills feature', () => {
    const kinds = part.kinds;
    assert.deepEqual(Object.keys(kinds).sort(), ['heal', 'hit', 'lesson', 'practice', 'rest', 'skill', 'train']);
    assert.deepEqual(kinds.skill.heads, ['+ skill', '~ skill']);
    assert.deepEqual(kinds.train.heads, ['~ train']);
    assert.equal(kinds.lesson.grammar(), '');
    assert.equal(kinds.skill.grammar(), SKILL_GRAMMAR);
    assert.ok(SKILL_GRAMMAR.startsWith('+ skill <name> | rank: <rank> | desc: <a few words>; ~ skill <name> | name: <new name> | desc: <new words> (only when {{user}} asks'));
    assert.equal(TRAIN_GRAMMAR, '~ train <skill> | sessions: <n> | who: Name');
    assert.ok(SKILL_TEACHING.includes('A new skill appears when the story teaches it, or the first time {{user}} uses a power of their own (one they find or name themselves).') && !SKILL_TEACHING.includes('straining'));
    for (const kind of Object.values(kinds)) assert.equal(kind.feature, 'skills.enabled');
});

test('the module: id skills, hidden, one capture handler, its domain, commands, queries and the Skills switch', () => {
    assert.equal(SKILLS_MODULE_ID, 'skills');
    assert.equal(skillsModule.id, 'skills');
    assert.equal(skillsModule.hidden, true);
    assert.deepEqual(Object.keys(skillsModule.capture.kinds).sort(), ['heal', 'hit', 'lesson', 'practice', 'rest', 'skill', 'train']);
    assert.equal(typeof skillsModule.capture.apply, 'function');
    assert.deepEqual(Object.keys(skillsModule.domains), ['skills']);
    assert.deepEqual(Object.keys(skillsModule.commands).sort(), ['skills.apply', 'skills.heal', 'skills.hit', 'skills.learn', 'skills.lesson', 'skills.named', 'skills.practice', 'skills.rest', 'skills.reword', 'skills.rolled', 'skills.start', 'skills.strain', 'skills.timeHeal', 'skills.train', 'skills.unroll', 'skills.use']);
    assert.deepEqual(Object.keys(skillsModule.queries).sort(), ['skills.condition', 'skills.list', 'skills.reader', 'skills.rooms', 'skills.skill']);
    assert.equal(skillsModule.features[0].id, 'skills.enabled');
    assert.equal(skillsModule.features[0].default, true);
});
