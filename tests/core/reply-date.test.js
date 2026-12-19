// A reply's hidden comment carries its story date in the header (`date:June-3-1200`, capture-flow.js withCaps → markDate), so a tool
// that reads only the chat text (a memory book) knows the day of a reply whose lines only say a clock time. Written, never read back.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHost } from '../../testkit/index.js';
import { createModule } from '../../modules/director/module.js';
import { skip, wait } from '../modules/assist/safety-net.helpers.js';
import { markDate, markCaps, markOff, capsOf } from '../../core/capture.js';

const block = (story, list) => `${story}\n\n<Changes>\n${list.join('\n')}\n</Changes>`;
const head = mes => /<!--\s*STORY_SUITE_V2([^\n]*)/.exec(mes)?.[1].trim().split(/\s+/).filter(Boolean) ?? null;
// A host with the time part (the Story Director module), as tests/modules/assist/repair-time-cap.test.js builds it.
async function timeHost(chat = null, callModel = undefined) {
    let host = null;
    const module = createModule({ host: { settings: id => host?.sdk.settings(id) ?? null, substitute: text => host?.sdk.substitute(text) } });
    host = await createHost({ realDefaults: true, modules: [module], ...(chat ? { st: { chat } } : {}), ...(callModel ? { callModel } : {}) });
    return host;
}
const dateOf = mes => head(mes)?.find(word => word.startsWith('date:')) ?? null;

test('markDate: one header word, replaced not added; empty removes it; other words stay; no comment, no change', () => {
    const mes = 'Story.\n\n<!-- STORY_SUITE_V2 cap:chatter=5\n<Changes>\n~ time 4:50 pm\n</Changes>\n-->';
    const dated = markDate(mes, 'CY 600, December 4');
    assert.deepEqual(head(dated), ['cap:chatter=5', 'date:CY-600-December-4']);
    assert.deepEqual(head(markDate(dated, 'CY 600, December 5')), ['cap:chatter=5', 'date:CY-600-December-5']);
    assert.deepEqual(head(markDate(dated, '')), ['cap:chatter=5']);
    assert.deepEqual(capsOf(dated), { chatter: 5 });
    assert.equal(dateOf(markOff(markCaps(dated, { chatter: 7 }), ['choice'])), 'date:CY-600-December-4', 'the other marks keep it');
    assert.equal(markDate('No comment here.', 'June 3'), 'No comment here.');
    assert.equal(dateOf(markDate(mes, 'Year 3, Frost -- Moon <x> 2')), 'date:Year-3-Frost-Moon-x-2', 'never a `--` or `>` inside the comment');
    assert.equal(dated.slice(dated.indexOf('\n<Changes>')), mes.slice(mes.indexOf('\n<Changes>')), 'the body is untouched');
});

test('live: each reply carries the day it ends on; a skip moves it; swipe, Re-read and reload keep each reply\'s own', async t => {
    t.mock.method(console, 'warn', () => {});
    const host = await timeHost();
    t.after(() => host.close());
    await host.send('Hello.', block('Dawn.', ['~ time June 3, 1200, 07:00 am']));
    const first = host.ctx.chat.length - 1;
    assert.equal(dateOf(host.ctx.chat[first].mes), 'date:June-3-1200');
    await host.send('Walk.', block('Noon.', ['~ time 12:00 pm']));
    const noon = host.ctx.chat.length - 1;
    assert.equal(dateOf(host.ctx.chat[noon].mes), 'date:June-3-1200', 'a clock time alone: the same day');
    await host.send('Sleep.', block('Morning.', ['! time tomorrow 9:00 am']));
    const next = host.ctx.chat.length - 1;
    assert.equal(dateOf(host.ctx.chat[next].mes), 'date:June-4-1200', 'a skip: the next day');
    // The date never reaches the narrator.
    assert.ok(!JSON.stringify(host.st.requests.at(-1)?.chat ?? []).includes('date:June'), 'not in the prompt');
    // A swipe is read anew: its own day.
    await host.swipe(block('Two days on.', ['! time +2d 9:00 am']));
    assert.equal(dateOf(host.ctx.chat[next].mes), 'date:June-5-1200');
    await host.st.swipeTo(next, 0);
    assert.equal(dateOf(host.ctx.chat[next].mes), 'date:June-4-1200', 'the first swipe keeps its day');
    // A Re-read of a middle reply stamps that reply's day, not the chat's last.
    host.ctx.chat[noon].mes = host.ctx.chat[noon].mes.replace(/ date:\S+/, '');
    assert.equal((await host.turn.reread(noon)).ok, true);
    assert.equal(dateOf(host.ctx.chat[noon].mes), 'date:June-3-1200');
    // Reload: the state is the same with the dates in the text (never read back).
    const now = host.sdk.query('time.now')?.minutes;
    const other = await timeHost(host.ctx.chat);
    t.after(() => other.close());
    assert.equal(other.sdk.query('time.now')?.minutes, now);
});

test('live: lines the safety net adds after the reply (a skip it read) date the reply as a Re-read does', { skip }, async t => {
    t.mock.method(console, 'warn', () => {});
    const host = await timeHost(null, async () => '<Changes>\n! time tomorrow 9:00 am\n</Changes>');
    t.after(() => host.close());
    await host.send('Hello.', block('Dawn.', ['~ time June 3, 1200, 07:00 am']));
    const turn = await host.send('I sleep.', 'You sleep in the barn and wake to a grey morning the next day.');
    await wait(60);
    const at = turn.index;
    assert.equal(host.sdk.query('time.now')?.date, 'June 4, 1200', 'the safety net moved the clock');
    assert.equal(dateOf(host.ctx.chat[at].mes), 'date:June-4-1200');
    const live = host.ctx.chat[at].mes;
    assert.equal((await host.turn.reread(at)).ok, true);
    await wait(60);
    assert.equal(dateOf(host.ctx.chat[at].mes), dateOf(live), 'a Re-read writes the same date');
});
