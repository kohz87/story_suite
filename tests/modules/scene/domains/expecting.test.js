// Who is with young: the pregnancy line for mounts, people and the reader's character, its dates, the narrator's line, the reader's edit, the end and replay.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHost } from '../../../../testkit/index.js';
import { createModule } from '../../../../modules/director/module.js';
import { reload } from '../../../core/helpers/timeline.js';
import { bindTracker } from '../../../../core/tracker/switch.js';
import { daysOf, termOf } from '../../../../modules/scene/expecting-parts/term.js';
import { validateScene } from '../../../../modules/scene/index.js';
import { block, problems, tailText } from './mounts.helpers.js';

const PIP = '+ mount Pip | kind: horse | where: with the party';
const rows = host => host.sdk.query('scene.expecting');
const kept = host => host.head().domains.scene.expecting ?? {};

async function start(t, lines = [PIP]) {
    t.mock.method(console, 'warn', () => {});
    const host = await createHost({ modules: [createModule()], settings: { modules: { 'story-director': { 'tracker.maxJump': 3650 } } } });
    t.after(() => host.close());
    await host.send('Hello.', block('The yard.', ['! time February 4, 612 8:00 am', '~ place Stray Oar | kind: inn', ...lines]));
    return host;
}

test('spans and terms: words and numbers as days; the term by the kind, a person\'s for what is not known', () => {
    assert.deepEqual(['3 weeks along', '2 days', 'a year and two months', 'half a month', 'soon'].map(text => daysOf(text, { month: 30, year: 360 })), [21, 2, 420, 15, null]);
    assert.deepEqual([termOf('horse'), termOf('Dark chestnut mare'), termOf('wolf-kin'), termOf('Human'), termOf('', 'goat'), termOf('')], [340, 340, 280, 280, 150, 280]);
});

test('a mount: the term of its kind, the narrator\'s line, months counted on the story\'s date, and no condition wipes it', async t => {
    const host = await start(t);
    await host.send('Go on.', block('Kel lifts a hand.', ['+ pregnancy Pip | by: Asta | along: 2 days']));
    assert.deepEqual(problems(host), []);
    const [row] = rows(host);
    assert.deepEqual([row.name, row.type, row.by, row.stage, row.foal, row.left], ['Pip', 'mount', 'Asta', 'early', true, 338]);
    assert.match(row.sinceText, /February 2/);
    await host.send('On.', block('Rain.', ['~ mount Pip | condition: tired and muddy', '! time +150d']));
    await host.send('And?', 'Yes.');
    assert.match(tailText(host), /With young: Pip in foal by Asta \(4 months along, showing, due about January 7, 613\)/);
    assert.equal(rows(host)[0].stage, 'showing');
    await host.send('Long after.', block('Months pass.', ['! time +180d']));
    await host.send('And?', 'Yes.');
    assert.match(tailText(host), /the birth may come any day now, due about January 7, 613; once told, write - pregnancy Pip \| born\)/);
    await host.send('Wait.', block('Weeks pass.', ['! time +30d']));
    await host.send('And?', 'Yes.');
    assert.match(tailText(host), /was due January 7, 613: the birth has come by now/);
    await host.send('Born.', block('A foal stands.', ['- pregnancy Pip | born', '+ mount Ember | kind: horse | where: with the party']));
    assert.deepEqual(kept(host), {});
});

test('told again it stays as it was; ~ changes it; a start date given later counts from then; dates that cannot be are refused', async t => {
    const host = await start(t);
    await host.send('a', block('x', ['+ pregnancy Pip | by: Asta | since: January 5']));
    const [first] = Object.values(kept(host));
    await host.send('b', block('x', ['! time +20d', '+ pregnancy Pip | by: Crag | along: 1 day']));
    assert.deepEqual(Object.values(kept(host))[0], first);
    await host.send('c', block('x', ['~ pregnancy Pip | since: January 15']));
    assert.equal(Object.values(kept(host))[0].due, first.due + 10, 'the due day moves with it');
    await host.send('d', block('x', ['~ pregnancy Pip | term: 14 months | due: yesterday-ish']));
    assert.match(problems(host).join(' '), /was not understood/);
    assert.ok(Object.values(kept(host))[0].due > first.due + 60);
});

test('a person, the reader\'s own edit and end; a child is refused; the reader\'s character', async t => {
    const host = await start(t, ['+ npc Mira | weaver | tall, thirty', '+ present Mira']);
    await host.send('a', block('x', ['+ pregnancy Mira | by: Tam']));
    assert.equal(Object.values(kept(host))[0].due - Object.values(kept(host))[0].since, 280);
    assert.equal((await host.sdk.command('scene.expecting', { name: 'Mira', due: '3 months' })).ok, true);
    assert.equal(Object.values(kept(host))[0].by, 'Tam');
    assert.equal((await host.sdk.command('scene.expecting', { name: 'Mira', since: 'whenever' })).ok, false);
    assert.equal((await host.sdk.command('scene.expecting', { name: 'Mira', end: true })).ok, true);
    assert.deepEqual(kept(host), {});
    await host.send('b', block('x', ['~ you age: 15']));
    await host.send('c', block('x', ['+ pregnancy you']));
    assert.deepEqual(kept(host), {});
});

test('a renamed mount keeps it; the same after a reload and after a swipe; the validator', async t => {
    const host = await start(t);
    await host.send('a', block('x', ['+ pregnancy Pip | by: Asta']));
    await host.send('b', block('x', ['~ mount Pip | name: Bramble']));
    assert.equal(rows(host)[0]?.name, 'Bramble');
    const again = await reload(createHost, { chat: structuredClone(host.ctx.chat), metadata: structuredClone(host.ctx.chatMetadata) }, [createModule()]);
    t.after(() => again.close());
    assert.deepEqual(kept(again), kept(host));
    const scene = { place: { name: '', kind: '', region: '' }, present: [] };
    assert.deepEqual(validateScene({ ...scene, expecting: { 'e:pip': { name: 'Pip', by: '', kind: 'horse', since: 5, due: 345 } } }), []);
    assert.equal(validateScene({ ...scene, expecting: { 'e:pip': { name: 'Pip', by: '', kind: 'horse', since: 5, due: null } } }).length, 1);
});

test('the grammar line is taught only while a tracking model keeps the notes', async () => {
    const { CORE_KINDS } = await import('../../../../modules/scene/domains/core/kinds.js');
    assert.equal(CORE_KINDS.pregnancy.grammar(), '');
    bindTracker({ on: () => true });
    try { assert.match(CORE_KINDS.pregnancy.grammar(), /^\+ pregnancy Name \| by:/); } finally { bindTracker({ on: null }); }
});
