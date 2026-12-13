// The job: checking how a world pack's greeting says the reader's character starts: `you` (`{ age?, body?, always?, outfit? }`) and `money` (the purse).
// What each may hold is the start line's own rule (core/start-line-parts/fields.js), which the greeting's card carries them in.

import { START_YOU, startFieldProblem } from '../../../core/start-line-parts/fields.js';
import { isObject } from '../core.js';

/** `greeting` at `at` ("greetings[0]"); `hasDate`: whether it or the pack gives a date; `say(field, message, code)` is rooted at `content.start`. */
export function checkGreetingYou({ you, money }, at, hasDate, say) {
    if ((you !== undefined || money !== undefined) && !hasDate) say(`${at}.date`, 'a greeting with "you" or "money" needs a date when the pack has no start.date.');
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
