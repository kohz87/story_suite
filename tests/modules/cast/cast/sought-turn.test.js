// The planner's calls run one after another: a sought question whose turn comes after the story has left it behind is never sent.
import test from 'node:test';
import assert from 'node:assert/strict';

import { OPENING, castHost, castSource, createFakeModel, entry, said, settle } from './helpers.js';

const TEMIWA = entry('temiwa', {
    name: 'Sister Temiwa', aliases: ['Temiwa'], about: 'A frontier healer and the keeper of its dead.', role: 'Saintess candidate, healer',
    start: { place: 'Kesh', goal: 'Serve out the posting.', routine: 'Watchhouse infirmary by day.' },
});

const soughtCalls = model => model.calls.filter(call => /People who might fit/.test(call.prompt));

test('a sought question whose turn comes after the story has left it behind is never sent; one the next reply can still read is', async t => {
    t.mock.method(console, 'warn', () => {});
    let open = null;
    // The first planner call hangs until the test answers it; the questions asked meanwhile wait their turn behind it.
    const model = createFakeModel([], { fallback: () => (open ? '' : new Promise(resolve => { open = resolve; })) });
    const host = await castHost({ source: castSource([TEMIWA]), model });
    try {
        await host.send('Hello.', said('Dawn in Harrow.', OPENING));
        for (const n of [1, 2, 3, 4]) await host.send(`Is there a healer around, try ${n}?`, said('Nobody answers.'));
        assert.equal(soughtCalls(model).length, 1, 'one out, the rest waiting');
        open('');
        await settle();
        const sentTries = soughtCalls(model).map(call => /try (\d)/.exec(call.prompt)?.[1]);
        assert.deepEqual(sentTries, ['1', '3', '4'], 'try 2 is two replies behind: no reply to come reads it, so it is not sent');
    } finally {
        host.close();
    }
});
