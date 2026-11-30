// A stored pack-profile fill (dossier-refill.test.js) is for a person still waiting for it. Replayed when they are not (an edited Re-read of an earlier
// reply filled them first, or they died), the whole fill is passed over, its meters too (SPEC §2.2 rule k), and the Re-read takes its receipt out.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ID, people, torka, problems, quiet, drop, fills, same, story, assertProfile } from './helpers/remade-torka.js';
import { validateNpcSlice } from '../../modules/people/meters/npc-meters-slice.js';

const OTHER = '~ npc Oren | goal: rest';
const rewrite = (s, at, lines) => {
    s.host.ctx.chat[at].mes = `The story goes on.\n\n<Changes>\n${lines.join('\n')}\n</Changes>`;
    return quiet(() => s.host.sdk.reread(at));
};
const trust = s => people(s).bonds.npcs[ID].meters.trust;
const affection = s => people(s).bonds.npcs[ID].meters.affection;
function sound(s, why) {
    assert.deepEqual(problems(s), [], why);
    assert.deepEqual(validateNpcSlice(people(s).bonds), [], why);
    same(s, why);
}

const EDITED = ['~ npc Torka | level: 7 | trust: +3'];

// The remade story with trust not moved since, then reply A (does not name Torka) and reply B (has them present, so it fills).
async function remadeThenFilled({ fill = true } = {}) {
    const out = await story({ later: ['~ npc Torka | goal: still'] });
    const a = await out.s.say([OTHER]);
    if (!fill) return { ...out, a };
    const b = await out.s.say(['+ present Torka']);
    assertProfile(out.s);
    assert.deepEqual(fills(out.s), [b]);
    assert.equal(trust(out.s), 10, 'never moved since the remake: the pack\'s start');
    return { ...out, a, b };
}

test('an edited Re-read of a reply between the remake and the fill: its level and moved trust stay, and one fill stands', async () => {
    // The control: the same edit with no filling reply after it.
    const alone = await remadeThenFilled({ fill: false });
    assert.equal((await rewrite(alone.s, alone.a, EDITED)).ok, true);

    const { s, a, b } = await remadeThenFilled();
    assert.equal((await rewrite(s, a, EDITED)).ok, true);
    assert.deepEqual(fills(s), [a], 'one fill receipt, the earlier reply\'s');
    assert.equal(torka(s).level, 7, 'the story\'s level, not the pack\'s');
    assert.equal(trust(s), trust(alone.s), 'the moved meter, not the pack\'s start the later fill stored');
    assert.equal(trust(s), 1);
    assert.equal(affection(s), 5);
    assert.deepEqual(torka(s), torka(alone.s), 'the dossier as with no later fill');
    assert.deepEqual(people(s).bonds.npcs[ID].meters, people(alone.s).bonds.npcs[ID].meters);
    assert.equal(torka(s).role, 'frontier berserker');
    sound(s, 'edited Re-read');

    // A swipe of the head, B: its other swipe finds them filled already; the first fill stands.
    await s.swipe(['+ present Torka', '~ npc Torka | goal: stay']);
    assert.deepEqual(fills(s), [a]);
    assert.equal(torka(s).level, 7);
    sound(s, 'swipe after the Re-read');

    // Deleting B changes nothing of the fill; deleting A takes it back, and the next sighting fills again.
    await drop(s, b);
    assert.deepEqual(fills(s), [a]);
    assert.equal(torka(s).level, 7);
    sound(s, 'B deleted');
    await drop(s, a);
    assert.deepEqual(fills(s), []);
    assert.equal(torka(s).role, '');
    sound(s, 'A deleted');
    const again = await s.say(['+ present Torka']);
    assert.deepEqual(fills(s), [again]);
    assertProfile(s);
    sound(s, 'filled again');
});

test('the same with only a profile line: the Re-read\'s level stays and the later reply\'s lines still apply', async () => {
    const { s } = await story();
    const a = await s.say([OTHER]);
    await s.say(['+ present Torka', '~ npc Torka | goal: sail north']);
    assert.equal((await rewrite(s, a, ['~ npc Torka | level: 7'])).ok, true);
    assert.deepEqual(fills(s), [a]);
    assert.equal(torka(s).level, 7);
    assert.equal(torka(s).goal, 'sail north');
    sound(s, 'profile line');
});

test('a Re-read of that earlier reply that lets them die: the later fill gives a dead person nothing', async () => {
    const { s } = await story();
    const a = await s.say([OTHER]);
    await s.say(['+ present Torka']);
    assert.equal((await rewrite(s, a, ['~ npc Torka | died | how: fell at the gate'])).ok, true);
    assert.equal(torka(s).lifeState, 'deceased');
    assert.equal(torka(s).role, '');
    assert.deepEqual(fills(s), []);
    sound(s, 'died');
});

test('deleting a reply between the remake and the fill leaves the fill standing', async () => {
    const { s, a, b } = await remadeThenFilled();
    await drop(s, a);
    assert.deepEqual(fills(s), [b - 2]);
    assertProfile(s);
    sound(s, 'unrelated delete');
});
