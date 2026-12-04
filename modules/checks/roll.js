// The modifier parts of one check: the actor's standalone bonuses (its stat, and each topic the words fall under), NPC State's social answer
// (one part per reason), and the clamp to the most a check's modifiers may add. Each part is { source, ref, reason, amount }. Pure.

import { topicsOf } from './topics.js';

export const MOD_LIMIT = 30;
const isRecord = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const isInt = value => Number.isSafeInteger(value);
const clip = (text, max) => String(text ?? '').slice(0, max);

/** The standalone parts: bonuses[stat] and each distinct matching `topic:<name>` once, the non-zero ones only. */
export function standaloneParts(actor, stat, words) {
    const bonuses = isRecord(actor?.bonuses) ? actor.bonuses : {};
    const parts = [];
    if (isInt(bonuses[stat]) && bonuses[stat] !== 0) parts.push({ source: 'standalone', ref: stat, reason: `${stat} bonus`, amount: bonuses[stat] });
    for (const topic of topicsOf(words)) {
        const key = `topic:${topic}`;
        if (isInt(bonuses[key]) && bonuses[key] !== 0) parts.push({ source: 'standalone', ref: key, reason: `${topic} bonus`, amount: bonuses[key] });
    }
    return parts;
}

/**
 * NPC State's `npc.socialModifier` answer → parts, one per reason. A modifier whose reasons do not add up to its `mod` is kept whole as one
 * part, so the parts always sum to what NPC State said. No answer (or a zero one) → [].
 */
export function socialParts(answer) {
    if (!isRecord(answer) || !isInt(answer.mod) || answer.mod === 0 || !Array.isArray(answer.reasons)) return [];
    const parts = answer.reasons.filter(reason => isRecord(reason) && isInt(reason.value) && reason.value !== 0)
        .map(reason => ({ source: 'social', ref: null, reason: clip(reason.text, 120) || 'how they feel about you', amount: reason.value }));
    if (parts.reduce((sum, part) => sum + part.amount, 0) === answer.mod) return parts;
    const whole = clip(`${answer.name ?? 'they'} ${answer.skill ?? ''}`.trim(), 120) || 'how they feel about you';
    return [{ source: 'social', ref: null, reason: whole, amount: answer.mod }];
}

/** The parts clamped to ±MOD_LIMIT: a `cap` part is added for the difference when they go over. → { parts, mod }. */
export function combine(parts) {
    const sum = parts.reduce((total, part) => total + part.amount, 0);
    const mod = Math.max(-MOD_LIMIT, Math.min(MOD_LIMIT, sum));
    return mod === sum ? { parts, mod } : { parts: [...parts, { source: 'cap', ref: null, reason: `held to ${MOD_LIMIT}`, amount: mod - sum }], mod };
}
