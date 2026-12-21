// The checks module as the host registers it, with no RPG and no Story Director: a `? check` line is rolled when the reply is read, and its result row
// is the same after a swipe, a swipe back, an edited Re-read, a middle delete, a rewind and a reload (replay == live).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHost } from '../../../testkit/index.js';
import { checksModule } from '../../../modules/checks/module.js';

const reply = (text, ...lines) => `${text}\n\n<Changes>\n${lines.join('\n')}\n</Changes>`;
const rows = host => host.sdk.query('checks.recent', {});

test('a ? check line is rolled once, told as [Happened] next, and replays', async t => {
    const host = await createHost({ modules: [checksModule] });
    t.after(() => host.close());
    const live = label => {
        const before = JSON.stringify(host.head());
        host.store.rebuild();
        assert.equal(JSON.stringify(host.head()), before, `${label}: rebuild == live`);
    };

    await host.send('I climb.', reply('You reach for the ledge.', '? check AGI — climb the wall | dc: very hard'));
    assert.deepEqual(host.turn.problems(), []);
    const [first] = rows(host);
    assert.equal(rows(host).length, 1);
    assert.deepEqual([first.who !== '', first.skill, first.stat, first.difficulty, first.dc], [true, 'AGI', 'AGI', 'master', 17], 'rule mark rankTasks: an older word reads as its task level');
    assert.ok(first.die >= 1 && first.die <= 20);
    assert.equal(first.total, first.die + first.mod);
    live('first reply');

    const { request } = await host.send('Go on.', reply('You go on.', '? check stealth — slip past'));
    assert.match(JSON.stringify(request.chat), /\[Happened\]/u, 'the next reply is told the result');
    assert.equal(rows(host).length, 2);
    assert.equal(rows(host)[0].dc, 11, 'no dc: the default difficulty, the adept task level');
    live('second reply');

    const second = structuredClone(rows(host)[0]);
    await host.swipe(reply('You wait instead.', '? check WIS — listen | dc: easy'));
    assert.deepEqual([rows(host).length, rows(host)[0].stat, rows(host)[0].dc], [2, 'WIS', 5]);
    live('swipe');
    await host.st.swipeTo(host.ctx.chat.length - 1, 0);
    await host.turn.onChatChanged();
    assert.deepEqual(rows(host)[0], second, 'the swipe back has its own die again');
    live('swipe back');

    // an edited Re-read: a story line is added to the reply's text; the check keeps its die
    const at = host.ctx.chat.length - 1, text = host.ctx.chat[at].mes;
    await host.st.editMessage(at, text.replace('</Changes>', '~ weather rain\n</Changes>'));
    assert.equal((await host.sdk.reread(at)).ok, true);
    assert.deepEqual([rows(host).length, rows(host)[0].die, rows(host)[0].total], [2, second.die, second.total], 'Re-read keeps the die');
    live('edited Re-read');
    await host.store.flush();
    const kept = JSON.stringify(host.head()), meta = structuredClone(host.ctx.chatMetadata);
    await host.st.loadChat(structuredClone(host.ctx.chat), 'reloaded');
    host.ctx.chatMetadata = meta;
    assert.equal(JSON.stringify(host.head()), kept, 'reload == live');

    // a rewind to before the last reply's check takes its row back
    const entry = host.store.receipts().filter(item => item.index === at).find(item => item.receipt.type === 'capture.check');
    assert.ok(entry, 'the reply holds its check');
    assert.equal((await host.sdk.rewind({ index: entry.index, beforeRev: entry.receipt.rev })).ok, true);
    assert.deepEqual(rows(host).map(row => row.evidence), [first.evidence], 'the rewind takes the second row');
    live('rewind');

    await host.st.deleteMessage(2);
    assert.ok(rows(host).every(row => row.evidence !== first.evidence), 'a middle delete takes its row');
    assert.deepEqual(host.sdk.query('checks.results', { evidence: first.evidence }), []);
    live('middle delete');
});
