import test from 'node:test';
import assert from 'node:assert/strict';
import { numbersOf } from '../../../modules/checks/numbers-read.js';
import { WOUND_STAGES, woundWord } from '../../../modules/skills/condition-wounds.js';
import { STRAIN_STAGES, strainWord, restStrain } from '../../../modules/skills/condition-strain.js';
import { initialCondition, conditionOf } from '../../../modules/skills/condition-state.js';
import { addWounds, addStrain, restCond } from '../../../modules/skills/condition-change.js';
import { tryEffects, strainPart, applyTry } from '../../../modules/skills/condition-try.js';
import { applyHit } from '../../../modules/skills/condition-hit.js';
import { healSteps } from '../../../modules/skills/condition-heal-time.js';

const NUMBERS = numbersOf(null);

test('the wound and strain ladders name their stages and clamp out-of-range stages to the ends', () => {
    assert.deepEqual(WOUND_STAGES, ['Unhurt', 'Scratched', 'Hurt', 'Wounded', 'Badly wounded', 'Down']);
    assert.deepEqual(STRAIN_STAGES, ['Fresh', 'Tired', 'Strained', 'Spent']);
    assert.deepEqual([woundWord(0), woundWord(4), woundWord(5), woundWord(9), woundWord(-2)], ['Unhurt', 'Badly wounded', 'Down', 'Down', 'Unhurt']);
    assert.deepEqual([strainWord(0), strainWord(3), strainWord(7), strainWord(Number.NaN)], ['Fresh', 'Spent', 'Spent', 'Fresh']);
});

test('a rest: a night is Fresh, a short rest one step down and never below Fresh, anything else changes nothing', () => {
    assert.deepEqual([restStrain(3, 'night'), restStrain(3, 'short'), restStrain(0, 'short'), restStrain(2, 'weekend')], [0, 2, 0, 2]);
    assert.deepEqual(restCond({ wounds: 2, strain: 3, shield: [] }, 'short'), { wounds: 2, strain: 2, shield: [] });
});

test('a condition is read whole: missing parts are unhurt and fresh, out-of-range steps are clamped, the shield list keeps ten fights', () => {
    assert.deepEqual(conditionOf(undefined), initialCondition());
    assert.deepEqual(conditionOf({ wounds: 99, strain: -4, shield: ['a', 3] }), { wounds: 5, strain: 0, shield: ['a'] });
    const fights = Array.from({ length: 12 }, (_, at) => `f${at}`);
    assert.deepEqual(conditionOf({ shield: fights }).shield, fights.slice(2));
});

test('changes report only the step they really moved (a clamped change is not counted in full)', () => {
    assert.deepEqual(addWounds({ wounds: 4, strain: 0, shield: [] }, 5), { cond: { wounds: 5, strain: 0, shield: [] }, applied: 1 });
    assert.deepEqual(addWounds({ wounds: 0, strain: 0, shield: [] }, -2).applied, 0);
    assert.equal(addStrain({ wounds: 0, strain: 3, shield: [] }, 1).applied, 0);
    assert.equal(addStrain({ wounds: 0, strain: 1, shield: [] }, 2).cond.strain, 3);
});

test('a try costs its Strain cost in steps; at Spent a straining skill is two steps harder and a bad result costs a wound step', () => {
    assert.deepEqual(tryEffects({ strain: 0, cost: 'straining', band: 'success', numbers: NUMBERS }), { strainSteps: 1, edge: 0, badWoundSteps: 0 });
    assert.deepEqual(tryEffects({ strain: 1, cost: 'very straining', band: 'great', numbers: NUMBERS }), { strainSteps: 2, edge: 0, badWoundSteps: 0 });
    assert.deepEqual(tryEffects({ strain: 3, cost: 'straining', band: 'failure', numbers: NUMBERS }), { strainSteps: 1, edge: -2, badWoundSteps: 1 });
    assert.deepEqual(tryEffects({ strain: 3, cost: 'straining', band: 'at a cost', numbers: NUMBERS }), { strainSteps: 1, edge: -2, badWoundSteps: 0 });
    assert.deepEqual(tryEffects({ strain: 3, cost: 'free', band: 'failure', numbers: NUMBERS }), { strainSteps: 0, edge: 0, badWoundSteps: 0 });
    assert.equal(strainPart(tryEffects({ strain: 0, cost: 'free', band: 'failure', numbers: NUMBERS })), null);
    assert.deepEqual(strainPart(tryEffects({ strain: 3, cost: 'straining', band: 'great', numbers: NUMBERS })), { source: 'strain', ref: null, reason: 'Spent', amount: -2 });
});

test('applyTry adds the strain, then the wounds of a bad result, and leaves the rest alone', () => {
    const out = applyTry({ cond: { wounds: 1, strain: 3, shield: [] }, cost: 'very straining', band: 'failure', numbers: NUMBERS });
    assert.deepEqual(out.cond, { wounds: 2, strain: 3, shield: [] });
    assert.equal(out.effects.edge, -2);
});

test('a hit lands one step lighter with armour; a shield turns the first hit in each fight and no more', () => {
    assert.deepEqual(applyHit({ steps: 2, armour: true, fight: 'a' }), { steps: 1, shield: [] });
    assert.deepEqual(applyHit({ steps: 1, armour: true, fight: 'a' }), { steps: 0, shield: [] });
    assert.deepEqual(applyHit({ steps: 2, shieldHeld: true, shield: [], fight: 'a' }), { steps: 0, shield: ['a'] });
    assert.deepEqual(applyHit({ steps: 2, armour: true, shieldHeld: true, shield: ['a'], fight: 'a' }), { steps: 1, shield: ['a'] });
    assert.deepEqual(applyHit({ steps: 2, armour: true, shieldHeld: true, shield: ['a'], fight: 'b' }), { steps: 0, shield: ['a', 'b'] });
    assert.deepEqual(applyHit({ steps: 0, armour: true, fight: 'a' }), { steps: 0, shield: [] });
});

test('healing by time: a wound step each time the story clock passes another span of days, however the time is cut', () => {
    const DAY = 1440;
    assert.deepEqual([healSteps(0, 7 * DAY, 3), healSteps(0, 2 * DAY, 3), healSteps(DAY, 0, 3), healSteps(0, 5 * DAY, 0)], [2, 0, 0, 5]);
    // (twelve six-hour spans pass one three-day mark and heal one step, as one three-day span does)
    const slices = Array.from({ length: 12 }, (_, at) => healSteps(at * 360, (at + 1) * 360, 3));
    assert.equal(slices.reduce((sum, steps) => sum + steps, 0), 1);
});
