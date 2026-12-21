// The made-up secret call's answer: SECRET and CLUE lines read strictly, and the same lines hidden in Diagnostics › Model calls.

import { withoutReasoning } from '../../../core/capture.js';

const SECRET_MIN = 20;
const SECRET_MAX = 300;
const CLUE_MIN = 12;
const CLUE_MAX = 120;
const LINE = /^(SECRET|CLUE)\s*:\s*(.*)$/iu;
const ASKED = /Answer with exactly these three lines:|^\s*(?:[-*•]\s*)?(?:\*\*)?CLUE\s*:/imu;   // (the call's own request, or an answer with a clue line)
const TEMPLATE = /^one (?:or two )?sentences?\b.*\bcharacters$/iu;   // (the request's own "SECRET: one or two sentences, at most 300 characters")

// A line without bullets and bold marks, as the lines are matched.
const plain = line => line.replace(/\*\*|__/gu, '').replace(/^\s*(?:[-*•]|\d+[.)])\s*/u, '').trim();
const words = text => new Set((String(text).toLowerCase().match(/\p{L}{5,}/gu) ?? []));

/** `{ text, clues }` from the model's answer, or null: exactly one SECRET of 20–300 characters and at least one clue of 12–120 that starts with `name` and shares no 5-letter word with it. */
export function readNotebookAnswer(answer, name) {
    const secrets = [];
    const clues = [];
    for (const raw of withoutReasoning(String(answer ?? '')).split(/\r?\n/u)) {
        const match = LINE.exec(plain(raw));
        if (!match) continue;
        (match[1].toUpperCase() === 'SECRET' ? secrets : clues).push(match[2].trim());
    }
    if (secrets.length !== 1 || secrets[0].length < SECRET_MIN || secrets[0].length > SECRET_MAX) return null;
    const used = words(secrets[0]);
    const lead = String(name ?? '').trim().toLowerCase();
    const kept = [...new Set(clues)].filter(clue => clue.length >= CLUE_MIN && clue.length <= CLUE_MAX && lead && clue.toLowerCase().startsWith(lead) && ![...words(clue)].some(word => used.has(word)));
    return kept.length ? { text: secrets[0], clues: kept.slice(0, 2) } : null;
}

const flex = text => new RegExp(String(text).trim().split(/\s+/u).map(part => part.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&')).join('\\s+'), 'giu');

/**
 * `text` with every stored text in `hidden` (the made-up secrets and clues not told yet) replaced by "(hidden)", and, when `lines` (the call is running, or the text is the
 * request's own), the value of each SECRET and CLUE line too. Other modules' SECRET lines (the arc plan's) are left as logged.
 */
export function hideNotebook(text, hidden = [], lines = false) {
    if (typeof text !== 'string' || !text) return text;
    let out = !lines && !ASKED.test(text) ? text : text.split(/(\r?\n)/u).map(part => {
        const match = LINE.exec(plain(part));
        return match && !TEMPLATE.test(match[2].trim()) ? `${match[1].toUpperCase()}: (hidden)` : part;
    }).join('');
    for (const secret of hidden) if (typeof secret === 'string' && secret.trim().length >= CLUE_MIN) out = out.replace(flex(secret), '(hidden)');
    return out;
}
