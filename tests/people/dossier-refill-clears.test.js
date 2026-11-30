// The pack-profile fill (dossier-refill.test.js) never takes a field the story wrote since the remake, one it cleared included: a clear on the filling
// reply, a clear while the pack's entry was unavailable, and a removal whose filling reply is deleted afterwards.
import test from 'node:test';
import assert from 'node:assert/strict';
import { suite } from './helpers/pacing-suite.js';
import { ENTRY, castModule, torka, problems, drop, fills, same, story } from './helpers/remade-torka.js';

const sound = (s, why) => {
    assert.deepEqual(problems(s), [], why);
    same(s, why);
};
function filledBut(s, ...cleared) {
    assert.equal(torka(s).role, ENTRY.role, 'the rest of the profile came');
    for (const field of cleared) assert.ok(!torka(s)[field]?.length, `${field} stays cleared`);
}

test('goal: clear on the filling reply: the pack\'s starting goal does not come back', async () => {
    const { s } = await story();
    const at = await s.say(['+ present Torka', '~ npc Torka | goal: clear']);
    assert.deepEqual(fills(s), [at]);
    filledBut(s, 'goal');
    sound(s, 'same reply');
});

// Nothing the story wrote since the remake ever set a goal, so the clear changes nothing it can be told by.
for (const [name, later] of [['on the filling reply', [['+ present Torka', '~ npc Torka | goal: clear']]], ['on an earlier reply', [['~ npc Torka | goal: clear'], ['+ present Torka']]]]) {
    test(`goal: clear of a goal never set, ${name}`, async () => {
        const flags = { installed: true };
        const s = await suite({ lines: true, levelOn: true, modules: [castModule(flags)], records: {} });
        const at = await s.say(['+ present Torka', '~ npc Torka | trust: +1']);
        await s.say(['~ npc Torka | trust: +1']);
        await drop(s, at);
        assert.ok(!torka(s).goal);
        for (const lines of later) await s.say(lines);
        filledBut(s, 'goal');
        sound(s, name);
    });
}

test('goal: clear while the pack\'s entry was unavailable: it stays cleared once the entry is back', async () => {
    const { s, flags } = await story();
    flags.installed = false;
    await s.say(['~ npc Torka | goal: clear']);
    flags.installed = true;
    await s.say(['+ present Torka']);
    filledBut(s, 'goal');
    sound(s, 'cleared while away');
});

test('a keepsake removed and a goal cleared after the fill, then the filling reply deleted: the next fill brings neither back', async () => {
    const { s } = await story();
    const at = await s.say(['+ present Torka']);
    await s.say(['~ npc Torka | keepsake: - Bone ring', '~ npc Torka | goal: clear']);
    assert.ok(!torka(s).keepsakes?.length);
    await drop(s, at);
    sound(s, 'fill deleted');
    const again = await s.say(['+ present Torka']);
    assert.deepEqual(fills(s), [again]);
    filledBut(s, 'goal', 'keepsakes');
    sound(s, 'filled again');
});
