// Static rule mark beatLogCut: a fired beat whose line is longer than the quest log keeps (200 characters) is cut there and used, its labels
// kept; a reply with no mark refuses it as before ("chronicle.questLog entries must be …"). Replay == live: Re-read, reload, swipe.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHost } from '../../../../testkit/index.js';
import { createModule } from '../../../../modules/director/module.js';
import { firedByLog } from '../../../../modules/time/tracker/quiet.js';

const reply = (text, lines) => `${text}\n\n<Changes>\n${lines.join('\n')}\n</Changes>`;
const LONG = 'the lamplighter ran the whole length of the quay ringing the harbour bell, waking the net-menders and the toll clerks, and shouting that the grain barge had slipped its moorings in the dark before the turn of the tide';
const FIRED = `! beat Harbour Bell — ${LONG}`;

async function world(t) {
    t.mock.method(console, 'warn', () => {});
    const host = await createHost({ modules: [createModule()] });
    t.after(() => host.close());
    await host.send('Begin.', reply('The quay at dusk.', ['~ time 6:00 pm', '+ beat Harbour Bell — the bell will ring | reach: You must choose']));
    return host;
}
const logTexts = host => Object.values(host.head().domains.chronicle?.questLog ?? {}).map(entry => entry.text).filter(text => text.startsWith('!'));
const refused = host => host.turn.problems().filter(problem => problem.line === FIRED).map(problem => problem.code);

test('a marked reply cuts a long fired beat to the quest log\'s 200 characters and uses it; Re-read, reload and swipe back give the same', async t => {
    const host = await world(t);
    await host.send('Wait.', reply('The bell rings.', [FIRED]));
    const at = host.ctx.chat.length - 1;
    assert.ok(host.ctx.chat[at].extra.storySuite.rules.includes('beatLogCut'));
    assert.deepEqual(refused(host), []);
    const texts = logTexts(host);
    assert.equal(texts.length, 1);
    assert.equal(Array.from(texts[0]).length, 200);
    assert.ok(texts[0].startsWith('! beat Harbour Bell — the lamplighter') && texts[0].endsWith('…'));
    const live = JSON.stringify(host.head());
    assert.equal((await host.turn.reread(at)).ok, true);
    assert.equal(JSON.stringify(host.head()), live);
    await host.st.loadChat(JSON.parse(JSON.stringify(host.ctx.chat)));
    assert.equal((await host.turn.reread(at)).ok, true);
    assert.equal(JSON.stringify(host.head()), live);
    await host.swipe(reply('Nothing rings.', []));
    assert.deepEqual(logTexts(host), []);
    await host.st.swipeTo(at, 0);
    assert.equal(JSON.stringify(host.head()), live);
});

test('labels stay whole when the line is cut, and a short line is kept as written', async t => {
    const host = await world(t);
    await host.send('Wait.', reply('The bell rings.', [`${FIRED} | reach: the quay wakes`]));
    const [text] = logTexts(host);
    assert.ok(Array.from(text).length <= 200 && Array.from(text).length > 190);
    assert.ok(text.endsWith('… | reach: the quay wakes'), text);
    const short = await world(t);
    await short.send('Wait.', reply('The bell rings.', ['! beat Harbour Bell — it rang']));
    assert.deepEqual(logTexts(short), ['! beat Harbour Bell — it rang']);
});

test('when the labels leave no room, an on:/due: label is kept whole and the text and other labels are cut, so the beat is not read as fired', async t => {
    const host = await world(t);
    const wide = `reach: ${LONG}`;
    await host.send('Wait.', reply('The bell rings.', [`! beat Harbour Bell — it rang | ${wide} | due: dawn tomorrow`]));
    const [text] = logTexts(host);
    assert.equal(Array.from(text).length, 200);
    assert.ok(text.startsWith('! beat Harbour Bell — it rang | reach: the lamplighter'), text);
    assert.ok(text.endsWith('… | due: dawn tomorrow'), text);
    assert.equal(firedByLog([{ rev: 1, text }]), false, 'the re-dating label survives');
    const alone = await world(t);
    await alone.send('Wait.', reply('The bell rings.', [`! beat Harbour Bell — it rang | on: ${LONG}`]));
    const [whole] = logTexts(alone);
    assert.equal(Array.from(whole).length, 200);
    assert.ok(whole.startsWith('! beat Harbour Bell — it rang | on: the lamplighter') && whole.endsWith('…'), 'a date label longer than the room is cut as before');
});

test('an older reply without the mark refuses the long fired beat, live and on Re-read', async t => {
    const host = await world(t), setter = host.store.setRuleMarks;
    host.store.setRuleMarks = () => { throw new Error('old reply'); };
    await host.send('Wait.', reply('The bell rings.', [FIRED]));
    host.store.setRuleMarks = setter;
    const at = host.ctx.chat.length - 1;
    assert.deepEqual(refused(host), ['INVALID']);
    assert.deepEqual(logTexts(host), []);
    const live = JSON.stringify(host.head());
    assert.equal((await host.turn.reread(at)).ok, true);
    assert.equal(JSON.stringify(host.head()), live);
});
