// The job: checking how a world pack's greeting says the reader's character starts: `you` (`{ age?, body?, always?, outfit? }`), `money` (the purse), `skills` and `items`.
// What each may hold is the start line's own rule (core/start-line-parts/fields.js and given.js), which the greeting's card carries them in.

import { START_YOU, startFieldProblem } from '../../../core/start-line-parts/fields.js';
import { START_GIVEN, startGivenProblem } from '../../../core/start-line-parts/given.js';
import { isObject } from '../core.js';

/** `greeting` at `at` ("greetings[0]"); `hasDate`: whether it or the pack gives a date; `say(field, message, code)` is rooted at `content.start`. */
export function checkGreetingYou({ you, money, ...greeting }, at, hasDate, say) {
    const lists = Object.keys(START_GIVEN).filter(list => greeting[list] !== undefined);
    if ((you !== undefined || money !== undefined || lists.length) && !hasDate) say(`${at}.date`, `a greeting with ${lists.length ? `"${lists[0]}"` : '"you" or "money"'} needs a date when the pack has no start.date.`);
    for (const list of lists) {
        const wrong = startGivenProblem(list, greeting[list]);
        if (wrong) say(`${at}.${list}${wrong.at === null ? '' : `[${wrong.at}]`}`, `${wrong.at === null ? list : `this ${START_GIVEN[list].word}`} ${wrong.message}`);
    }
    const why = money === undefined ? '' : startFieldProblem('money', money);
    if (why) say(`${at}.money`, `money (the purse this opening starts with) ${why}`);
    if (you === undefined) return;
    const fields = Object.keys(START_YOU);
    if (!isObject(you)) return say(`${at}.you`, 'you must be { "age": 35, "body": "…", "always": "…", "outfit": "…" } (each may be left out).');
    for (const [key, value] of Object.entries(you)) {
        if (!fields.includes(key)) { say(`${at}.you.${key}`, `"${key}" is not a field of a greeting's you (${fields.join(', ')}).`, 'UNKNOWN_FIELD'); continue; }
        const problem = startFieldProblem(key, value);
        if (problem) say(`${at}.you.${key}`, `${key} ${problem}`);
    }
}
