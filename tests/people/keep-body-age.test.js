// A look line that says the age a person is, names gear by a part of the body, or tells a pose or a blush keeps the body it does not restate (rule mark bodyKept). Made-up names.
import test from 'node:test';
import assert from 'node:assert/strict';
import { suite, dossiers } from './helpers/pacing-suite.js';
import { unmarked } from '../modules/skills/skills-pass-helpers.js';
import { keepBody } from '../../modules/people/appearance/keep-body.js';

const LOOK = 'Human woman, about 160 cm: lean and wiry, with broad hips. Long black hair braided tight. One grey eye and one green. A crooked nose.';
const keep = (held, line, ages = ['20', '']) => keepBody(held, line, { own: true, yearsOld: true, ages });
const pim = extra => ({ id: 'npc_pim', name: 'Pim', aliases: [], present: true, age: '20', overallAppearance: LOOK, appearance: `${LOOK}; An oilcloth smock`, appearanceModelVersion: 2, appearanceForms: [], currentForm: '', memories: [], memoryStamps: {},
    relationship: { trust: 0, affection: 0, desire: 0, tension: 0 }, fieldChangeMessages: {}, castFrom: { pack: 'made-up', first: { overallAppearance: LOOK, appearance: 'An oilcloth smock' } }, ...extra });
const her = s => s.host.head().domains.people.npcs.npc_pim;
const LINE = 'Slight twenty-year-old lamp-runner in an oilcloth smock, crooked chest-badge, greased knee-pads, and steel forearm guards with a pry-hook at her hip';

test('the age they are, or about it, is no other age; another one and a child\'s still are', () => {
    for (const line of ['Pale twenty-year-old woman in a red gown', 'Pale twenty-one-year-old woman in a red gown']) assert.match(keep(LOOK, line).body, /broad hips.*black hair.*one green/is);
    assert.equal(keep(LOOK, 'Woman of about fifty in a red gown'), null);
    assert.equal(keep('Small girl, black hair, grey eyes', 'Twenty-year-old woman in a red gown'), null, 'a child who grew');
    assert.equal(keep('Slim, black hair, grey eyes', 'Twelve-year-old girl in a red gown', ['12']), null);
});

test('gear named by a part of the body is worn, a pose and a blush are for now', () => {
    const got = keep(LOOK, LINE);
    assert.equal(got.changed, false);
    assert.match(got.rest, /chest-badge.*knee-pads.*forearm guards.*pry-hook/);
    const pose = keep(LOOK, 'Pale young woman with bright red ears, sitting wrapped to the chin in a wool blanket');
    assert.match(pose.body, /broad hips.*crooked nose/is);
    assert.doesNotMatch(pose.body, /red ears|sitting|blanket/);
});

test('live: the pack person\'s Look stays, an older reply reads it as before; Re-read and rebuild agree', async () => {
    for (const marked of [true, false]) {
        const s = await suite({ lines: true, records: { ...dossiers(), npc_pim: pim() } });
        const restore = marked ? () => {} : unmarked(s.host, 'bodyKept');
        await s.say([`~ npc Pim | look: ${LINE}`]);
        restore();
        assert.equal(/One grey eye and one green/.test(her(s).overallAppearance), marked);
        if (marked) assert.match(her(s).appearance, /knee-pads/);
        const live = JSON.stringify(s.host.head().domains.people);
        s.host.store.rebuild();
        assert.equal(JSON.stringify(s.host.head().domains.people), live, 'replay equals live');
    }
});

test('a line that says every part anew never leaves the Look blank', async () => {
    const s = await suite({ lines: true, records: { ...dossiers(), npc_pim: pim({ overallAppearance: 'Pale young woman with a long brown braid' }) } });
    await s.say(['~ npc Pim | look: Pale young woman with a long brown braid and bright red ears, wearing an oilcloth smock']);
    assert.match(her(s).overallAppearance, /Pale young woman.*brown braid/);
    assert.match(her(s).appearance, /oilcloth smock/);
});
