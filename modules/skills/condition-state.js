// The condition a person keeps: { wounds, strain, shield } (the reader's sits in the skills state, a companion's in their NPC State record). `shield`
// lists the fights a shield has already turned a hit in (at most 10). A missing or wrong part reads as unhurt and fresh. Pure.

import { WOUND_MAX } from './condition-wounds.js';
import { STRAIN_MAX } from './condition-strain.js';

const MAX_FIGHTS = 10;
const MAX_FIGHT_KEY = 80;

/** The condition of someone with no harm: unhurt, fresh, no shield turn used. */
export function initialCondition() {
    return { wounds: 0, strain: 0, shield: [] };
}

function stepOf(value, max) {
    return Number.isSafeInteger(value) ? Math.min(max, Math.max(0, value)) : 0;
}

/** The stored condition, every part kept in range (a missing one is the unhurt, fresh person's). */
export function conditionOf(raw) {
    const source = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
    const shield = Array.isArray(source.shield) ? source.shield.filter(key => typeof key === 'string' && key.length <= MAX_FIGHT_KEY) : [];
    return { wounds: stepOf(source.wounds, WOUND_MAX), strain: stepOf(source.strain, STRAIN_MAX), shield: shield.slice(-MAX_FIGHTS) };
}
