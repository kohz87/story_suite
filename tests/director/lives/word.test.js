// The two lines of a person's news: whole within the pulse's room, whatever the goal holds.
import test from 'node:test';
import assert from 'node:assert/strict';
import { absentLine, hereLine } from '../../../modules/director/lives/word.js';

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
            assert.match(line, /goal, "find 'the bell'[^"\n]*…", /);
        }
    }
});
