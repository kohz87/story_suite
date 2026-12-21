// Before a reply, with a switch on: picks at most one secret or piece of world news, sends its request as one kept line and the step that stores it. The text
// is read from the stored person, the notebook or the chronicle for this one prompt and goes nowhere else. On a Continue nothing is stored; the same request
// goes again while that reply has not answered it. The secrets are the notebook's (notebook/read.js secretsOf): a pack one or a made-up one, the live ones.

import { slotValue } from '../../../core/slot.js';
import { ASK, dayOf } from './ask-command.js';
import { goneMarks } from './events.js';
import { newsOffers } from './news-read.js';
import { givenUp, pickAsk } from './pick.js';
import { ASKED } from './queries.js';
import { readReady } from './domain.js';
import { cluesShow } from '../notebook/clues.js';
import { readNotebook } from '../notebook/domain.js';
import { isMade, secretsOf } from '../notebook/read.js';
import { secretText, toldIn } from './read.js';
import { clockNow, skipFor } from './skip.js';
import { newsText, requestText } from './wording.js';

const kept = text => [{ text, keep: true }];
const secretLines = (state, row, name, continued = false) => {
    const text = secretText(state, row.person, row.note);
    return text ? kept(requestText({ name, text, id: row.note, continued, made: isMade(row.note) })) : [];
};

// A Continue: the same request again, with its own last line, while the reply it goes on has neither told nor held it.
function askAgain(view, { on, news }, open) {
    const { state } = view;
    const asked = view.query(ASKED, {});
    if (asked?.event && news) {
        const event = newsOffers(view, {}).find(item => item.id === asked.event);
        return event ? { lines: kept(newsText({ ...event, continued: true })) } : undefined;
    }
    if (!asked?.person || !on) return undefined;
    return { lines: secretLines(state, asked, open().find(row => row.person === asked.person)?.name ?? state.domains.people.npcs[asked.person].name ?? '', true) };
}

export function askHook(view, info) {
    const settings = view.settings() ?? {};
    const switches = { on: settings.on === true, news: settings.news === true };
    if (!switches.on && !switches.news) return undefined;
    const { state } = view;
    // (no NPC State: nobody; the people here, each with their next secret not yet told)
    // (how many are live, the setting `live`, read now: the step stores whom it asked for, so a Re-read never asks again)
    const open = () => (switches.on ? secretsOf(state, (name, args) => view.query(name, args), { clues: cluesShow(view, state), live: settings.live }).filter(row => row.present) : []);
    if (info?.type === 'continue') return askAgain(view, switches, open);
    if (info?.commit === false) return undefined;
    const people = open();
    const slice = state?.domains?.ready;
    const { rows, news: marks, signs } = readReady(slice);
    const before = slotValue(slice?.now);
    const at = view.chat.length - (info?.type === 'swipe' ? 1 : 0);
    const turn = (before?.turn ?? 0) + 1;
    const drop = givenUp({ rows, marks, turn });
    const gone = goneMarks(marks, state?.domains?.chronicle?.events);
    const offers = () => (switches.news ? newsOffers(view, { ...marks, ...Object.fromEntries(drop.map(id => [id, true])) }) : []);
    const skip = skipFor(state, before);
    // (a clue counts as a sign: the next request waits three replies after it)
    const shown = { ...signs, ...readNotebook(state?.domains?.notebook).clues };
    const pick = skip ? { why: skip } : pickAsk({ people, rows, turn, day: dayOf(clockNow(state)), told: toldIn(state), news: offers, signs: shown });
    if (!slice && !people.length && !pick.event) return undefined;   // (a story with nothing to tell yet stores nothing)
    const lines = pick.event ? kept(newsText(pick.event)) : pick.person ? secretLines(state, pick, pick.name) : [];
    const asked = pick.event ? { event: pick.event.id } : lines.length ? { person: pick.person, note: pick.note } : { why: pick.why ?? 'none' };
    return { lines, commands: [{ type: ASK, payload: { at, ...asked, ...(drop.length ? { drop } : {}), ...(gone.length ? { gone } : {}) } }] };
}
