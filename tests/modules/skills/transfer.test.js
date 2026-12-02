import test from 'node:test';
import assert from 'node:assert/strict';
import { skillLine, skillsToJson, skillsToText } from '../../../modules/skills/transfer-format.js';
import { parseSkills } from '../../../modules/skills/transfer-parse.js';
import { mergeSkills } from '../../../modules/skills/transfer-merge.js';

const archery = { id: 'sk_aaaaaaaa', name: 'Archery', rank: 'Expert', progress: 62, cost: 'straining', description: 'bow and sling' };
const lock = { id: 'sk_bbbbbbbb', name: 'Lockpicking', rank: 'Novice', progress: 0, cost: 'free', description: '' };

test('export: the .json holds name, rank, practice, description and strain cost; the text is one line a skill', () => {
    const file = JSON.parse(skillsToJson([archery, lock]));
    assert.deepEqual(file, { 'story-suite': 'skills', version: 1, skills: [
        { name: 'Archery', rank: 'Expert', progress: 62, description: 'bow and sling', cost: 'straining' },
        { name: 'Lockpicking', rank: 'Novice', progress: 0, description: '', cost: 'free' }] });
    assert.equal(skillLine(archery), 'Archery — Expert 62/100 — straining — bow and sling');
    assert.equal(skillsToText([archery, lock]), 'Archery — Expert 62/100 — straining — bow and sling\nLockpicking — Novice 0/100 — free');
    assert.equal(skillsToText([]), '');
});

test('what export writes reads back the same, as the file and as text', () => {
    const want = [archery, lock].map(({ id, ...rest }) => rest);
    assert.deepEqual(parseSkills(skillsToJson([archery, lock])), { skills: want, problems: [] });
    assert.deepEqual(parseSkills(skillsToText([archery, lock])), { skills: want, problems: [] });
});

test('the line form: practice and cost may be left out, a plain hyphen splits too, a description may hold a dash', () => {
    const { skills, problems } = parseSkills('Sailing — adept\nClimbing - Master 40/100 - very straining - rock — and ice\n\nFishing');
    assert.deepEqual(problems, []);
    assert.deepEqual(skills, [
        { name: 'Sailing', rank: 'Adept', progress: 0, cost: 'free', description: '' },
        { name: 'Climbing', rank: 'Master', progress: 40, cost: 'very straining', description: 'rock — and ice' },
        { name: 'Fishing', rank: 'Novice', progress: 0, cost: 'free', description: '' }]);
});

test('a line or entry that does not read is left out with a note, the rest is kept', () => {
    const out = parseSkills('Sailing — Admiral 10/100\nDiving — Expert 100/100\nArchery — Adept 5/100\narchery — Master\nRiding — Novice 0/100 — free — horses');
    assert.deepEqual(out.skills.map(skill => skill.name), ['Archery', 'Riding']);
    assert.equal(out.problems.length, 3);
    assert.match(out.problems[0], /Sailing.*not a rank/);
    assert.match(parseSkills('{ nope').problems[0], /not a skills file/);
    assert.match(parseSkills('{"a":1}').problems[0], /no skills/);
    assert.match(parseSkills('  ').problems[0], /no skills/);
    assert.deepEqual(parseSkills('[{"name":"Sailing","rank":"Legend","progress":50}]').skills[0].progress, 0, 'Legend has no practice');
});

test('merge: the same name (any case) updates the fields that differ, a new name is added, an identical skill is left', () => {
    const incoming = parseSkills('archery — Expert 70/100 — straining — bow and sling\nLockpicking — Novice 0/100 — free\nSailing — Adept 10/100').skills;
    const out = mergeSkills([archery, lock], incoming);
    assert.deepEqual(out.adds, ['Sailing']);
    assert.deepEqual(out.updates, [{ name: 'Archery', changes: ['practice'] }]);
    assert.deepEqual(out.same, ['Lockpicking']);
    assert.deepEqual(out.entries, [{ id: 'sk_aaaaaaaa', progress: 70 }, { name: 'Sailing', rank: 'Adept', progress: 10, cost: 'free', description: '' }]);
    assert.deepEqual(out.problems, []);
});

test('merge: more than forty skills is refused as a whole', () => {
    const many = Array.from({ length: 41 }, (_, at) => ({ name: `S${at}`, rank: 'Novice', progress: 0, cost: 'free', description: '' }));
    assert.equal(mergeSkills([], many).problems.length, 1);
    assert.equal(mergeSkills([], many.slice(0, 40)).problems.length, 0);
});
