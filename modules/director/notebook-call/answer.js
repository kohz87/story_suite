// The made-up secret call's answer: SECRET and CLUE lines read strictly, and the same lines hidden in Diagnostics › Model calls.

import { withoutReasoning } from '../../../core/capture.js';
import { OTHERS_LABEL } from './prompt.js';

const SECRET_MIN = 20;
const SECRET_MAX = 300;
const CLUE_MIN = 12;
const CLUE_MAX = 120;
const LINE = /^(SECRET|CLUE)\s*:\s*(.*)$/iu;
const ASKED = /Answer with exactly these three lines:|^\s*(?:[-*•]\s*)?(?:\*\*)?CLUE\s*:/imu;   // (the call's own request, or an answer with a clue line)
const TEMPLATE = /^one (?:or two )?sentences?\b.*\bcharacters$/iu;   // (the request's own "SECRET: one or two sentences, at most 300 characters")

// Words two texts may share however plain the clue is (the person's own name words are left out too).
const COMMON = new Set(['never', 'always', 'there', 'their', 'about', 'would', 'could', 'should', 'which', 'where', 'other', 'every', 'after', 'before', 'still', 'being', 'these', 'those', 'while', 'under', 'again']);
// Name words that cannot lead a clue alone ("Tom of the Mill": "of" and "the").
const JOINERS = new Set(['the', 'of', 'de', 'du', 'da', 'la', 'le', 'van', 'von', 'al', 'el', 'bin', 'ibn']);

// A line without bullets and bold marks, as the lines are matched.
const plain = line => line.replace(/\*\*|__/gu, '').replace(/^\s*(?:[-*•]|\d+[.)])\s*/u, '').trim();
const words = text => new Set((String(text).toLowerCase().match(/\p{L}{5,}/gu) ?? []));
const escape = text => text.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&');

/**
 * `{ text, clues }` from the model's answer, or null: exactly one SECRET of 20–300 characters, kept with the clues that pass (none at all is a secret with no clue):
 * each 12–120 characters, starting with `name` or one word of it, and sharing no five-letter word with the secret but the name's own (possessives too) and COMMON.
 */
export function readNotebookAnswer(answer, name) {
    const secrets = [];
    const clues = [];
    for (const raw of withoutReasoning(String(answer ?? '')).split(/\r?\n/u)) {
        const match = LINE.exec(plain(raw));
        if (!match) continue;
        (match[1].toUpperCase() === 'SECRET' ? secrets : clues).push(match[2].trim());
    }
    if (secrets.length !== 1 || secrets[0].length < SECRET_MIN || secrets[0].length > SECRET_MAX) return null;
    const full = String(name ?? '').trim().toLowerCase();
    const own = full.match(/\p{L}+/gu) ?? [];
    const leads = [full, ...own.filter(word => word.length >= 2 && !JOINERS.has(word))].filter(Boolean);
    // (a clue starts with the name, or one word of it, as a whole word: "Mara" never leads "Marathon")
    const lead = leads.length ? new RegExp(`^(?:${leads.map(escape).join('|')})(?!\\p{L})`, 'u') : null;
    const free = new Set([...COMMON, ...own, ...own.map(word => `${word}s`)]);
    const used = new Set([...words(secrets[0])].filter(word => !free.has(word)));
    const kept = [...new Set(clues)].filter(clue => clue.length >= CLUE_MIN && clue.length <= CLUE_MAX && lead?.test(clue.toLowerCase()) && ![...words(clue)].some(word => used.has(word)));
    return { text: secrets[0], clues: kept.slice(0, 2) };
}

const OTHERS_LINE = new RegExp(`${escape(OTHERS_LABEL)}[^\\r\\n]*`, 'gu');
const flex = text => new RegExp(String(text).trim().split(/\s+/u).map(part => part.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&')).join('\\s+'), 'giu');

/**
 * `text` with every stored text in `hidden` (the made-up secrets and clues not told yet) replaced by "(hidden)", and, when `lines` (the call is running, or the text is the
 * request's own), the value of each SECRET and CLUE line too; and always the request's line of the other made-up secrets. Other modules' SECRET lines (the arc plan's) are left as logged.
 */
export function hideNotebook(text, hidden = [], lines = false) {
    if (typeof text !== 'string' || !text) return text;
    let out = !lines && !ASKED.test(text) ? text : text.split(/(\r?\n)/u).map(part => {
        const match = LINE.exec(plain(part));
        return match && !TEMPLATE.test(match[2].trim()) ? `${match[1].toUpperCase()}: (hidden)` : part;
    }).join('');
    for (const secret of hidden) if (typeof secret === 'string' && secret.trim().length >= CLUE_MIN) out = out.replace(flex(secret), '(hidden)');
    // (the request's line of the other made-up secrets, told ones too, wherever it shows: its words are cut, so the whole texts above may miss them)
    return out.includes(OTHERS_LABEL) ? out.replace(OTHERS_LINE, `${OTHERS_LABEL} (hidden)`) : out;
}
