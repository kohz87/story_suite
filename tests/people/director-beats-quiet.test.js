// A quiet moment on the real host: after the narrator held back a piece of news for danger and was asked for it again, the next free reply may rest. Once for
// the run; the same on a swipe, a Re-read and a rebuild; nothing stored but the pulse's own result.
import test from 'node:test';
import assert from 'node:assert/strict';
import { folk, livesSuite, person } from './helpers/lives-suite.js';
import { steady } from './helpers/steady-random.js';

const WORLD = /World this reply: [^\n]*/;
const line = s => WORLD.exec(s.tail())?.[0] ?? '';
const QUIET = /A quiet moment/;

// One reply; asked for the news, the narrator holds it back for danger the first time and tells it the next (the same reply again, as the narrator answers it).
async function reply(s, answers) {
    await s.tell('The story goes on.', []);
    const news = /Then write: ~ news (\w+) \|/.exec(s.tail());
    if (!news) return;
    const told = answers.shift() === 'tell';
    const name = s.host.head().domains.chronicle.events[news[1]].summary.replace(/\.$/, '');
    await s.host.swipe(told ? `"${name}," someone says.\n\n<Changes>\n~ news ${news[1]} | quote: "${name}"\n</Changes>` : 'Steel rings out in the alley.\n\n<Changes>\n~ held news | why: danger\n</Changes>');
    await s.adapter.ticked();
}

test('after a hold for danger and the request again: one quiet moment, told once; a swipe, a Re-read and a rebuild the same', () => steady(async () => {
    const s = await livesSuite({ news: true, records: folk([person('Oren', ''), person('Kest', '')]) });
    s.stand(['Oren']);
    await s.happen('ev_story001', { name: 'The mill burns · June 2, 1200', summary: 'The mill of Bluewatch burns to the ground.', daysAgo: 1 });
    const answers = ['hold', 'tell'];
    const kinds = [];
    for (let i = 0; i < 10 && !QUIET.test(line(s)); i += 1) {
        await reply(s, answers);
        kinds.push(s.pulse().at(-1).skipped ?? s.pulse().at(-1).kind);
    }
    assert.deepEqual(answers, [], `the news was asked for twice: ${kinds.join(' ')}`);
    assert.equal(line(s), 'World this reply: A quiet moment, if the scene allows it: nothing need press for now. The scene may rest with one small calm thing of the place, a sound, a smell, the light or the weather; nothing new needs to begin.');
    assert.deepEqual(kinds.slice(-3), ['asked', 'asked', 'BREATHER']);
    const kept = () => JSON.stringify([s.pulse(), s.lv()]);   // (a swipe is another reply: the other domains keep its own id)
    const was = kept();
    await s.swipe([]);
    assert.match(line(s), QUIET);
    assert.equal(kept(), was, 'a swipe: the same');
    assert.ok(s.same(), 'a rebuild gives the same');
    assert.equal((await s.host.turn.reread(s.host.store.headIndex())).ok, true);
    assert.equal(kept(), was, 'a Re-read: the same');
    assert.equal(Object.keys(s.lv().beats ?? {}).length, 0, 'nothing marked');
    for (let i = 0; i < 6; i += 1) { await s.reply(); assert.doesNotMatch(line(s), QUIET); }
    const { receipt } = s.host.store.receipts().find(item => item.receipt.data?.kind === 'BREATHER');
    assert.equal(receipt.data.shown, 'World this reply: A quiet moment');
    assert.deepEqual(s.problems(), []);
}));
