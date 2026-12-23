// Several of a thing given to someone NPC State holds who is nowhere in the reply (static rule mark `absentGift`): they stay in the Bag; anyone the reply
// has or tells of, a companion, a stranger and a single thing go as they did. Through the real pipeline, on the random chats' host.
import test from 'node:test';
import assert from 'node:assert/strict';
import { openWorld } from '../../suite/qa/helpers/random/world.js';
import { unmarked } from '../skills/skills-pass-helpers.js';

const said = lines => `The story goes on.\n<Changes>\n${lines.join('\n')}\n</Changes>`;
const plain = value => JSON.parse(JSON.stringify(value));
const GIVE = '- item Rope | qty: 3 | to: Joost';

async function begin(t, ...lines) {
    t.mock.method(console, 'warn', () => {});
    const host = await openWorld();
    t.after(() => host.close());
    const send = async (...each) => { await host.send('Go on.', said(each)); await host.settled(); };
    await send('~ place Sails', '+ item Rope | qty: 5', ...lines);
    return { host, send };
}
const ropes = host => {
    const { defs, stacks } = host.head().domains.inventory;
    return Object.values(stacks).filter(stack => defs[stack.def].name === 'Rope' && stack.owner === 'party').reduce((sum, stack) => sum + stack.qty, 0);
};
const rows = host => host.turn.problems().filter(row => row.kind === 'notUsed').map(row => row.message);
async function same(host) {
    const live = plain(host.head());
    host.store.rebuild();
    assert.deepEqual(plain(host.head()), live, 'rebuild == live');
    const cold = await openWorld(host);
    try { assert.deepEqual(plain(cold.head()), live, 'reload == live'); } finally { cold.close(); }
    const left = ropes(host);
    assert.equal((await host.sdk.reread(host.ctx.chat.length - 1)).ok, true);
    assert.equal(ropes(host), left, 'Re-read == live');
}

test('three given to someone who is not here stay in the Bag, and the Problems list says so', async t => {
    const { host, send } = await begin(t);
    await send(GIVE);
    assert.equal(ropes(host), 5);
    assert.deepEqual(rows(host), [`"${GIVE}" was not used: Joost is not here, so the 3 Rope stay with you`]);
    await same(host);
});

test('someone who was here in an earlier reply and left is not here', async t => {
    const { host, send } = await begin(t, '+ present Joost');
    await send('- present Joost');
    await send(GIVE);
    assert.equal(ropes(host), 5);
});

const THERE = {
    'whose place is the scene\'s, with no line now': [['~ npc Joost | where: Sails'], [GIVE]],
    'in the scene': [['+ present Joost'], [GIVE]],
    'arriving, told after the gift': [[], [GIVE, '+ present Joost']],
    'arriving, told before it': [[], ['+ present Joost', GIVE]],
    'leaving, told before the gift': [['+ present Joost'], ['- present Joost', GIVE]],
    'leaving, told after it': [['+ present Joost'], [GIVE, '- present Joost']],
    'left behind by the move': [['+ present Joost'], ['~ place Weir', GIVE]],
    'coming along': [[], ['~ place Weir | with: Mara, Joost', GIVE]],
    'met on the way, told by a line of their own': [[], [GIVE, '~ npc Joost | trust: up | why: a kind word']],
    'met on the way and left where they live': [[], ['~ place Weir', GIVE, '~ npc Joost | where: Ford']],
    'sent off with them': [[], [GIVE, '+ away Joost — takes the rope north']],
};
for (const [how, [before, lines]] of Object.entries(THERE)) {
    test(`the ordinary loss goes on for someone ${how}`, async t => {
        const { host, send } = await begin(t, ...before);
        await send(...lines);
        assert.equal(ropes(host), 2);
        assert.ok(rows(host).some(row => row.includes('Joost keeps none of them as a keepsake')), 'the note is as it was');
        await same(host);
    });
}

test('a stranger, a courier or a shop is the ordinary loss; so is one thing to someone absent, who keeps it', async t => {
    const { host, send } = await begin(t);
    await send('- item Rope | qty: 2 | to: the ferryman');
    assert.equal(ropes(host), 3);
    await send('- item Rope | to: Joost');
    assert.equal(ropes(host), 2);
    assert.deepEqual(host.sdk.query('people.dossier', { name: 'Joost' }).keepsakes.map(each => each.name), ['Rope']);
});

test('several to a companion with you are theirs, and news of someone away does not bring them here', async t => {
    const { host, send } = await begin(t);
    await send('- item Rope | qty: 2 | to: Sai');
    assert.equal(ropes(host), 3);
    await send('+ away Joost — up north');
    await send(GIVE, '! away Joost — reached Ford');
    assert.equal(ropes(host), 3);
});

test('more than the Bag holds is refused for that, as before; a reply from before the mark loses them as it did', async t => {
    const { host, send } = await begin(t);
    await send('- item Rope | qty: 9 | to: Joost');
    assert.match(rows(host).at(-1), /There is only Rope ×5 left/);
    const restore = unmarked(host, 'absentGift');
    await send(GIVE);
    restore();
    assert.equal(ropes(host), 2);
    assert.equal((await host.sdk.reread(host.ctx.chat.length - 1)).ok, true);
    assert.equal(ropes(host), 2, 'and on a Re-read');
});
