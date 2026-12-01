// The UI cleanup of Story Director's screens (approved 1-3): one scene header (the Game view's hero draws the place, time and
// weather), the world-building threads feature's panels, and the Status card's own title and one-line summary.
import test from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom } from '../../../helpers/director/ui-fake-dom.js';
import { resolveData, runtime, skipReason } from './helpers/runtime.js';
import { at, calendar, headState, makeQueries, makeRunner } from './helpers/fixtures.js';
import { STATUS_CARD_ID, screens } from '../../../../modules/director/screens/index.js';
import { statusExtras, clockText } from '../../../../modules/director/screens/queries.js';
import { STATUS_SUMMARY, STATUS_TITLE, statusCardScreen } from '../../../../modules/director/screens/status-card.js';
import { worldScreen, createPeopleWidget, foldWidget } from '../../../../modules/world/world/index.js';
import { makeCalendar } from '../../../../modules/time/calendar.js';

const skip = runtime ? false : skipReason;
const squash = text => String(text ?? '').replace(/\s+/g, ' ').trim();
function draw(screen, state, { queries = makeQueries(), q = null, mount = 'screen' } = {}) {
    const { run } = makeRunner(queries);
    const doc = installFakeDom();
    doc.head = doc.createElement('head');
    const el = doc.createElement('div');
    el.setAttribute('data-ss-screen', screen.id);
    el.setAttribute('data-ss-mount', mount);
    doc.body.appendChild(el);
    const data = q ? { ok: true, q } : resolveData(screen.data, (name, args) => run(state, name, args));
    assert.equal(data.ok, true);
    const compiled = runtime.compileTemplate(screen.template);
    const warnings = [...compiled.warnings];
    runtime.renderTemplate(el, compiled, { state, q: data.q, changes: [], settings: {}, mount, screenId: screen.id, api: {} }, {
        evaluate: runtime.evaluate,
        widgets: { ...runtime.widgets, 'story-director.people': createPeopleWidget(), 'story-director.fold': foldWidget },
        formatters: { time: minutes => (Number.isInteger(minutes) ? calendar.format(minutes) : '') },
        onWarn: message => warnings.push(message),
    });
    return { el, warnings };
}
test('world: News and events and Factions are drawn only while the threads feature answers; Upcoming stays', { skip }, () => {
    const base = { world: { here: { place: null, moved: false, weather: '', people: [], present: [], chatter: [], nsd: false, hasPeople: false }, news: [], factions: [], upcoming: [], upcomingDays: 30, today: '', clockSet: false, hasNews: false, hasFactions: false, hasUpcoming: false, newsCount: 0, factionCount: 0 }, journal: null, trip: null };
    const sections = el => el.querySelectorAll('section.sd-kind').map(node => node.getAttribute('data-kind'));
    assert.deepEqual(sections(draw(worldScreen, {}, { q: { ...base, threads: null } }).el), ['here', 'upcoming']);
    assert.deepEqual(sections(draw(worldScreen, {}, { q: { ...base, threads: { on: true } } }).el), ['here', 'upcoming', 'news'], 'Factions: only once one is known');
    const known = { ...base, world: { ...base.world, hasFactions: true, factionCount: 1, factions: [{ name: 'Guild', summary: '', area: '', stance: '' }] }, threads: { on: true } };
    assert.deepEqual(sections(draw(worldScreen, {}, { q: known }).el), ['here', 'upcoming', 'news', 'factions']);
    assert.deepEqual(sections(draw(worldScreen, {}, { q: { ...known, threads: null } }).el), ['here', 'upcoming']);
    assert.equal(worldScreen.data.threads.query, 'director.threads.on');
});

test('status card: its title is "Where things stand" and its own summary slot reads "<clock time>, <place>"', () => {
    assert.equal(STATUS_TITLE, 'Where things stand');
    assert.equal(statusCardScreen.title, 'Where things stand');
    assert.equal(statusCardScreen.summary, STATUS_SUMMARY);
    assert.ok(STATUS_SUMMARY.endsWith('{{ q.status.summary }}'));
    assert.deepEqual(statusCardScreen.data.status, { query: 'director.status' });
    assert.deepEqual(statusCardScreen.mounts, ['card']);
    const tools = { query: () => null };
    const day = { time: calendar.parse('June 11, 2025, 1:30 pm', { reference: null }).abs };
    const state = (minutes, place) => ({ domains: { director: { time: { minutes } }, scene: { place: { name: place } } } });
    assert.equal(statusExtras(state(day.time, 'Bluewatch Village'), {}, tools).summary, '1:30 pm, Bluewatch Village');
    assert.equal(statusExtras(state(day.time, ''), {}, tools).summary, '1:30 pm', 'no place yet');
    assert.equal(statusExtras(state(null, 'Bluewatch Village'), {}, tools).summary, 'Bluewatch Village', 'no clock yet');
    assert.equal(statusExtras(state(null, ''), {}, tools).summary, '', 'nothing set: no summary');
    for (const [text, clock] of [['June 11, 2025, 12:00 am', '12:00 am'], ['June 11, 2025, 12:05 pm', '12:05 pm'], ['June 11, 2025, 9:00 am', '9:00 am'], ['June 11, 2025, 11:59 pm', '11:59 pm']]) {
        assert.equal(clockText(calendar, at(text)), clock, text);
    }
    // Any calendar: the pack's months and era do not matter, only the time of day.
    const custom = makeCalendar({ preset: 'custom', era: 'CY', months: [{ name: 'Dawnwane', days: 30 }, { name: 'Goldwane', days: 30 }] });
    assert.equal(clockText(custom, custom.toAbs({ year: 611, month: 1, day: 12, minutes: 13 * 60 + 30 })), '1:30 pm');
    // The place is cut by code points, never inside a character.
    const long = statusExtras(state(day.time, `${'🗼'.repeat(100)}`), {}, tools).summary;
    assert.equal(Array.from(long).length, 80);
    assert.ok(long.endsWith('…'));
    // The same text is what the card's own template reads.
    const { run } = makeRunner(makeQueries());
    assert.equal(run(headState(), 'director.status').summary, `${'9:00 am'}, Bluewatch Village`);
    assert.ok(screens.some(screen => screen.id === STATUS_CARD_ID && screen.summary === STATUS_SUMMARY));
});

test('status card: a spot with no point of its own shows its town\'s coordinates; a place unknown to the atlas shows none', () => {
    const places = { 'a:town': { id: 'a:town', name: 'Auvoth', x: 59, y: 110 }, 'a:spot': { id: 'a:spot', name: 'Gatehouse', x: null, y: null } };
    const tools = {
        query: (name, args) => {
            if (name === 'atlas.here') return { id: 'a:spot', name: 'Gatehouse', line: 'Auvoth · Gatehouse' };
            if (name === 'atlas.place') return places[args.id] ?? Object.values(places).find(place => place.name === args.name) ?? null;
            return null;
        },
    };
    const state = { domains: { director: { time: { minutes: null } }, scene: { place: { name: 'Auvoth | Gatehouse' } } } };
    assert.equal(statusExtras(state, {}, tools).coords, '59, 110');
    assert.equal(statusExtras(state, {}, { query: () => null }).coords, '', 'nothing known: none');
});
