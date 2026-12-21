// `director.lives.draw` (after a reply whose story day moved on, sent by hook.js): one draw, however many days passed. It writes rows and the slot `now`,
// never a person: what they say and do about it is the narrator's. The first one of a chat only takes the day and the seed.

import { toSlot } from '../../../core/slot.js';
import { isTerminalNpcDeath } from '../../people/core/terminal-lifecycle.js';
import { isPersona } from '../../time/tracker/initiative.js';
import { orderedThreads } from '../../time/tracker/convert.js';
import { ask, namesPerson } from '../../time/tracker/scene.js';
import { lineKey } from '../../world/changes.js';
import { sha256 } from '../../world/hash.js';
import { canTalk } from '../can-talk.js';
import { movedOn, rowsToDrop } from './choose.js';
import { beatStands, dropBeats } from './beats-marks.js';
import { LIMITS, goalKey, readLives } from './domain.js';

export const DRAW = 'director.lives.draw';
const DAY = 1440;
const isInt = value => Number.isSafeInteger(value);

// Everyone the people store keeps, as choose.js asks about them.
function peopleOf(query, { npcs, director, persona }) {
    const agendas = orderedThreads(director).filter(thread => thread.kind === 'agenda' && thread.status === 'active').map(thread => ({ key: thread.key, fields: thread.fields ?? {} }));
    const away = new Set((ask(query, 'director.away', {}, []) ?? []).filter(row => row.away).flatMap(row => [row.name, ...(row.aliases ?? [])]).map(lineKey));
    return (ask(query, 'people.list', {}, []) ?? []).map(row => {
        const record = npcs[row.id] ?? {};
        const names = [row.name, ...(row.aliases ?? [])];
        return {
            person: row.id, goal: record.goal, seenTurn: record.lastSeenTurn, present: row.present, withYou: row.withYou, leaveOut: record.leaveOut === true,
            away: names.some(name => away.has(lineKey(name))), dead: row.lifeState === 'deceased' || isTerminalNpcDeath(record),
            player: isPersona({ key: lineKey(row.name), name: row.name, names }, persona), agenda: agendas.some(thread => namesPerson(thread, { names })), talks: canTalk(record),
        };
    });
}

/** `{ persona, beats?, at?, bands? }` (the reader's own character's name; `beats: 1` a draw since the pulse's beats, with `at` its reply's place in the chat;
 * `bands: 1` a draw since the picks spread over time, choose.js): draws who moved on since the last day drawn; nothing on the same day. When the clock went back (a reply
 * deleted, or set by hand) it draws nobody and only takes the day as it is now, so the next day that passes counts again. */
export function drawCommand(ctx, payload = {}) {
    if (ctx.cause !== 'system') return ctx.fail('REFUSED', 'Background lives go on by themselves, after a reply.');
    const read = name => { try { return ctx.read(name) ?? {}; } catch { return {}; } };
    const director = read('director');
    const { npcs = {}, turn = 0 } = read('people');
    const minutes = director.time?.minutes;
    const day = isInt(minutes) ? Math.floor(minutes / DAY) : null;
    const lives = readLives(read('lives'));
    if (day === null || lives.now?.day === day) return { summary: '', narrate: false, data: {} };
    const query = (name, args) => ctx.query(name, args);
    const added = lives.now && day > lives.now.day ? movedOn({ people: peopleOf(query, { npcs, director, persona: typeof payload.persona === 'string' ? payload.persona : '' }), lives, day, bands: payload.bands === 1 }) : [];
    const gone = rowsToDrop({ lives, added, day, goalOf: person => goalKey(npcs[person]?.goal) });
    const draft = ctx.draft('lives');
    const beats = payload.beats === 1;   // (a draw from before the beats makes no table of their marks, and keeps no place)
    for (const name of ['rows', 'told', ...(beats ? ['beats'] : [])]) draft[name] ??= {};   // (the first write of a deferred domain; the beats' marks for a slice made before them)
    if (beats) dropBeats(ctx, draft, lives, beatStands({ npcs, lives, day }));
    const kept = new Set(lives.rows.map(row => row.key).filter(key => !gone.includes(key)));
    const remove = (name, key) => { ctx.ifThere('lives', `/${name}/${key}`); delete draft[name][key]; };
    for (const key of gone) remove('rows', key);
    for (const key of Object.keys(draft.told)) if (!kept.has(key)) remove('told', key);
    // (the key is the row's own words, so a reply read again finds its told mark where a later reply put it)
    // (someone drawn again with the same goal keeps the day it was first drawn: how long a goal has stood, for a change of heart)
    const since = row => { const was = lives.rows.findLast(old => old.person === row.person && old.goal === row.goal); return was ? { since: was.since ?? was.day } : {}; };
    for (const row of added) draft.rows[`lv_${sha256(`${day}|${row.person}|${row.goal}|${row.how}`).slice(0, 8)}`] = { person: row.person, day, goal: row.goal, how: row.how, ...since(row) };
    // This reply is the first of its day: NPC State counts it once the reply is done, so the count it has now is the reply before.
    // (with the reply's place in the chat as the draw was asked for it, so the day of a memory's reply can be read: ages.js)
    const at = beats && isInt(payload.at) ? [payload.at] : [];
    const marks = [...(lives.now?.marks ?? []).map(([from, of, ...rest]) => [from, Math.min(of, day), ...rest]), [(isInt(turn) ? turn : 0) + 1, day, ...at]].slice(-LIMITS.marks);
    draft.now = toSlot({ day, seed: lives.now?.seed ?? sha256(`${ctx.rng()}`).slice(0, 12), marks });
    return { summary: '', narrate: false, data: { moved: added.length } };
}
