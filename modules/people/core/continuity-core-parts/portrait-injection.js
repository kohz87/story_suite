/* NPC State portrait prompts and the injection text with resolved appearance. */
import * as mechanics from '../core-mechanics.js';
import { appearanceFormByName, normalizeAppearanceModel, resolveNpcAppearance } from '../../appearance/appearance.js';
import { normalizeTerminalNpc } from '../terminal-lifecycle.js';
import { lockedAppearance } from './appearance-model.js';

export function buildNpcPortraitPrompts(rawNpc = {}, options = {}) {
    const model = normalizeAppearanceModel(rawNpc, { locked: lockedAppearance(rawNpc) });
    // (a form on their own body, a tail, keeps their kind)
    const formSpecific = Boolean(model.currentFormUnknown
        || (model.currentForm && String(model.currentForm).trim().toLocaleLowerCase() !== 'base' && appearanceFormByName(model, model.currentForm)?.body !== 'same'));
    return mechanics.buildNpcPortraitPrompts({
        ...rawNpc,
        ...(formSpecific ? { species: '', race: '' } : {}),
        appearance: resolveNpcAppearance(rawNpc),
    }, options);
}

export function buildInjection(npcs, text, turn = 0, limit = 3, behaviorCriteria = mechanics.DEFAULT_BEHAVIOR_CRITERIA, budgetTokens = mechanics.DEFAULT_INJECTION_BUDGET_TOKENS, socialGraph = null, { namedNpcIds = [], customFieldNames = [], sceneDeferred = false, awayNotes = null, gearLines = null, storyDay = null, levelOn = false } = {}) {
    // (the look as read: an everyday-self form folded into Look and Wears is no form here either)
    const resolved = (Array.isArray(npcs) ? npcs : []).map(npc => {
        const model = normalizeAppearanceModel(npc, { locked: lockedAppearance(npc) });
        return { ...normalizeTerminalNpc(npc), currentForm: model.currentForm, currentFormUnknown: model.currentFormUnknown, overallAppearance: model.overallAppearance, appearance: resolveNpcAppearance(npc) };
    });
    return mechanics.buildInjection(resolved, text, turn, limit, behaviorCriteria, budgetTokens, socialGraph, { includeAppearance: true, namedNpcIds, customFieldNames, sceneDeferred: sceneDeferred === true, awayNotes, gearLines, storyDay, levelOn: levelOn === true });
}
