// The twin wordings change nothing in how NPC State splits and compacts text: titles and initials are read only by the twin reader.
// Made-up text with "twin" inside it; every expected value is what the code before the title handling gave.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createNpcRecord, normalizeNpcRecord } from '../../modules/people/core/core.js';
import { compactDurableText, splitDurableClaimUnits } from '../../modules/people/core/core-relationship-text.js';

const record = (field, text) => normalizeNpcRecord({ ...createNpcRecord('Zed', []), id: 'npc_zed', [field]: text });

test('a long sentence after "block C." is cut from the one before it, so compaction keeps the first', () => {
    const first = 'The harbour guild entrusted the ledgers, the seals, the tide charts and every account of the northern warehouses to the quiet keeper who had once answered only to the old quartermaster of block C.';
    const second = 'Twin lanterns hang above the door of the counting house where the keeper still works through the night, copying manifests, weighing coin, settling quarrels between the porters, the captains who dock late, the clerks of the toll gate and the widows who come asking after cargo that never arrived.';
    assert.equal(compactDurableText(`Born a fisher. ${first} ${second}`, 420, 8), `Born a fisher.; ${first}`);
});

test('a full stop, a ";" and a new line each still cut next to "twin"', () => {
    assert.equal(compactDurableText('She keeps to plan B. Her eyes twinkle.', 420, 8), 'She keeps to plan B.; Her eyes twinkle.');
    assert.equal(compactDurableText('Served the old Col.; Carries twin blades.', 420, 8), 'Served the old Col.; Carries twin blades.');
    assert.equal(compactDurableText('Blood type A.\nBlood type B.\nTwin of Bren.', 420, 8), 'Blood type B.; Twin of Bren.');
    assert.deepEqual(splitDurableClaimUnits('She keeps to plan B. Her eyes twinkle.'), ['She keeps to plan B.', 'Her eyes twinkle.']);
});

test('stored fields read again stay as they are', () => {
    for (const [field, stored] of [
        ['personality', 'Fond of Mill St.; Hides a twinge of envy.'],
        ['appearance', 'A scar shaped like an X.; Twin braids down the back.'],
        ['background', 'Born 591 C.Y.; Loves the twinkling harbour lamps.'],
    ]) assert.equal(record(field, stored)[field], stored, field);
});

test('a long stored appearance read again loses nothing', () => {
    const first = 'Tall and spare, with a weathered face, grey eyes set deep under heavy brows, a nose broken more than once, close-cropped iron hair thinning at the crown, big scarred hands with two nails missing, a stoop in the left shoulder from years of hauling rope, a faded blue sailor coat patched at both elbows with sailcloth, and a brass tag from the old dock gate stamped with the letter C.';
    const second = 'Twin leather cords cross the chest, one holding a bone whistle and the other a ring of small keys, above a wide belt with a dented buckle, canvas trousers tarred at the knees, and tall boots resoled so often that the left one sits visibly higher than the right.';
    const stored = record('appearance', `${first} ${second}`).appearance;
    assert.equal(stored, `${first}; ${second}`);
    assert.equal(stored.length, 645);
    assert.equal(normalizeNpcRecord(structuredClone(record('appearance', stored))).appearance, stored);
});
