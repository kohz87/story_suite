// The ready suite in a small made-up world: Highmark, Bluewatch near it and Farhold far off, the story in Highmark at noon of June 3 (a clock and
// a place, so one reply is written first). `happen(id, extra)` writes a world event as the world's own daily step would, on the latest reply.
import assert from 'node:assert/strict';
import { readySuite, people } from './ready-suite.js';

const pack = cast => ({
    id: 'made-up', version: '1.0.0', name: 'Made up', format: 4, kind: 'world', requires: { suite: '^0.1' },
    content: {
        places: [{ name: 'Highmark', region: 'The March', x: 0, y: 0, kind: 'town' }, { name: 'Bluewatch', region: 'The March', x: 5, y: 5, kind: 'village' }, { name: 'Farhold', region: 'The Reach', x: 900, y: 900, kind: 'town' }],
        ...(cast ? { cast } : {}),
    },
});
const DAY = 1440;

const happenings = ['happenings', {
    commands: {
        'test.happen': (ctx, { id, event }) => { ctx.draft('chronicle').events[id] = { ...event, id, rev: ctx.rev }; return { summary: 'it happens', narrate: false }; },
        'test.rows': (ctx, { count }) => { const { rows } = ctx.draft('ready'); for (let i = 0; i < count; i += 1) { delete rows[Object.keys(rows).sort((a, b) => rows[a].turn - rows[b].turn)[0]]; rows[`rd_filler${String(i).padStart(2, '0')}`] = { person: 'npc_x', note: 'sec_x', day: null, turn: 100 + i, out: 'missed' }; } return { summary: '', narrate: false }; },
        'test.forget': (ctx, { id }) => { delete ctx.draft('chronicle').events[id]; return { summary: 'it is forgotten', narrate: false }; },
    },
}];

/** `secrets`, `news`: the two switches; `cast`: the pack's people. Further options: readySuite's. */
export async function newsSuite({ cast = null, secrets = false, news = true, settings = {}, records = people(), ...rest } = {}) {
    const s = await readySuite({ on: secrets, records, settings: { 'ready.news': news, 'tracker.maxJump': 60, ...settings }, parts: [happenings], ...rest });
    const installed = await s.host.packs.packs.install(JSON.stringify(pack(cast)), { origin: 'pack.json' });
    assert.equal(installed.ok, true, JSON.stringify(installed.errors));
    await s.say(['~ place Highmark | region: The March', '~ time June 3, 1200, 12:00 pm']);
    const minutes = () => s.host.head().domains.director.time.minutes;
    const happen = async (id, { daysAgo = 2, ...extra } = {}) => {
        const at = (Math.floor(minutes() / DAY) - daysAgo) * DAY;
        const event = { name: `${id} bridge falls · June ${3 - daysAgo}, 1200`, summary: 'The Lantern bridge falls into the gorge.', state: 'ongoing', since: at, updated: at, place: 'Bluewatch', factions: [], aka: [], by: `event:world.${id.slice(3)}`, reach: 'world', ...extra };
        const out = await s.host.sdk.command('test.happen', { id, event });
        assert.equal(out?.ok, true, out?.message);
        return event;
    };
    const marks = () => s.ready()?.news ?? {};
    const live = () => JSON.stringify(s.host.head().domains);
    const same = () => { const was = live(); s.host.store.rebuild(); return live() === was; };
    return { ...s, minutes, happen, forget: id => s.host.sdk.command('test.forget', { id }), marks, live, same };
}
