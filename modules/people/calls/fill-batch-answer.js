/* NPC State batched fill-in (role: fill-in-batch-answer). Reads one person's answer out of a batch call's keyed reply. */

import { parseScanJson } from '../core/core.js';

// The answer of one person: the value under their id, else under their name when no other member has that name or owns that key; as a scan result of its own, or null.
export function answerFor(parsed, request, npc, members) {
    const lower = value => String(value).toLowerCase();
    const namesOf = (req, existing) => new Set([req.label, existing?.name].filter(Boolean).map(lower));
    const mine = namesOf(request, npc);
    const ids = new Set(members.map(member => member.request.npcId));
    const sole = name => members.filter(member => namesOf(member.request, member.existing).has(lower(name))).length === 1;
    const key = Object.keys(parsed).find(name => name === request.npcId) ?? Object.keys(parsed).find(name => name !== 'npcs' && !ids.has(name) && mine.has(lower(name)) && sole(name));
    const value = key === undefined ? null : parsed[key];
    if (!value || typeof value !== 'object' || !Array.isArray(value.npcs)) return null;
    try { return parseScanJson(JSON.stringify(value)); } catch { return null; }
}
