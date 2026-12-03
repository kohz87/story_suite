import test from 'node:test';
import assert from 'node:assert/strict';
import { suite, dossiers } from './helpers/pacing-suite.js';
import { resolveNpcAppearance } from '../../modules/people/core/core.js';

// `~ npc Ys | look: …` (lines mode, rule mark `lookWhole`): the line is the whole look now, so the old physical features go (owner, 3 Dec: Ys kept
// "small slender build" from age eleven beside her thirteen-year-old look, and the narrator was sent both). Replay equals live.
const blank = () => ({ trust: 0, affection: 0, desire: 0, tension: 0 });
const OLD = 'Twin look, waist-length river-azure hair, shifting gold-slit eyes, small slender build';
const ys = (extra = {}) => ({ id: 'npc_ys', name: 'Ys', aliases: [], present: true, overallAppearance: OLD, appearance: `${OLD}; coarse russet wool tunic`, memories: [], memoryStamps: {}, relationship: blank(), fieldChangeMessages: {}, ...extra });
const make = extra => suite({ lines: true, records: { ...dossiers(), npc_ys: ys(extra) } });
const her = s => s.host.head().domains.people.npcs.npc_ys;
const snap = s => JSON.stringify(s.host.head().domains.people);
const LOOK = 'Identical thirteen-year-old girl, tall and rangy with hip-length river-azure hair and shifting gold-slit eyes, wearing an outgrown russet wool tunic and short stockings.';

test('a look line replaces the physical features and the clothes; nothing of the old body is left or sent', async () => {
    const s = await make();
    await s.say([`~ npc Ys | look: ${LOOK}`]);
    const now = her(s);
    assert.doesNotMatch(String(now.overallAppearance ?? ''), /small slender build|Twin look/);
    assert.match(String(now.overallAppearance ?? '') + String(now.appearance), /thirteen-year-old/);
    assert.match(String(now.appearance), /russet wool tunic/);
    const sent = resolveNpcAppearance(now);
    assert.doesNotMatch(sent, /small slender build/);
    assert.match(sent, /hip-length river-azure hair/);
    const live = snap(s);
    s.host.store.rebuild();
    assert.equal(snap(s), live, 'replay equals live');
});

test('a look whose clothes come after "tucked inside" keeps them out of the body', async () => {
    const s = await make();
    await s.say(['~ npc Ys | look: Tall, rangy thirteen-year-old girl with hip-length river-azure hair tucked inside a drab-green wool kirtle, hooded grey shawl, heavy hose, and roomy hobnailed river-shoes.']);
    const now = her(s);
    assert.match(String(now.overallAppearance), /hip-length river-azure hair$/);
    assert.doesNotMatch(String(now.overallAppearance), /kirtle|shawl/);
    assert.match(String(now.appearance), /tucked inside a drab-green wool kirtle, hooded grey shawl/);
    const live = snap(s);
    s.host.store.rebuild();
    assert.equal(snap(s), live, 'replay equals live');
});

test('a person in a named form keeps their features: the line is that form\'s look, as before', async () => {
    const s = await make({ appearanceForms: [{ name: 'Serpent', appearance: 'a slim azure serpent' }], currentForm: 'Serpent', appearanceModelVersion: 2 });
    await s.say(['~ npc Ys | look: a five-foot azure serpent gliding above the ferns']);
    assert.equal(her(s).overallAppearance, OLD);
});
