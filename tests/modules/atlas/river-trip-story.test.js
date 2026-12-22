// A trip along a river on the real host (rule mark `bankPace`): Thousand Sails to Oxbow Court, 95 km, is 5 days on foot and 3 by boat; live, rebuild,
// swipe, Re-read, a trip taken up again mid-river, an unmarked reply that keeps its 3 days; what the narrator, the atlas and the pulse step say.
import test from 'node:test';
import assert from 'node:assert/strict';

import { createHost } from '../../../testkit/index.js';
import { createModule } from '../../../modules/director/module.js';
import { routeBetween } from '../../../ui/select/world-route.js';
import { BLUEWATCH_GAME, BLUEWATCH_WORLD } from '../../fixtures/director/bluewatch.js';
import { unmarked } from '../skills/skills-pass-helpers.js';

const said = (text, ...lines) => (lines.length ? `${text}\n<Changes>\n${lines.join('\n')}\n</Changes>` : text);
const WALK = '~ trip Oxbow Court | by: foot';

function withOxbow() {
    const world = JSON.parse(BLUEWATCH_WORLD);
    const sails = world.content.places.find(place => place.name === 'Thousand Sails');
    world.content.places.push({ ...sails, id: 'oxbow-court', name: 'Oxbow Court', kind: 'town', x: 38, y: 48, aliases: [], note: '' });
    world.content.routes.push({ from: 'Oxbow Court', to: 'Thousand Sails', kind: 'river', km: 95, corridor: 'Grand Vein River', note: 'code W; levee road; barge 30-45 km/day' });
    return JSON.stringify(world);
}

async function begin(t, features = {}) {
    t.mock.method(console, 'warn', () => {});
    let host = null;
    const module = createModule({ host: { settings: id => host?.sdk.settings(id) ?? null, substitute: text => host?.sdk.substitute(text) } });
    host = await createHost({ modules: [module], settings: { features: { 'story-director.pulse': false, ...features } } });
    t.after(() => host.close());
    for (const pack of [withOxbow(), BLUEWATCH_GAME]) { const out = await host.packs.packs.install(pack, { origin: 'pack.json' }); assert.equal(out.ok, true, JSON.stringify(out.errors)); }
    await host.send('Morning.', said('The city.', '~ time Goldwane 12, 8:00 am', '~ place Thousand Sails'));
    const live = label => {
        const before = JSON.stringify(host.head());
        host.store.rebuild();
        assert.equal(JSON.stringify(host.head()), before, `${label}: rebuild == live`);
    };
    return { host, live };
}
const legs = host => Object.values(host.head().domains.atlas.trips ?? {}).find(record => record.kind === 'go')?.legs.map(leg => [leg.to, leg.km, leg.days, leg.skip ?? 0]);
const last = host => host.ctx.chat.length - 1;

test('on foot 5 days, by boat 3; the same after a rebuild, a swipe, a Re-read and a reload', async t => {
    const { host, live } = await begin(t);
    await host.send('We walk.', said('The levee.', WALK));
    assert.deepEqual(legs(host), [['Oxbow Court', 95, 5, 0]]);
    live('on foot');
    await host.swipe(said('A barge.', '~ trip Oxbow Court | by: boat'));
    assert.deepEqual(legs(host), [['Oxbow Court', 95, 3, 0]]);
    live('by boat');
    await host.st.swipeTo(last(host), 0);
    assert.deepEqual(legs(host), [['Oxbow Court', 95, 5, 0]]);
    assert.equal((await host.sdk.reread(last(host))).ok, true);
    assert.deepEqual(legs(host), [['Oxbow Court', 95, 5, 0]]);
    live('re-read');
    const kept = JSON.parse(JSON.stringify(host.ctx.chat)), head = JSON.stringify(host.head().domains.atlas);
    await host.st.loadChat([structuredClone(kept[0])], 'other');
    await host.st.loadChat(kept, 'copy');
    assert.equal(JSON.stringify(host.head().domains.atlas), head, 'loaded again');
});

test('a reply before the mark keeps its 3 days on a rebuild and a Re-read; the next trip, from mid-river, goes at a walk', async t => {
    const { host, live } = await begin(t);
    const restore = unmarked(host, 'bankPace');
    await host.send('We walk.', said('The levee.', WALK));
    restore();
    const at = last(host);
    assert.deepEqual(legs(host), [['Oxbow Court', 95, 3, 0]]);
    live('unmarked');
    assert.equal((await host.sdk.reread(at)).ok, true);
    assert.deepEqual(legs(host), [['Oxbow Court', 95, 3, 0]], 'Re-read plans it as it was');
    await host.send('On.', said('A day.', '! time +1 day'));
    assert.deepEqual(legs(host), [['Oxbow Court', 95, 3, 0]], 'under way it keeps its legs');
    live('a day on');
    // 32 of 95 km by the old pace; the 63 left are 3.5 days on foot.
    await host.send('On again.', said('We go on.', WALK));
    assert.deepEqual(legs(host), [['Oxbow Court', 95, 3.5, 32]]);
    live('taken up again');
});

test('the narrator is told both times; the Route box says the road it follows; a camp out of town is as far as the pack\'s roads make it', async t => {
    const { host } = await begin(t);
    await host.send('We look.', said('The quay.'));
    assert.match(host.st.promptLog.map(entry => entry.value).join('\n'), /Oxbow Court \(north\) by river, 3 days by boat, 5 on foot/);
    const read = (name, args) => host.sdk.query(name, args);
    const id = name => read('atlas.place', { name }).id;
    const box = routeBetween(read, { from: { id: id('Thousand Sails'), name: 'Thousand Sails' }, to: { id: id('Oxbow Court'), name: 'Oxbow Court' } });
    assert.deepEqual(box.modes['On foot'], { time: '5 days', via: 'along the river road' });
    assert.deepEqual(box.modes.Boat, { time: '3 days', via: 'by river' });
    await host.send('We camp.', said('Willows.', '~ place Willow Camp | kind: camp | at: 3 km east of Thousand Sails'));
    const trip = read('atlas.travel', { from: id('Willow Camp'), to: 'Oxbow Court' });
    assert.equal(trip.source, 'map');
    assert.ok(trip.days >= 4 && trip.days <= 6, `${trip.days} days`);
});

test('a new pulse step carries reach 4 and rebuilds the same', async t => {
    const { host, live } = await begin(t, { 'story-director.pulse': true });
    await host.send('Wait.', said('Quiet.'));
    const steps = host.sdk.receipts().filter(item => item.receipt.type === 'director.pulse');
    assert.ok(steps.length > 0 && steps.every(item => item.receipt.replan?.payload?.reach === 4));
    live('pulse');
});
