// Reads made once per reply: a hidden name's check is kept with its set of words, and [Earlier days] makes each name a pattern once. The answers are
// those of asking afresh, and changed words, lines or names change them.
import test from 'node:test';
import assert from 'node:assert/strict';

import { backlogBlock } from '../../../../modules/world/chronicle/backlog.js';
import { SURFACE, surface } from '../../../../modules/world/chronicle/pick-parts/surface.js';
import { part } from '../../../../modules/world/chronicle/index.js';
import { namesHidden } from '../../../../modules/world/world/known-parts/hidden.js';
import { lines, makeState, runCommand } from './helpers/fake-ctx.js';

const DAY = 1440;

test('a line is checked against its own set of words: the kept answer is the fresh one, and other or added words change it', () => {
    const said = ['The Grey Pact was signed', 'greypact', 'Arc ended: Salt', 'New arc: Salt', '', null, 'A pact, grey', 'the grey-pact', 'Rope bought'];
    const words = new Set(['grey pact', 'rope']);
    const fresh = () => said.map(line => namesHidden(line, new Set(words)));
    assert.deepEqual(said.map(line => namesHidden(line, words)), fresh());
    assert.deepEqual(said.map(line => namesHidden(line, words)), fresh(), 'asked again');
    assert.equal(namesHidden('Salt was sold', words), false);
    words.add('salt');
    assert.equal(namesHidden('Salt was sold', words), true, 'a word added later counts');
    assert.equal(namesHidden('Salt was sold', new Set(['grey pact'])), false, 'another set, another answer');
    assert.deepEqual([namesHidden('Arc ended: Salt', null), namesHidden('Rope bought', new Set())], [true, false]);
});

test('[Earlier days] finds whole names in any case, with their marks taken as written, and other names give another block', () => {
    const day = (at, line) => ({ day: at, date: `Day ${at}`, short: 'quiet.', happened: [], eventLines: [line], search: line });
    const days = [day(10, 'DERK paid'), day(11, 'Derkson left'), day(12, 'Met Mr. (Grey) at dusk'), day(13, 'Mr X (Grey) sang'), day(18, 'a'), day(19, 'b')];
    const shown = names => backlogBlock({ days, now: 20 * DAY, ...names }).slice(1).map(line => Number(line.match(/Day (\d+)/)[1]));
    assert.deepEqual(shown({}), [19, 18]);
    assert.deepEqual(shown({ present: ['Derk'] }), [19, 18, 10]);
    assert.deepEqual(shown({ threads: ['Mr. (Grey)'] }), [19, 18, 12]);
    assert.deepEqual(shown({ place: 'derkson', present: ['', null] }), [19, 18, 11]);
    assert.deepEqual(shown({ present: ['Derk'] }), shown({ present: ['Derk'] }));
});

test('the pick of news asks its questions before it opens the chronicle, and picks what it did when it opened it first', () => {
    const block = ['Border War', 'Red Plague', 'Dragon Calamity', 'Grain Shortage', 'Long Winter', 'Guild Strike'].map(name => `+ world ${name} — trouble`).join('\n');
    const open = lines(makeState({ minutes: DAY, place: 'Bluewatch' }), block).state;
    const opened = (ctx, payload) => surface({ ...ctx, read: name => (name === 'chronicle' ? null : ctx.read(name)) }, payload);
    let state = open;
    const picks = new Set();
    for (let seed = 1; seed <= 12; seed += 1) {
        let drafted = false;
        const late = (ctx, payload) => surface({ ...ctx, draft: name => { drafted = true; return ctx.draft(name); }, query: (name, args) => { assert.equal(drafted, false, name); return ctx.query(name, args); } }, payload);
        const run = handler => runCommand(state, handler, { at: seed }, { cause: 'system', seed });
        const now = run(late);
        assert.equal(now.ok, true, now.message);
        assert.deepEqual([now.state, now.result, now.ops], [run(opened).state, run(opened).result, run(opened).ops]);
        picks.add(now.result.data.ids.join());
        state = now.state;
    }
    assert.ok(picks.size > 1, 'the rounds change the pick');
    assert.equal(typeof part.commands[SURFACE], 'function');
});
