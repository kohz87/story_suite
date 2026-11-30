// A host with a small world whose greetings carry start lines: places in two regions, a start state, a person at each place and one not born yet.
import assert from 'node:assert/strict';

import { castPlans } from '../../../../modules/cast/cast/index.js';
import { aiMessage } from '../../../../testkit/index.js';
import { agrees, chronicle, dailyOf, newHost, reply } from '../../world/daily/daily-host.helpers.js';

export { agrees, chronicle, dailyOf, reply };
const person = (id, name, birthday, place) => ({ id, name, kind: 'companion', birthday, canDieUnmet: true, history: `${name} lives here.`, look: 'plain', start: { place, goal: `${name} wants quiet` } });

export const pack = ({ date = { year: 611, month: 10, day: 1, hour: 7 } } = {}) => JSON.stringify({
    id: 'startline', version: '1.0.0', name: 'Start line', format: 4, kind: 'world', requires: { suite: '^0.1' },
    content: {
        start: { ...(date ? { date } : {}), place: 'bluewatch', world: { set: ['unrest@Bluewatch'], facts: ['early-flood'] } },
        regions: [{ id: 'march', name: 'The March' }, { id: 'sails', name: 'Thousand Sails' }],
        places: [{ id: 'bluewatch', name: 'Bluewatch', region: 'march', x: 0, y: 0, kind: 'village' }, { id: 'hulkrow', name: 'Hulkrow', region: 'sails', x: 900, y: 900, kind: 'town' }],
        conditions: [{ name: 'unrest', scope: 'place', fades: 'until cleared', means: 'Crowds in the streets.' }],
        cast: [person('officer', 'Brenna', '4 5, 570', 'Bluewatch'), person('docker', 'Odo', '4 5, 560', 'Hulkrow'), person('child', 'Pim', '6 9, 601', 'Hulkrow')],
    },
});

export const LINE = '<!-- ~ start 599-10-01 07:00 | place: Hulkrow -->';
export const OTHER = '<!-- ~ start 600-03-02 09:30 | place: Hulkrow -->';
export const greetingOf = (...texts) => {
    const message = aiMessage(texts[0]);
    message.swipes = [...texts];
    message.swipe_info = texts.map(() => ({ send_date: '', extra: {} }));
    return message;
};
export const PROSE = 'Morning comes with tar on the air.';
export const lined = line => `${line}\n${PROSE}`;

/** A host with the pack installed and, with `greetings`, a chat that opens with that greeting (and its swipes). */
export async function startHost({ greetings = null, packText = pack(), settings = { modules: { 'story-director': { 'tracker.maxJump': 3650 } } } } = {}) {
    const h = await newHost(true, {}, settings, packText);
    if (greetings) await h.st.loadChat([greetingOf(...greetings)]);
    return h;
}
export const say = async (h, lines = [], text = 'Go on.') => { castPlans.clear(); return h.send(text, reply('The day passes.', lines)); };
export const clock = h => h.sdk.query('director.time');
export const date = h => { const parts = clock(h).parts; return parts ? [parts.year, parts.month, parts.day, parts.minutes] : null; };
export const place = h => h.head().domains.scene.place.name;
export const receipts = (h, type) => h.sdk.receipts().filter(entry => entry.receipt.type === type);
export const codes = h => h.turn.problems().map(item => item.code).filter(code => code.startsWith('START_'));
export const sound = async (h, label) => { assert.deepEqual(h.store.problems(), [], label); await agrees(h, label); };

/** The state and story texts a replay must reproduce. */
export const snapshot = h => JSON.stringify(h.head().domains);
export const PACK_START = [611, 10, 1, 420];
export const LINE_START = [599, 10, 1, 420];
// A reply with no time line moves the clock on by an hour.
export const anHourOn = ([year, month, day, minutes]) => [year, month, day, minutes + 60];
