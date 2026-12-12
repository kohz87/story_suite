// A creature met by `+ npc` has its look in the one look field, and NPC State then keeps the look shown now there: taking another form lost its own body
// (rule mark formKeepsLook). The own look goes to the Look first; going back never leaves the form's look as Wears. Replay equals live. Made-up names.
import test from 'node:test';
import assert from 'node:assert/strict';
import { suite, dossiers } from './helpers/pacing-suite.js';
import { unmarked } from '../modules/skills/skills-pass-helpers.js';
import { applyModel } from '../../modules/people/core/continuity-core-parts/appearance-model.js';
import { resolveNpcAppearance } from '../../modules/people/core/core.js';

const blank = () => ({ trust: 0, affection: 0, desire: 0, tension: 0 });
const BEASTS = [
    ['a look with no trait word', 'Hound-sized moss-green drakeling with smoke-warm breath and hooked talons'],
    ['a look with a trait word', 'Hound-sized scaled beast of pale copper, slit eyes, folded leathery wings'],
];
const PERSON = 'Young woman in a blue wool dress, waist-length copper hair, amber eyes';
const pim = (appearance, extra = {}) => ({ id: 'npc_pim', name: 'Pim', aliases: [], present: true, overallAppearance: '', appearance, appearanceModelVersion: 2,
    appearanceForms: [], currentForm: '', currentFormUnknown: false, memories: [], memoryStamps: {}, relationship: blank(), fieldChangeMessages: {}, ...extra });
const her = s => s.host.head().domains.people.npcs.npc_pim;
const same = s => { const live = JSON.stringify(s.host.head().domains.people); s.host.store.rebuild(); assert.equal(JSON.stringify(s.host.head().domains.people), live, 'replay equals live'); };
const begin = (look, extra) => suite({ lines: true, records: { ...dossiers(), npc_pim: pim(look, extra) } });

for (const [what, beast] of BEASTS) {
    test(`${what}: the own body is the Look before the first form, and is what shows after going back`, async () => {
        const s = await begin(beast);
        const at = await s.say([`~ npc Pim | form: Human twin | look: ${PERSON}`]);
        const now = her(s);
        assert.equal(now.overallAppearance.toLowerCase(), beast.toLowerCase());
        assert.equal(resolveNpcAppearance(now), PERSON, 'in the form, the form alone shows');
        const synced = applyModel(now);
        assert.equal(synced.overallAppearance.toLowerCase(), beast.toLowerCase(), 'the runtime write-back keeps it');
        const live = JSON.stringify(now);
        assert.equal((await s.host.sdk.reread(at)).ok, true);
        assert.equal(JSON.stringify(her(s)), live, 'Re-read');
        same(s);
        const back = await begin(beast, { ...synced });
        await back.say(['~ npc Pim | form: own']);
        assert.equal(resolveNpcAppearance(her(back)).toLowerCase(), beast.toLowerCase(), 'the form look is not left as Wears');
        same(back);
    });
}

test('a person whose Look is set keeps it; a form on their own body changes nothing else', async () => {
    const s = await begin('a grey wool smock', { overallAppearance: 'Small girl with copper hair' });
    await s.say([`~ npc Pim | form: Ember Fox | look: A sleek fox with ember fur.`]);
    assert.deepEqual([her(s).overallAppearance, her(s).appearance], ['Small girl with copper hair', 'a grey wool smock']);
    const tail = await begin(BEASTS[0][1]);
    await tail.say(['~ npc Pim | form: Fox tail | look: A bushy red tail.']);
    assert.deepEqual([her(tail).overallAppearance, her(tail).appearance], ['', BEASTS[0][1]]);
    same(s); same(tail);
});

test('clothes alone never become the Look', async () => {
    const s = await begin('a grey wool tunic');
    await s.say([`~ npc Pim | form: Ember Fox | look: A sleek fox with ember fur.`]);
    assert.equal(her(s).overallAppearance || '', '');
    same(s);
});

test('a look the reader locked stays as it is', async () => {
    const s = await begin(BEASTS[0][1], { manualProfileFields: ['appearance'] });
    const before = JSON.stringify(her(s));
    await s.say([`~ npc Pim | form: Human twin | look: ${PERSON}`]);
    assert.equal(JSON.stringify(her(s)), before);
});

test('without formKeepsLook the Look stays blank, as before, live and on Re-read', async () => {
    const s = await begin(BEASTS[0][1]);
    const restore = unmarked(s.host, 'formKeepsLook');
    const at = await s.say([`~ npc Pim | form: Human twin | look: ${PERSON}`]);
    restore();
    assert.equal(her(s).overallAppearance || '', '');
    assert.equal((await s.host.sdk.reread(at)).ok, true);
    assert.equal(her(s).overallAppearance || '', '');
    same(s);
});
