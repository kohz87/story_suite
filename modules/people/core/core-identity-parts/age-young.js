/* NPC State identity: an age they look, given in a child's or a teen's words, as the number the dossier keeps ("early teens" → "~13"). Kept as words it was lost
   on save, or stored as an adult's ("young girl" as ~18 to ~29). Only for what is new: a story line under the rule mark `youngLooks`, a model's answer as it arrives, the reader's edit. */
import { CHILD } from './child-words.js';

const DIGITS = /\d+(?!\d|st\b|nd\b|rd\b|th\b|\s*(?:months?|weeks?|days?|hundreds?|thousands?|centur|decades?))/g;
const WORDS = ['two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen']
    .map((word, i) => [new RegExp(`(?<!ty[ -])\\b${word}\\b(?! (?:hundred|thousand|centur|decade|month|week|day))`), i + 2]);
const GROWN = /\b(?:eighteen|nineteen|(?:twen|thir|for|fif|six|seven|eigh|nine)ty)\b/;
const NOT_YET = /(?:<|\b(?:not yet|nearly|almost|under|below|less than))\s*(?:18|eighteen)\b/;
const LOOKS = [[/toddler|infant|newborn|\bbab(?:y|ies)\b/, 3], [/\bpre-?teen|\btween/, 11], [/\bearly[- ]teen/, 13], [/teen|adolescen/, 15],
    [/\b(?:man-?)?child|\bkid|\blittle one|\b(?:little|small|wee) (?:girl|boy|lass|lad)|реб|дет|малыш|孩|童|幼|子供|子ども|こども|아이|어린|아동|꼬마|유아/, 8]];

/** "~N" under 18 for an age a child or a teen has or looks (the lowest number said, else what the words mean: a girl or a boy ~15), else ''. */
export function youngAge(value) {
    const text = String(value ?? '').normalize('NFKC').toLowerCase().replace(/(\d),(?=\d{3}\b)/g, '$1');
    if (/\b(?:no longer|not an?)\b/.test(text)) return '';
    if (NOT_YET.test(text)) return '~17';
    const said = [...(text.match(DIGITS) ?? []).map(Number), ...WORDS.filter(([word]) => word.test(text)).map(([, years]) => years)];
    if (said.length) return Math.min(...said) < 18 ? `~${Math.min(...said)}` : '';
    return GROWN.test(text) || !(CHILD.test(text) || /\b(?:girl|boy)ish\b/.test(text)) ? '' : `~${LOOKS.find(([words]) => words.test(text))?.[1] ?? 15}`;
}

/** A model's row about a person with such an apparent age as its number; a child's word as their age ("teenager") or gender gives one when the row has none. */
export function withYoungAge(row) {
    const apparentAge = youngAge(String(row.apparentAge ?? '').trim() || (CHILD.test(row.age ?? '') && !/\d/.test(row.age) ? row.age : row.gender || row.sex));
    return apparentAge ? { ...row, apparentAge } : row;
}
