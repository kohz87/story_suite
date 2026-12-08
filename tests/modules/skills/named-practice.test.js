// Practice from a straining skill the reply names (owner, 3 Dec: Windstep carried a dead run and got nothing): a skill in backticks grows by a
// gain-1 practice after the reply's lines, unless a check or a practice line of the reply grew it; free skills only under skillsPass; replay == live.
import test from 'node:test';
import assert from 'node:assert/strict';
import { begin, reply, skills } from './host-setup.js';
import { unmarked } from './skills-pass-helpers.js';
import { namedSkills } from '../../../modules/skills/named-practice.js';

test('the names in backticks, straining skills only, the hidden block left out', () => {
    const rows = [{ id: 'sk_a', name: 'Windstep', cost: 'straining' }, { id: 'sk_b', name: 'Windsense', cost: 'free' }, { id: 'sk_c', name: 'Windshot', cost: 'very straining' }];
    assert.deepEqual(namedSkills('You run on `Windstep` while `Windsense` listens.\n<!-- `Windshot` -->', rows), ['sk_a']);
    assert.deepEqual(namedSkills('You use Windstep with no backticks.', rows), []);
    assert.deepEqual(namedSkills('`Windstep`, `Windsense`, `Unknown`.', rows, true), ['sk_a', 'sk_b'], 'under skillsPass every skill counts');
});

test('a named straining skill grows once after the reply, not after a check or a practice line of it, and replay == live', async t => {
    const { host, live } = await begin(t);
    await host.sdk.command('skills.apply', { write: 'wr_create02', skills: [{ name: 'Archery', rank: 'Adept', cost: 'straining' }, { name: 'Windsense', cost: 'free' }] }, { cause: 'ui' });
    const before = skills(host);
    const restore = unmarked(host, 'skillsPass');
    await host.send('I run.', reply('You run with `Archery` in hand and `Windsense` open.', '~ time 9:00 am'));
    restore();
    assert.ok(skills(host).Archery[1] > before.Archery[1], 'Archery grew');
    assert.deepEqual(skills(host).Windsense, before.Windsense, 'a free skill never, on a reply without skillsPass');
    const after = skills(host);
    await host.send('Again.', reply('Another `Archery` shot.', '~ practice Archery — the far mark | gain: 1'));
    const once = skills(host).Archery[1];
    assert.deepEqual(host.turn.problems().filter(problem => !problem.quiet && !/No module keeps/.test(problem.message)).map(problem => problem.message), [], 'no Problem when the line already grew it');
    assert.ok(once > after.Archery[1]);
    live('named');
    await host.store.flush();
    const head = JSON.stringify(host.head()), meta = structuredClone(host.ctx.chatMetadata);
    await host.st.loadChat(structuredClone(host.ctx.chat), 'reloaded');
    host.ctx.chatMetadata = meta;
    assert.equal(JSON.stringify(host.head()), head, 'reload == live');
});

test('under skillsPass a named skill with no strain cost grows too, live and on Re-read', async t => {
    const { host, live } = await begin(t);
    await host.sdk.command('skills.apply', { write: 'wr_create03', skills: [{ name: 'Windsense' }] }, { cause: 'ui' });
    await host.send('I listen.', reply('`Windsense` opens.', '~ time 9:00 am'));
    assert.ok(skills(host).Windsense[1] > 0);
    const before = JSON.stringify(host.head());
    assert.equal((await host.turn.reread(host.ctx.chat.length - 1)).ok, true);
    assert.equal(JSON.stringify(host.head()), before, 'Re-read == live');
    live('named, no cost');
});
