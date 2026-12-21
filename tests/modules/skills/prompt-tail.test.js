// What the narrator is told about skills: the top eight with ranks, every other name (newest first) while the line stays within about 140 tokens,
// then "and N more"; no skills, no line; and a long list never pushes the wounds line out of the section.
import test from 'node:test';
import assert from 'node:assert/strict';
import { part } from '../../../modules/skills/index.js';
import { skillRow } from '../../../modules/skills/row.js';
import { estimateTokens } from '../../../core/prompt.js';

const stateOf = names => ({ domains: { skills: { skills: Object.fromEntries(names.map((name, n) => {
    const id = `sk_${String(n).padStart(8, '0')}`;
    return [id, skillRow({ id, name, rank: n < 8 ? 3 : 0, progress: n })];
})), writes: {} } } });
const told = names => part.context.tail({ state: stateOf(names) }).lines[0];
const names = (count, label = 'Craft') => Array.from({ length: count }, (_, n) => `${label} ${String.fromCharCode(97 + (n % 26))}${n}`);

test('no skills, no line; a few skills are all named with the rule for a check', () => {
    assert.deepEqual(part.context.tail({ state: { domains: {} } }).lines, []);
    assert.equal(told(['Stealth']), 'Your skills: Stealth (Expert). In a check, use one of these names when it covers the try; write + skill only for what none of them covers.');
});

test('15 skills are all named: the top eight with ranks, the rest by name, newest first', () => {
    const line = told(names(15));
    assert.match(line, /^Your skills: .*\. Also: Craft o14, Craft n13, .*, Craft i8\. In a check/u);
    assert.equal(names(15).every(name => line.includes(name)), true);
    assert.doesNotMatch(line, /more/u);
});

test('40 skills: the line stays within 140 tokens and says how many are left', () => {
    const line = told(names(40));
    assert.ok(estimateTokens(line) <= 140, `${estimateTokens(line)} tokens`);
    const more = /Also: .* and (\d+) more\./u.exec(line);
    assert.ok(more, line);
    const shown = line.slice(line.indexOf('Also: ') + 6, line.lastIndexOf(' and ')).split(', ').length;
    assert.equal(shown + Number(more[1]), 32);
    assert.ok(line.includes('Craft'), 'the newest names come first');
});

test('40 skills and a wounded reader fit the section, the wounds line whole', () => {
    const state = stateOf(names(40));
    state.domains.skills.condition = { wounds: 3, strain: 2, shield: [] };
    const { lines } = part.context.tail({ state, feature: id => id !== 'story-block.you' });
    assert.equal(lines.length, 2);
    assert.match(lines[1], /^Condition now: You: /u);
    assert.ok(estimateTokens(lines.join('\n')) <= part.context.budget, `${estimateTokens(lines.join('\n'))} tokens`);
    assert.equal(part.context.budget, 240);
});

const described = (list) => {
    const state = stateOf(list.map(([name]) => name));
    Object.values(state.domains.skills.skills).forEach((row, n) => { row.description = list[n][1]; });
    return state;
};

test('skill descriptions: a second line, top ranked first, only for skills that have one', () => {
    const state = described([['Lore', 'Old stories'], ['Cook', ''], ['Sword', 'Blades, parries and duels']]);
    const { lines } = part.context.tail({ state });
    assert.equal(lines.length, 2);
    assert.equal(lines[1], 'What your skills cover: Sword: Blades, parries and duels; Lore: Old stories.');
});

test('no description at all: no line, as before', () => {
    assert.equal(part.context.tail({ state: described([['Sword', ''], ['Lore', '']]) }).lines.length, 1);
});

test('a long description is cut at a word within 90 characters', () => {
    const long = 'Reading the room and working out what every person in it wants from you before they say it aloud ever';
    const line = part.context.tail({ state: described([['Insight', long]]) }).lines[1];
    const text = line.slice('What your skills cover: Insight: '.length, -1);
    assert.ok(text.length <= 90, text.length);
    assert.match(text, /…$/u);
    assert.doesNotMatch(text, /\b(ever|befor)…$/u);
});

test('8 described skills fit 120 tokens; 40 long ones drop the lowest, and the section stays within 240 with wounds', () => {
    const eight = described(names(8).map(n => [n, 'Everything a careful hand can do with this kind of work, in the field.']));
    const line8 = part.context.tail({ state: eight }).lines[1];
    assert.ok(estimateTokens(line8) <= 120);
    const many = described(names(40).map(n => [n, 'Everything a careful hand can do with this kind of work, in the field and at home.']));
    many.domains.skills.condition = { wounds: 3, strain: 2, shield: [] };
    const { lines } = part.context.tail({ state: many, feature: id => id !== 'story-block.you' });
    assert.ok(estimateTokens(lines[1]) <= 120);
    assert.match(lines[2], /^Condition now: /u);
    assert.ok(estimateTokens(lines.join('\n')) <= 240, 'the section stays within 240');
});
