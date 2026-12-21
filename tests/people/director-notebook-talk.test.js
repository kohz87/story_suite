// Someone who cannot talk yet (modules/director/can-talk.js) on the real Director and NPC State: no made-up secret is due for them and none is asked of
// them, a secret already written stays; once a reply says they grew, both come back. And the owner's whisper across a long dialogue tag (rule mark longTag).
import test from 'node:test';
import assert from 'node:assert/strict';
import { notebookSuite, person, BRAM, withBram } from './helpers/notebook-suite.js';

const YS = 'npc_ys';
// (the owner's chat, 21 Dec: `~ npc Ys | gender: female | looks: newborn | with you: yes | condition: newly hatched`)
const infant = () => person(YS, 'Ys', { gender: 'female', apparentAge: '~3', condition: 'newly hatched', withYou: true, appearance: 'Newborn human infant girl with a damp cap of dark hair.' });
const YS_SECRET = 'She remembers the voice of the one who sealed the egg in the keg.';
const YS_CLUES = ['Ys turns toward the smell of oak.', 'Ys goes still at the sound of a mallet.'];
const GROWN = '~ npc Ys | looks: ~8 | look: A small girl with dark braids and a quick, wary look.';
const told = (id, quote) => `~ told ${id} | quote: "${quote}"`;
const key = (s, who) => Object.entries(s.book()?.made ?? {}).find(([, row]) => row.person === who)?.[0];

test('a newborn is not due a made-up secret; once a reply says she grew, she is', async () => {
    const s = await notebookSuite({ records: { [BRAM]: person(BRAM, 'Bram'), [YS]: infant() } });
    await s.say([]);
    assert.deepEqual(s.q('director.notebook.due').map(row => row.name), ['Bram'], 'Ys travels with you, but cannot talk yet');
    await s.say([GROWN]);
    assert.equal(s.head().people.npcs[YS].apparentAge, '~8');
    assert.deepEqual(s.q('director.notebook.due').map(row => row.name).sort(), ['Bram', 'Ys']);
    s.rebuilt('grown');
});

test('Ys as the owner\'s line made her: never due, though her condition and look are written anew; due once she looks ~8', async () => {
    const s = await notebookSuite({ records: { [BRAM]: person(BRAM, 'Bram') } });
    await s.say(['+ npc Ys']);
    await s.say(['~ npc Ys | gender: female | looks: newborn | with you: yes | condition: newly hatched']);
    const ys = () => Object.values(s.head().people.npcs).find(npc => npc.name === 'Ys');
    assert.equal(ys()?.apparentAge, '~3', 'NPC State keeps looks: newborn as ~3');
    for (let i = 0; i < 7; i += 1) await s.say([]);
    await s.say(['~ npc Ys | condition: asleep, fed', '~ npc Ys | look: Tiny, red-faced girl swaddled in grey wool.']);
    assert.equal(ys().condition, 'asleep, fed');
    assert.deepEqual(s.q('director.notebook.due').map(row => row.name), ['Bram']);
    await s.say([GROWN]);
    assert.deepEqual(s.q('director.notebook.due').map(row => row.name).sort(), ['Bram', 'Ys']);
    s.rebuilt('the owner\'s Ys');
});

test('a newborn\'s made-up secret already written stays, and she is never asked for it; grown, she is', async () => {
    const s = await notebookSuite({ records: { [YS]: infant() } });
    await s.say([]);
    assert.equal((await s.make(YS, YS_SECRET, YS_CLUES)).ok, true, 'a secret written before stays');
    const id = key(s, YS);
    for (let i = 0; i < 3; i += 1) await s.say([]);
    assert.equal(s.head().ready, undefined, 'nobody to ask: nothing asked, nothing stored');
    assert.doesNotMatch(s.tail(), new RegExp(`~ told ${id}`));
    assert.equal(s.q('director.notebook.rows').find(row => row.key === id).state, 'waiting');
    await s.say([GROWN]);
    await s.say([]);
    assert.deepEqual(s.out(), [['ys', s.now().turn, null]], 'asked once she grew');
    assert.match(s.tail(), new RegExp(`~ told ${id}`));
    s.rebuilt('asked once grown');
});

test('a newborn\'s untold secret stays in the narrator\'s not-yet-told list while someone else is asked: only the ask waits for her', async () => {
    const s = await notebookSuite({ records: { [BRAM]: person(BRAM, 'Bram'), [YS]: infant() } });
    await s.say([]);
    assert.equal((await s.make(YS, YS_SECRET, YS_CLUES)).ok, true);
    await s.make();
    const [ys, bram] = [key(s, YS), key(s, BRAM)];
    for (let i = 0; i < 3 && !s.rows().length; i += 1) await s.say([]);
    assert.deepEqual(s.out().map(row => row[0]), ['bram'], 'Bram is asked, Ys is not');
    assert.match(s.tail(), new RegExp(`~ told ${bram}`));
    assert.match(s.tail(), new RegExp(`Ys \\(not yet told, ${ys}\\)`), 'kept back all the same');
    assert.doesNotMatch(s.tail(), new RegExp(`~ told ${ys}`));
    s.rebuilt('kept back');
});

test('an infant\'s pack secret stays in the narrator\'s not-yet-told list too; she is never asked for it', async () => {
    const records = withBram();
    Object.assign(records.npc_oren, { apparentAge: '~3', condition: 'newly hatched' });
    const s = await notebookSuite({ records });
    for (let i = 0; i < 4 && !s.rows().length; i += 1) await s.say([]);
    assert.ok(s.out().length && !s.out().some(row => row[0] === 'oren'), 'someone else is asked, Oren is not');
    assert.match(s.tail(), /Oren \(not yet told, rite\)/, 'kept back all the same');
    s.rebuilt('pack kept back');
});

test('the owner\'s whisper: two pieces across a long one-sentence tag tell it, the comma at the join made a full stop', async () => {
    const story = 'She stirs in the sling. "Dark round the wood inside the keg," comes a thread-thin whisper against your throat, barely louder than breath through reeds yet formed in clear, halting words that raise the fine hairs along your neck. "Keep your blood-smell on me. The others will not find us then."';
    const s = await notebookSuite({ records: { [BRAM]: person(BRAM, 'Bram') } });
    await s.say([]);
    await s.make();
    const id = key(s, BRAM);
    await s.tell(story, [told(id, 'Dark round the wood inside the keg. Keep your blood-smell on me. ...')]);
    assert.deepEqual(s.out().at(-1).slice(2), ['told']);
    assert.equal(s.book().marks[id].s, 'told');
    assert.ok(!s.problems().some(text => /no quote found/.test(text)));
    s.rebuilt('told across a long tag');
});
