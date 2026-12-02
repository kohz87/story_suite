// B-b3-3: "module.init.<id>" from a click resets a module's domains. With a party module that
// owns actors, every stack and purse its members held is left with an owner id nobody has: the
// value is out of reach and no receipt says where it went.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHost } from '../../../testkit/index.js';
import { reply } from './helpers/econ.js';

const partyModule = () => ({
    id: 'b3-party', name: 'B3 party', version: '0.0.0',
    domains: { party: { initial: () => ({ actors: {} }) } },
    commands: {
        'b3.join'(ctx, { id }) {
            ctx.draft('party').actors[id] = { id, name: 'Lyra' };
            return { summary: 'Lyra joins.' };
        },
    },
});

test('module.init.<id> cannot be run from a click', async () => {
    const host = await createHost({ modules: [partyModule()] });
    try {
        await host.send('We camp.', reply('A fire.', ['+ item Torch | qty: 3', '+ coin 20']));
        assert.equal((await host.sdk.command('b3.join', { id: 'ac_lyra0001' })).ok, true);
        const wiped = await host.sdk.command('module.init.b3-party', {});
        assert.equal(wiped.ok, false, `a click reset the party: ${wiped.receipt?.summary}`);
        assert.deepEqual(Object.keys(host.head().domains.party.actors), ['ac_lyra0001'], 'the module kept its actors');
    } finally { host.close(); }
});
