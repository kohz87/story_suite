// The shipped Arsveil-Type0 cast come looking for the reader: each of the eleven has phrases that draw them (`drawnTo`) and likes and dislikes
// (`tastes`) inside NPC State's limits; one whose phrase names the party's region sets out or arrives; nobody does before 1 October 611.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { createHost } from '../../testkit/index.js';
import { createFakeModel } from '../../testkit/model.js';
import { castPlans } from '../../modules/cast/cast/index.js';
import { createModule } from '../../modules/director/module.js';
import { castTastes } from '../../modules/people/dossier/cast-dossier-parts/entry-lists.js';
import { buildCard } from '../../packs/card-build.js';
import { greetingOf, reply } from '../modules/time/start-line/start.helpers.js';

const WORLD = readFileSync(new URL('../../examples/packs/arsveil-type0/pack.json', import.meta.url), 'utf8');
const { content } = JSON.parse(WORLD);
const CARD = JSON.parse(buildCard(JSON.parse(WORLD)).json).data;
const settle = () => castPlans.idle();

async function story(t, n, answer, world = WORLD) {
    t.mock.method(console, 'warn', () => {});
    const model = createFakeModel(Array.from({ length: 12 }, () => answer));
    let host = null;
    const module = createModule({ host: { settings: id => host?.sdk.settings(id) ?? null, substitute: text => host?.sdk.substitute(text), callModel: request => host.sdk.callModel(request), chat: () => host.ctx.chat } });
    host = await createHost({ callModel: model, modules: [module], settings: { modules: { 'story-director': { 'tracker.maxJump': 3650 } }, features: { 'story-director.pulse': false } } });
    t.after(() => host.close());
    const installed = await host.packs.packs.install(world, { origin: 'pack.json' });
    assert.equal(installed.ok, true, JSON.stringify(installed.errors));
    castPlans.clear();
    await host.st.loadChat([greetingOf('<!-- ~ start CY 611-10-01 15:00 | place: Bluewatch Village -->\nThe gate.', ...CARD.alternate_greetings)]);
    if (n) await host.st.swipeTo(0, n);
    const say = async (lines, text = 'The day goes on.') => { await host.send('Go on.', reply(text, lines)); await settle(); };
    const person = id => host.head().domains.cast.people[`arsveil-type0:${id}`];
    return { host, model, say, person };
}

test('each of the eleven but the Flame Saintess has a region that draws them, and all have tastes NPC State keeps whole', () => {
    const regions = new Set(content.regions.map(region => region.name));
    for (const one of content.cast) {
        // (The Flame Saintess has never walked a road: only her own cathedral and city's fire draw her, never the region.)
        assert.equal(one.drawnTo.some(phrase => regions.has(phrase)), one.id !== 'flame-saintess', `${one.name}: a region of this world`);
        const kept = castTastes(one.tastes);
        assert.deepEqual(kept.map(row => [row.item, row.sign === '+', row.from]), one.tastes.map(row => [row.item, row.like, row.why]), `${one.name}: nothing cut or dropped`);
        assert.ok(kept.some(row => row.sign === '+') && kept.some(row => row.sign === '-'), `${one.name}: likes and dislikes`);
    }
});

const PULL = '> cast heir | word of the traveller who asks after the Emperor';
const CAPITAL = '~ place Highmark Capital / Civic Ward';

test('an unmet person whose region the party is in comes looking for them; without the phrases they never do', async t => {
    const plain = JSON.parse(WORLD);
    for (const one of plain.content.cast) delete one.drawnTo;
    for (const [world, comes] of [[WORLD, true], [JSON.stringify(plain), false]]) {
        const { host, model, say, person } = await story(t, 0, PULL, world);
        await say([CAPITAL]);
        await say(['! time +1d']);
        assert.ok(model.calls.some(call => /- heir \|/.test(call.prompt)), 'the planner is told of them');
        await say([], 'A traveller asks the way. "Elwyn," says the traveller, when asked for a name.');   // (a meeting counts only if the reply shows the person)
        const heir = person('heir');
        assert.equal(Boolean(heir.coming?.length || heir.met), comes, comes ? 'sets out or arrives' : 'stays away');
        const live = JSON.stringify(host.head());
        host.store.rebuild();
        assert.equal(JSON.stringify(host.head()), live, 'replay equals live');
    }
});

test('in the Hollow-born opening nobody sets out before 1 October 611', async t => {
    const { host, model, say, person } = await story(t, 1, PULL);
    await say([CAPITAL]);
    for (let i = 0; i < 3; i += 1) await say(['! time +365d']);
    await say([]);
    assert.ok(host.sdk.query('director.time').parts.year < 611);
    assert.equal(model.calls.some(call => /- heir \|/.test(call.prompt)), false, 'the planner is not told of them');
    for (const { id } of content.cast) assert.equal(Boolean(person(id)?.coming?.length || person(id)?.met), false, id);
});

test('a chat begun before the pack had its dates: nobody comes looking before they are in the story either', async t => {
    const old = JSON.parse(WORLD);
    old.version = '0.1.19';
    for (const one of old.content.cast) { delete one.appears; delete one.drawnTo; }
    const n = content.start.greetings.findIndex(greeting => greeting.label === '593 prologue');   // greeting n is the chat's swipe n
    assert.ok(n > 0);
    const { host, say, person } = await story(t, n, PULL, JSON.stringify(old));
    await say(['~ time October 1, 608, 08:00 am', CAPITAL]);
    assert.equal((await host.packs.packs.install(WORLD, { origin: 'pack.json' })).ok, true);
    for (let day = 2; day < 6; day += 1) await say([`~ time October ${day}, 608, 08:00 am`], 'A traveller asks the way. "Elwyn," says the traveller.');
    assert.equal(person('heir')?.ver, JSON.parse(WORLD).version, 'the update was taken');
    assert.deepEqual([person('heir').met, person('heir').coming ?? null], [null, null]);
});
