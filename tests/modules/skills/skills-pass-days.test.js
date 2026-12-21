// A roll's practice reaches no summary reader: the day facts the chronicle keeps and the [Earlier days] lines the narrator is told have the
// check's result without it, while the reply's Rolls show it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHost } from '../../../testkit/index.js';
import { createModule } from '../../../modules/director/module.js';
import { checksModule } from '../../../modules/checks/module.js';
import { skillsModule } from '../../../modules/skills/module.js';
import { reply } from './host-setup.js';

const PRACTICE = /\+\d+ (\(reaches [A-Za-z]+, )?\(?\d+\/100\)/u;

test('a day\'s facts and the [Earlier days] lines carry no practice; the reply\'s Rolls do', async t => {
    let sdk;
    const director = createModule({ host: { settings: id => sdk?.settings(id) ?? {}, substitute: text => text } });
    const host = await createHost({ modules: [director, checksModule, skillsModule] });
    sdk = host.sdk;
    t.after(() => host.close());
    await host.send('Hello.', reply('The yard is dark.', '~ time June 2, 1200, 08:00 am'));
    assert.equal((await sdk.command('skills.apply', { write: 'wr_create01', skills: [{ name: 'Archery', rank: 'Adept' }] }, { cause: 'ui' })).ok, true);
    await host.send('I shoot.', reply('You draw.', '~ time June 3, 1200, 08:00 am', '? check Archery — the mark | dc: adept'));   // (rankTasks: at the roller's own rank it rolls)
    const index = host.ctx.chat.length - 1;
    assert.match(sdk.query('reply.rolls', { index })[0].note, PRACTICE);
    for (const day of [4, 5, 6]) await host.send(`Day ${day}.`, reply('A day passes.', `~ time June ${day}, 1200, 08:00 am`));
    const { request } = await host.send('And now?', 'Now this.');
    const facts = JSON.stringify(host.head().domains.chronicle?.dayFacts ?? null);
    assert.match(facts, /You try Archery: d20 /u, 'the check is a fact of its day');
    assert.doesNotMatch(facts, PRACTICE);
    const sent = JSON.stringify(request.chat);
    assert.match(sent, /\[Earlier days\][^"]*You try Archery: d20 /u);
    assert.doesNotMatch(sent, PRACTICE);
});
