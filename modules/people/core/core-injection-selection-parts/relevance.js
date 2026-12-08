/* NPC State relevance selection: scoring how relevant each person is to the current text and picking the top few. */
import { DURABLE_PROFILE_LIMITS, durableSemanticSimilarity } from '../core-relationship.js';
import { cleanList, normalizeName } from '../core-text.js';
import { countNormalizedPhrase } from '../core-merge.js';
import { KEY_RELATIONSHIP_LIMIT, keyRelationshipSubject } from '../core-keyrel.js';
import { socialGraphLabelsForNpc } from '../../social/social.js';
import { IMPORTANT_MEMORY_LIMIT } from '../core-record.js';
import { promptRoster } from '../core-identity-parts/ids.js';

export function scoreNpcRelevance(npc, text, turn = 0, socialGraph = null, allNpcs = []) {
    const haystack = normalizeName(text);
    let score = 0;
    for (const label of [npc.name, ...(npc.aliases || [])]) {
        const needle = normalizeName(label);
        if (needle && countNormalizedPhrase(haystack, needle) > 0) score += label === npc.name ? 8 : 5;
    }
    const canonicalTokens = normalizeName(npc.name).split(/\s+/).filter(Boolean);
    if (canonicalTokens.length > 1 && canonicalTokens[0].length >= 4 && countNormalizedPhrase(haystack, canonicalTokens[0]) > 0) score += 6;
    const role = normalizeName(npc.role);
    if (role && countNormalizedPhrase(haystack, role) > 0) score += 3;
    for (const entry of cleanList(npc.keyRelationships, KEY_RELATIONSHIP_LIMIT, DURABLE_PROFILE_LIMITS.keyRelationship)) {
        const subject = keyRelationshipSubject(entry);
        if (subject && countNormalizedPhrase(haystack, subject) > 0) score += 2;
    }
    for (const label of socialGraphLabelsForNpc(socialGraph, npc.id, allNpcs)) {
        const subject = normalizeName(label);
        if (subject && countNormalizedPhrase(haystack, subject) > 0) score += 2;
    }
    const goalSimilarity = npc.goal ? durableSemanticSimilarity(npc.goal, text) : 0;
    if (goalSimilarity >= 0.35) score += Math.max(1, Math.round(goalSimilarity * 4));
    const memoryMatch = cleanList(npc.memories, IMPORTANT_MEMORY_LIMIT, DURABLE_PROFILE_LIMITS.memory)
        .some(memory => durableSemanticSimilarity(memory, text) >= 0.42);
    if (memoryMatch) score += 1;
    const age = Math.max(0, Number(turn) - Number(npc.lastSeenTurn || 0));
    score += Math.max(0, 4 - age);
    // Runtime prompt-space selection is calculated from current story salience only.
    return score;
}

export function selectRelevantNpcs(npcs, text, turn = 0, limit = 3, socialGraph = null, graphRegistry = null) {
    const all = [...(npcs || [])];
    const registry = Array.isArray(graphRegistry) ? graphRegistry : all;
    // Stable sort preserves the persistent-id order for equal scores.
    // The original registry still supplies semantic identity resolution.
    return promptRoster(all)
        .map(npc => ({ npc, score: scoreNpcRelevance(npc, text, turn, socialGraph, registry) }))
        .filter(item => item.score > 0)
        .sort((a, b) => b.score - a.score)
        .slice(0, Math.max(1, limit))
        .map(item => item.npc);
}
