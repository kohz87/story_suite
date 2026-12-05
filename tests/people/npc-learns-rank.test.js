// `~ npc Name | learns: Shield wall (Apprentice) — …` (rule mark skillsPass): a rank word in brackets at the end of the name is the ability's rank.
// A reply without the mark keeps the brackets in the name, as before. Replay equals live.
import test from 'node:test';
import assert from 'node:assert/strict';
import { suite } from './helpers/pacing-suite.js';
import { unmarked } from '../modules/skills/skills-pass-helpers.js';

const oren = s => s.host.head().domains.people.npcs.npc_oren;
const told = s => s.host.store.receipts().map(item => item.receipt).filter(item => item.type === 'capture.npc').at(-1)?.summary ?? '';
const same = s => { const live = JSON.stringify(s.host.head().domains.people); s.host.store.rebuild(); assert.equal(JSON.stringify(s.host.head().domains.people), live, 'replay equals live'); };

test('a bracketed rank word is taken off the name and stored as the rank, any case; Novice stores none', async () => {
    const s = await suite({ lines: true });
    await s.say(['~ npc Oren | learns: Shield wall (apprentice) — drilled with the guard']);
    assert.deepEqual(oren(s).abilities, [{ name: 'Shield wall', description: 'drilled with the guard', rank: 1 }]);
    assert.match(told(s), /learns Shield wall \(Apprentice\)/u);
    await s.say(['~ npc Oren | learns: Lockpicking (LEGEND)']);
    await s.say(['~ npc Oren | learns: Singing (Novice)']);
    await s.say(['~ npc Oren | learns: Song (of the sea) — old']);
    assert.deepEqual(oren(s).abilities.slice(1), [{ name: 'Lockpicking', description: '', rank: 6 }, { name: 'Singing', description: '' }, { name: 'Song (of the sea)', description: 'old' }]);
    await s.say(['~ npc Oren | learns: Feint (Adept) - left - then right']);
    assert.deepEqual(oren(s).abilities.at(-1), { name: 'Feint', description: 'left - then right', rank: 2 }, 'the description\'s own dashes stay as written');
    await s.say(['~ npc Oren | learns: shield wall (Expert)']);
    assert.equal(oren(s).abilities.length, 5, 'the same ability at another rank is not added twice');
    same(s);
});

test('without the mark the brackets stay part of the name', async () => {
    const s = await suite({ lines: true });
    const restore = unmarked(s.host, 'skillsPass');
    const at = await s.say(['~ npc Oren | learns: Shield wall (Apprentice) — drilled with the guard']);
    restore();
    const expected = [{ name: 'Shield wall (Apprentice)', description: 'drilled with the guard' }];
    assert.deepEqual(oren(s).abilities, expected);
    assert.equal((await s.host.sdk.reread(at)).ok, true);
    assert.deepEqual(oren(s).abilities, expected);
    same(s);
});
