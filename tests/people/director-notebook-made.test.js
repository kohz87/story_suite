import test from 'node:test';
import assert from 'node:assert/strict';
import { notebookSuite, person, BRAM, SECRET } from './helpers/notebook-suite.js';
import { notebookDomain } from '../../modules/director/notebook/domain.js';
import { redactRequest } from '../../modules/director/ready/wording.js';

// A secret the story made up for Bram (who has none of his own): stored on the reply it was made after, asked for, told with `~ told`, and every way back.
const only = (more = {}) => ({ [BRAM]: person(BRAM, 'Bram', more) });
const told = (id, quote = 'The story goes on') => `~ told ${id} | quote: "${quote}"`;
const key = s => Object.keys(s.book()?.made ?? {})[0];
const newest = s => s.host.ctx.chat.length - 1;
const valid = s => assert.deepEqual(notebookDomain.validate(s.book()), []);

test('the made step: kept on the newest reply only, once a person; a swipe, a delete and the switch take it back', async () => {
    const s = await notebookSuite({ records: only() });
    await s.say([]);
    const first = s.sid();
    await s.say([]);
    assert.equal((await s.make(BRAM, SECRET, [], first)).ok, false, 'the head moved on');
    assert.equal(s.book(), undefined);
    assert.equal((await s.make(BRAM, 'Too short.')).ok, false, 'twenty characters at least');
    const made = await s.make();
    assert.equal(made.ok, true);
    assert.deepEqual(made.receipt.data, { made: key(s) });
    assert.equal(made.receipt.summary, '');
    assert.match(key(s), /^nb_[0-9a-f]{8}$/);
    assert.deepEqual(s.book().made[key(s)].clues.length, 2);
    assert.equal((await s.make(BRAM, `${SECRET} Again.`)).ok, false, 'one a person');
    valid(s);
    s.rebuilt('made');
    await s.swipe([]);
    assert.deepEqual(s.book()?.made ?? {}, {}, 'a swipe of the reply it was made after takes it back');
    assert.equal((await s.make()).ok, true);
    await s.say([]);
    await s.say([]);
    await s.host.st.deleteMessage(newest(s) - 4);   // the reply it was made after
    assert.deepEqual(s.book()?.made ?? {}, {});
    s.rebuilt('its reply deleted');
    s.set('ready.on', false);
    assert.equal((await s.make()).ok, false, 'off');
});

test('someone from a pack or with notes of their own gets none; due lists who may, best first', async () => {
    const s = await notebookSuite({ records: { ...only(), npc_ada: person('npc_ada', 'Ada', { seenCount: 12, present: false, withYou: true }), npc_cal: person('npc_cal', 'Cal', { seenCount: 6 }), npc_dee: person('npc_dee', 'Dee', { secrets: [{ meter: 'trust', at: 20, text: 'She once ran away from the convent school.' }] }) } });
    await s.say([]);
    assert.deepEqual(s.q('director.notebook.due').map(row => row.name), ['Bram', 'Ada'], 'Cal was in six replies; Dee has a note of her own');
    assert.equal((await s.make('npc_dee', SECRET)).ok, false);
    assert.equal((await s.make('npc_oren', SECRET)).ok, false, 'nobody of that id');
    await s.make();
    assert.deepEqual(s.q('director.notebook.due').map(row => row.name), ['Ada']);
});

test('asked for with a ~ told line; told by a quote of the reply alone; misses, waits and held apply; unasked lines are refused', async () => {
    const s = await notebookSuite({ records: only() });
    await s.say([]);
    assert.equal(s.head().ready, undefined, 'nothing to ask yet');
    await s.make();
    const id = key(s);
    await s.tell('The story goes on.', [told(id, 'I ask about the harbour boats')], 'I ask about the harbour boats');
    const tail = s.tail();
    assert.ok(tail.includes(`Then write: ~ told ${id} | quote: "exact words from this reply".`));
    assert.doesNotMatch(tail, /~ reveal Bram/);
    assert.equal(Object.values(s.sent()).join('\n').split(SECRET).length, 2, 'the secret once in the whole prompt');
    assert.equal(redactRequest(tail).includes(SECRET), false);
    // (a refused line is no line of the story: the reply passed it over, as one with no change line)
    assert.deepEqual(s.out(), [['bram', 1, null]], 'a quote of the reader\'s message is no telling');
    assert.equal(s.book().marks[id], undefined);
    await s.swipe([told('nb_00000000'), '~ npc Bram | trust: +1']);
    assert.deepEqual(s.out(), [['bram', 1, 'missed']], 'another id (the line beside it makes the reply a miss)');
    await s.swipe(['~ held Bram | why: danger']);
    assert.deepEqual(s.out(), [['bram', 1, 'held:danger']]);
    await s.swipe([told(id, 'Another way')]);
    assert.deepEqual(s.out(), [['bram', 1, 'told']]);
    assert.deepEqual(s.book().marks[id], { s: 'told', by: 'story', turn: 1 });
    assert.equal(s.q('director.notebook.rows')[0].state, 'told');
    assert.deepEqual(s.q('director.notebook.lines').known, [{ person: BRAM, text: SECRET }]);
    const whys = [];
    for (let i = 0; i < 4; i += 1) { await s.say([told(id)]); whys.push(s.now().why); }
    assert.deepEqual(whys, ['wait', 'wait', 'wait', 'none'], 'three replies between two tellings');
    assert.equal(s.rows().length, 1, 'told once, never asked again; the unasked lines changed nothing');
    s.rebuilt('told');
    valid(s);
});

test('a ~ told quote of two spoken pieces joined across the dialogue tag tells it; two pieces far apart do not', async () => {
    const story = '"I can\'t see once the light goes," he says, hardly more than breath. The strap tugs, and the wagons roll on past the second shed and the ford. "Past the fire there\'s nothing, it\'s just black."';
    const s = await notebookSuite({ records: only() });
    await s.say([]);
    await s.make();
    const id = key(s);
    await s.tell(story, [told(id, 'I can\'t see once the light goes. The strap tugs, and the wagons roll on.')]);
    assert.deepEqual(s.out(), [['bram', 1, null]], 'speech and narration with no quote mark between: refused');
    await s.swipe([]);
    await s.tell(story.replace(' The strap tugs, and the wagons roll on past the second shed and the ford.', ''), [told(id, 'I can\'t see once the light goes. Past the fire there\'s nothing, it\'s just black.')]);
    assert.deepEqual(s.out().at(-1).slice(2), ['told']);
    assert.deepEqual(s.book().marks[id], { s: 'told', by: 'story', turn: s.book().marks[id].turn });
    s.rebuilt('told across a tag');
});

test('a made-up secret passed over is asked again after the wait; three misses rest it', async () => {
    const s = await notebookSuite({ records: only() });
    await s.say([]);
    await s.make();
    for (let i = 0; i < 14; i += 1) await s.say(['~ npc Bram | trust: +1']);
    assert.deepEqual(s.out().map(row => [row[1], row[2]]), [[1, 'missed'], [2, 'missed'], [6, 'missed'], [14, 'missed']]);
});

test('the secret\'s words are only in the notebook and its step: never in a receipt, the chat\'s words, another domain or a page of what was sent', async () => {
    const s = await notebookSuite({ records: only() });
    await s.say([]);
    await s.make();
    await s.say([told(key(s))]);
    await s.say([]);
    const { notebook, ...rest } = s.head();
    assert.ok(JSON.stringify(notebook).includes(SECRET));
    assert.equal(JSON.stringify(rest).includes(SECRET), false);
    for (const receipt of s.host.store.receipts()) assert.equal(JSON.stringify({ summary: receipt.summary, data: receipt.data }).includes(SECRET), false, receipt.type);
    assert.equal(s.host.ctx.chat.some(message => String(message.mes).includes(SECRET)), false);
});

test('swipe, Re-read on and off, a middle delete, the made reply deleted under a later telling, an edit and a mark: all equal live, nothing left over', async () => {
    const s = await notebookSuite({ records: only() });
    await s.say([]);
    await s.make();
    const id = key(s);
    const madeAt = newest(s);
    await s.say([told(id)]);
    await s.swipe([]);
    assert.equal(s.book().marks[id], undefined, 'the swipe has no telling');
    await s.swipe([told(id, 'Another way')]);
    s.rebuilt('swipe');
    const at = newest(s);
    const before = JSON.stringify(s.book());
    assert.equal((await s.host.turn.reread(at)).ok, true);
    s.set('ready.on', false);
    assert.equal((await s.host.turn.reread(at)).ok, true);
    assert.equal(JSON.stringify(s.book()), before, 'Re-read on and off keep the telling');
    s.set('ready.on', true);
    await s.say([]);
    assert.equal((await s.host.sdk.command('director.notebook.edit', { key: id, person: BRAM, text: 'He sold the family boat and lied about the storm.' })).ok, true);
    await s.say([]);
    await s.say([]);
    await s.host.st.deleteMessage(newest(s) - 2);   // a middle reply
    s.rebuilt('middle delete');
    const kept = JSON.stringify(s.book());
    for (const on of [true, false]) {
        s.set('ready.on', on);
        assert.equal((await s.host.turn.reread(madeAt)).ok, true);
        assert.equal(JSON.stringify(s.book()), kept, `the made reply Re-read with the switch ${on ? 'on' : 'off'}: its step and the later mark and edit stand`);
    }
    s.set('ready.on', true);
    s.rebuilt('made reply Re-read');
    await s.host.st.deleteMessage(madeAt);
    assert.deepEqual(s.book().made, {});
    valid(s);
    assert.deepEqual(s.problems(), []);
    assert.deepEqual([s.q('director.notebook.rows'), s.q('director.notebook.lines').known], [[], []], 'a mark and an edit outliving their secret are passed over');
    assert.equal((await s.make()).ok, true, 'and the notebook may make one again');
    assert.deepEqual([s.book().marks, s.book().edits, s.q('director.notebook.rows')[0].state], [{}, {}, 'live'], 'the same words made again start untold');
    s.rebuilt('made reply deleted');
});

test('the made-up secret call reads every made-up secret already in the story (director.notebook.texts): the reader\'s words once edited; null while off', async () => {
    const s = await notebookSuite({ records: only() });
    await s.say([]);
    assert.deepEqual(s.q('director.notebook.texts'), []);
    await s.make();
    assert.deepEqual(s.q('director.notebook.texts'), [{ person: BRAM, text: SECRET }]);
    const words = 'He lost his brother\'s boat at dice and blames the storm.';
    assert.equal((await s.host.sdk.command('director.notebook.edit', { key: key(s), person: BRAM, text: words })).ok, true);
    assert.deepEqual(s.q('director.notebook.texts'), [{ person: BRAM, text: words }]);
    s.set('ready.on', false);
    assert.equal(s.q('director.notebook.texts'), null);
});
