// The two lines of a person's news: whole within the pulse's room, whatever the goal holds.
import test from 'node:test';
import assert from 'node:assert/strict';
import { absentLine, hereLine, personNews } from '../../../modules/director/lives/word.js';
import { goalKey } from '../../../modules/director/lives/domain.js';

test('the approved words, for someone here and for someone absent', () => {
    assert.equal(hereLine({ name: 'Kest', goal: 'Buy back the mill.', how: 'headway' }, 330), 'Kest, now here, has been busy since you last saw them. Their goal, "Buy back the mill", has come closer. Show it in passing, in one thing they say, carry or do; nobody explains it at length.');
    assert.match(hereLine({ name: 'Kest', goal: 'Buy back the mill', how: 'done' }, 330), /", is reached\. .* at length\. Then write their next goal as a change line\.$/);
    assert.equal(absentLine({ name: 'Kest', goal: 'Buy back the mill', how: 'setback', teller: 'Oren' }, 330), 'Oren has had word of Kest, who is not here. Kest\'s goal, "Buy back the mill", has met a setback. Oren mentions it in one line; Kest does not appear.');
});

test('a long goal is cut to 90 characters, and further where the names are long; its quotes and line ends do no harm', () => {
    const goal = `find "the bell"\nthat ${'rang on and on '.repeat(20)}`;
    const name = 'Sister Temiwa of the Long Stair at Highma';
    const { length } = /goal, "([^"]*)"/.exec(hereLine({ name: 'Kest', goal, how: 'headway' }, 330))[1];
    assert.ok(length > 80 && length <= 90, `${length}`);
    for (const how of ['headway', 'setback', 'done']) {
        for (const line of [hereLine({ name, goal, how }, 330), absentLine({ name, goal, how, teller: name }, 330)]) {
            assert.ok(line.length <= 330, `${line.length}`);
            assert.match(line, /goal, "find 'the [^"\n]*…", /);
        }
    }
});

test('news of someone absent: a teller who cannot talk yet tells none (talk: 1); a step from before chooses as it did', () => {
    const npcs = { npc_kest: { name: 'Kest', goal: 'Buy back the mill' }, npc_ys: { name: 'Ys', condition: 'newly hatched' }, npc_oren: { name: 'Oren' } };
    const domains = { lives: { rows: { lv_00000001: { person: 'npc_kest', day: 1, goal: goalKey('Buy back the mill'), how: 'setback' } }, told: {}, now: null }, people: { npcs, turn: 4 } };
    const ctx = { read: name => domains[name], draft: () => ({}) };
    const list = [{ id: 'npc_kest', name: 'Kest', present: false }, { id: 'npc_ys', name: 'Ys', present: true }, { id: 'npc_oren', name: 'Oren', present: true }];
    const query = ties => name => (name === 'people.list' ? list : name === 'people.ties' ? ties : null);
    const news = (ties, payload) => personNews({ ctx, query: query(ties), payload, clock: 10 * 1440, kind: 'LIVES', max: 330 })?.line ?? null;
    const ys = [{ aId: 'npc_kest', bId: 'npc_ys' }];
    assert.match(news(ys, { lives: 1 }), /^Ys has had word of Kest/, 'before: as it was');
    assert.equal(news(ys, { lives: 1, talk: 1 }), null, 'Ys cannot talk yet');
    assert.match(news([...ys, { aId: 'npc_oren', bId: 'npc_kest' }], { lives: 1, talk: 1 }), /^Oren has had word of Kest/, 'someone who can');
});
