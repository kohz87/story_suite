// The lines the world pulse tells for three of its beats of the people you know (the fourth, a quiet moment, is breather.js's): plain, one or two lines, in
// the narrator's hands. Nobody explains it at length; the scene is never taken over.

import { fitted } from './word.js';

const TONE = Object.freeze({ '1': ', warmer for it', '-1': ', cooler for it', '0': '' });
const tone = warmth => TONE[String(Math.sign(warmth || 0))];
const ago = (days, exact = true) => `${days}${exact ? '' : ' or more'} days ago`;
const WHY = Object.freeze({ wants: () => 'from wants of their own', tie: other => `because of ${other}`, lived: () => 'after the setback they met' });

/** Something {{user}} did comes back: `name` remembers it (`teller`: someone here tied to them, who heard it from them); `warmth` the sign of the change. */
export const consequenceLine = ({ name, teller = '', words, days, warmth }, max) => fitted(said => (teller
    ? `${teller} has heard from ${name} what happened ${ago(days)}: "${said}". It shows in one thing they say or do toward {{user}}${tone(warmth)}; ${name} does not appear, and nobody explains it at length.`
    : `${name} has not forgotten what happened ${ago(days)}: "${said}". It shows in one thing they say or do toward {{user}}${tone(warmth)}; nobody explains it at length, and the scene goes on.`), words, max);

/** Someone from before: `name`, last seen `days` ago (`exact` false: at least), turns up in passing, or (`asks`) word comes that they ask after {{user}}. */
export const returnLine = ({ name, days, exact, asks }) => (asks
    ? `Word comes that ${name}, whom {{user}} last saw ${ago(days, exact)}, has been asking after {{user}}. One line tells it; ${name} does not appear.`
    : `${name}, whom {{user}} last saw ${ago(days, exact)}, turns up in passing where {{user}} is: a greeting, a word or a nod, then they go about their business unless {{user}} keeps them. Nobody explains it at length.`);

/** A change of heart: `name`'s goal no longer holds them, `why` (wants | tie, with `other` | lived); `present`: they are here. */
export const heartLine = ({ name, goal, why, other = '', present }, max) => fitted(words => (present
    ? `${name} has had a change of heart: their goal, "${words}", no longer holds them, ${WHY[why](other)}. Show it in passing, in one thing they say or do; nobody explains it at length. Then write their new goal as a change line.`
    : `Away from here, ${name} has had a change of heart: their goal, "${words}", no longer holds them, ${WHY[why](other)}. ${name} does not appear; only write their new goal as a change line.`), goal, max);
