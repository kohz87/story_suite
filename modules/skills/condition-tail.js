// The narrator's condition line: each person (the reader as "You") whose wounds or strain are not the first stage, with their lead words. Nothing
// is said for healthy, rested people, so the tail stays short. Pure.

import { leadWords } from './condition-lead.js';

/** `entries` are { name, cond }; → "Condition now: You: wounded, tired. Sai: hurt." or '' when everyone is unhurt and fresh. */
export function conditionTail(entries) {
    const parts = (Array.isArray(entries) ? entries : [])
        .map(({ name, cond }) => ({ name: String(name ?? '').trim(), words: leadWords(cond ?? {}) }))
        .filter(({ name, words }) => name && words.length > 0)
        .map(({ name, words }) => `${name}: ${words.join(', ')}.`);
    return parts.length ? `Condition now: ${parts.join(' ')}` : '';
}
