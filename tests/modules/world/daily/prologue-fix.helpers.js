// Packs and plays for the prologue fix tests (setting, crossing reply, jump, unborn).
import assert from 'node:assert/strict';

import { castPlans } from '../../../../modules/cast/cast/index.js';
import { aiMessage } from '../../../../testkit/index.js';
import { agrees, chronicle, dailyOf, newHost, reply } from './daily-host.helpers.js';

const person = (id, name, birthday, place = 'Highmark') => ({ id, name, kind: 'companion', birthday, canDieUnmet: true, history: `${name} lives here.`, look: 'plain', start: { place, goal: `${name} wants quiet` } });

export const packWith = ({ set = ['unrest@Highmark'], date = { year: 611, month: 10, day: 1, hour: 7 }, cast = [person('child', 'Pim', '6 9, 601')], events = undefined } = {}) => JSON.stringify({
    id: 'prologue', version: '1.0.0', name: 'Prologue', format: 4, kind: 'world', requires: { suite: '^0.1' },
    content: {
        start: { date, world: { set, facts: ['early-flood'] } },
        places: [{ name: 'Highmark', region: 'The March', x: 0, y: 0, kind: 'town' }, { name: 'Bluewatch', region: 'The March', x: 5, y: 5, kind: 'village' }],
        conditions: [{ name: 'unrest', scope: 'place', fades: 'until cleared', means: 'Crowds in the streets.' }],
        cast, ...(events ? { events } : {}),
    },
});
export { person };

/** A greeting whose start line begins the story `years` before the pack's start date, on its month, day and time. */
export const prologueGreeting = (pack, years) => {
    const { year, month, day } = JSON.parse(pack).content.start.date;
    return aiMessage(`<!-- ~ start ${year - years}-${month}-${day} -->\nThe story begins.`);
};
/** A host with the pack; with `years`, its chat opens with that greeting. */
export const host = async ({ years, pack = packWith(), spec = {} } = {}) => {
    const made = await newHost(true, spec, { modules: { 'story-director': { 'tracker.maxJump': 60 } } }, pack);
    if (years) await made.st.loadChat([prologueGreeting(pack, years)]);
    return made;
};
export const play = async (h, lines = []) => { castPlans.clear(); await h.send('Go on.', reply('The day passes.', ['~ place Highmark', ...lines])); };
export const setClock = async (h, year, month, day) => {
    const result = await h.sdk.command('director.clock', { year, month, day, minutes: 480 });
    assert.equal(result.ok, true, result.message);
};
export const unrest = h => chronicle(h).conditions?.['unrest@Highmark'] ?? null;
export const fact = h => dailyOf(h)?.facts?.['early-flood'] ?? null;
export const check = async (h, label) => { assert.deepEqual(h.store.problems(), [], label); await agrees(h, label); };
export const lastIndex = h => h.ctx.chat.length - 1;
