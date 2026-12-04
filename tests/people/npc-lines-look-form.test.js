import test from 'node:test';
import assert from 'node:assert/strict';
import { suite, dossiers } from './helpers/pacing-suite.js';
import { resolveNpcAppearance } from '../../modules/people/core/core.js';

// `~ npc Ys | look: …` for a person in a named form (rule mark `lookForm`): the line is that form's look now (owner, 3 Dec: Ys and Sai, in their Human
// form since they learned to change, kept their thirteen-year-old look through two growth spurts). Her other forms stay. Replay equals live.
const blank = () => ({ trust: 0, affection: 0, desire: 0, tension: 0 });
const HUMAN = 'Tall, rangy thirteen-year-old girl with hip-length river-azure hair, gold-slit pupils, drab-green wool kirtle, hooded grey shawl.';
const DRAGON = 'Five-foot coiling azure serpentine dragon with scales gleaming hard as river-slate.';
const ys = () => ({ id: 'npc_ys', name: 'Ys', aliases: [], present: true, overallAppearance: 'Tall and rangy thirteen-year-old girl, hip-length river-azure hair', appearance: HUMAN, appearanceModelVersion: 2, currentForm: 'Human', appearanceForms: [{ name: 'Human', body: 'own', appearance: HUMAN }, { name: 'Azure Dragon', appearance: DRAGON }], memories: [], memoryStamps: {}, relationship: blank(), fieldChangeMessages: {} });
const LOOK = 'Stunning young woman of about eighteen with hip-length river-azure hair and gold-slit pupils, in a tight silver-badger pelt cloak over buckskin wraps.';

test('a look line is the named form\'s look now; the other forms stay', async () => {
    const s = await suite({ lines: true, records: { ...dossiers(), npc_ys: ys() } });
    await s.say([`~ npc Ys | look: ${LOOK}`]);
    const now = s.host.head().domains.people.npcs.npc_ys;
    assert.deepEqual(now.appearanceForms.map(form => form.appearance), [LOOK, DRAGON]);
    assert.equal(resolveNpcAppearance(now), LOOK, 'what the dossier and the narrator are shown');
    const live = JSON.stringify(s.host.head().domains.people);
    s.host.store.rebuild();
    assert.equal(JSON.stringify(s.host.head().domains.people), live, 'replay equals live');
});

test('her other forms that said her old age follow it; a form with no age stays', async () => {
    const TAIL = 'Rangy thirteen-year-old girl in a drab-green wool kirtle with a six-foot tail of river-azure scale coils.';
    const record = { ...ys(), appearanceForms: [{ name: 'Human', body: 'own', appearance: HUMAN }, { name: 'Ephemeral-tail', appearance: TAIL }, { name: 'Azure Dragon', appearance: DRAGON }] };
    const s = await suite({ lines: true, records: { ...dossiers(), npc_ys: record } });
    await s.say([`~ npc Ys | look: ${LOOK}`]);
    const forms = s.host.head().domains.people.npcs.npc_ys.appearanceForms.map(form => form.appearance);
    assert.deepEqual(forms, [LOOK, TAIL.replace('thirteen', 'eighteen'), DRAGON]);
    const live = JSON.stringify(s.host.head().domains.people);
    s.host.store.rebuild();
    assert.equal(JSON.stringify(s.host.head().domains.people), live, 'replay equals live');
});
