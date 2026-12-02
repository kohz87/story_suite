// The narrator's keepsake list: a keepsake's rarity and condition words after its name, within the same room as the bare names.
import test from 'node:test';
import assert from 'node:assert/strict';
import { keepsakeMarks } from '../../modules/people/core/core-injection-parts-parts/keepsake-marks.js';
import { keepsakeLabel, keepsakeNames } from '../../modules/people/core/core-injection-parts-parts/keepsake-names.js';

const bow = description => ({ name: 'Yew bow', description });

test('marks: the rarity and condition words a description names as whole parts, in its order, each once', () => {
    assert.deepEqual(keepsakeMarks(bow('rare, worn')), ['rare', 'worn']);
    assert.deepEqual(keepsakeMarks(bow('Rare, WORN')), ['rare', 'worn']);
    assert.deepEqual(keepsakeMarks(bow('worn, rare, worn')), ['worn', 'rare']);
    assert.deepEqual(keepsakeMarks(bow('a long yew bow, uncommon, broken')), ['uncommon', 'broken']);
});

test('marks: prose that uses a word, common and good name nothing; a missing description names nothing', () => {
    assert.deepEqual(keepsakeMarks(bow('a worn satchel')), []);
    assert.deepEqual(keepsakeMarks(bow('a fine bow')), []);
    assert.deepEqual(keepsakeMarks(bow('common, good')), []);
    assert.deepEqual(keepsakeMarks(bow('')), []);
    assert.deepEqual(keepsakeMarks({ name: 'Oar' }), []);
    assert.deepEqual(keepsakeMarks(null), []);
});

test('label: the name with its marks in brackets, or the bare name when it names none', () => {
    assert.equal(keepsakeLabel(bow('rare, worn')), 'Yew bow (rare, worn)');
    assert.equal(keepsakeLabel(bow('rare')), 'Yew bow (rare)');
    assert.equal(keepsakeLabel(bow("Her father's")), 'Yew bow');
    assert.equal(keepsakeLabel({ name: '  Oar  ', description: 'torn' }), 'Oar (torn)');
    assert.equal(keepsakeLabel({ description: 'rare' }), '');
});

test('names: each keepsake with its marks, joined by ", "; the description text itself is not listed', () => {
    const list = [bow('rare, torn'), { name: 'Oar', description: "Her father's" }, { name: 'Lamp', description: 'epic' }];
    assert.equal(keepsakeNames(list, 160), 'Yew bow (rare, torn), Oar, Lamp (epic)');
    assert.equal(keepsakeNames([], 160), '');
    assert.equal(keepsakeNames(undefined, 160), '');
});

test('names: a label too long for the room is given bare, never cut; a name that fits neither is left out', () => {
    const long = { name: 'Yew bow', description: 'rare, worn' };
    // "Yew bow" fits in 7 characters, "Yew bow (rare, worn)" (20) does not.
    assert.equal(keepsakeNames([long], 7), 'Yew bow');
    assert.equal(keepsakeNames([long], 6), '');
    // The later name still goes in when the first one cannot.
    const list = [{ name: 'A very long keepsake name here', description: 'legendary' }, { name: 'Oar', description: 'torn' }];
    assert.equal(keepsakeNames(list, 20), 'Oar (torn)');
});

test('names: with room to spare every label fits; the total never passes the room', () => {
    const many = Array.from({ length: 12 }, (_, i) => ({ name: `Keepsake ${i}`, description: 'legendary, broken' }));
    for (const room of [40, 100, 160]) {
        const text = keepsakeNames(many, room);
        assert.ok(text.length <= room, `${text.length} characters for room ${room}`);
        assert.match(text, /^Keepsake 0/u);
    }
    // The first label is 30 characters; with the second (bare or labelled) the list would pass 40, so only the first stays.
    assert.equal(keepsakeNames(many, 40), 'Keepsake 0 (legendary, broken)');
    assert.equal(keepsakeNames(many.slice(0, 2), 160), 'Keepsake 0 (legendary, broken), Keepsake 1 (legendary, broken)');
});

test('round trip: the label the narrator is shown removes the keepsake and does not add a twin', async () => {
    const { abilityFields } = await import('../../modules/people/meters/npc-lines-parts/abilities.js');
    const held = { keepsakes: [bow('rare, worn')] };
    assert.deepEqual(abilityFields({ keepsake: `- ${keepsakeLabel(held.keepsakes[0])}` }, held), { set: { keepsake: '- Yew bow' }, problems: [] });
    assert.match(abilityFields({ keepsake: '+ Yew bow (rare, worn) — from Rav' }, held).problems[0], /already one of their keepsakes/);
    assert.equal(abilityFields({ keepsake: '+ Map (faded)' }, held).set.keepsake, '+ Map (faded)');
});

test('round trip: long names and names that end in a mark bracket as stored', async () => {
    const { abilityFields } = await import('../../modules/people/meters/npc-lines-parts/abilities.js');
    for (const n of [50, 58]) {
        const k = { name: 'B'.repeat(n), description: 'rare, worn' };
        assert.deepEqual(abilityFields({ keepsake: `- ${keepsakeLabel(k)}` }, { keepsakes: [k] }).set, { keepsake: `- ${k.name}` });
        assert.match(abilityFields({ keepsake: `+ ${keepsakeLabel(k)} — x` }, { keepsakes: [k] }).problems[0], /already one of their keepsakes/);
    }
    const coin = { keepsakes: [{ name: 'Lucky coin (rare)', description: '' }] };
    assert.deepEqual(abilityFields({ keepsake: '- Lucky coin (rare)' }, coin).set, { keepsake: '- Lucky coin (rare)' });
    assert.match(abilityFields({ keepsake: '+ Lucky coin (rare) — x' }, coin).problems[0], /already one of their keepsakes/);
});
