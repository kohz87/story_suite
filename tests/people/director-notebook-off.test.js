import test from 'node:test';
import assert from 'node:assert/strict';
import { notebookSuite, withBram } from './helpers/notebook-suite.js';
import { RITE, VEIL } from './helpers/ready-suite.js';
import { steady } from './helpers/steady-random.js';

// The notebook switched off is the Director without it, byte for byte; and a chat written before it re-reads the same with it, switch on.
const TRUST = '~ npc Oren | trust: +1';
const reveal = (name, id, quote = 'The story goes on') => `~ reveal ${name} | opened: ${id} | quote: "${quote}"`;
const STRAY = '~ told nb_0a1b2c3d | quote: "The story goes on"';
const domains = s => JSON.stringify(s.host.head().domains);
// (record and reply ids come from the clock as well: two hosts are compared with each id numbered by where it first stands)
const plain = text => { const seen = new Map(); return text.replace(/\b(rc|sw|rd)_[0-9a-z]+/g, (id, kind) => { if (!seen.has(id)) seen.set(id, `${kind}#${seen.size}`); return seen.get(id); }); };
const newest = s => s.host.ctx.chat.length - 1;

// Thirty replies with swipes, a Continue, a middle delete, an edit and lines of every kind the secrets have, a stray `~ told` among them.
// (each run counts its random source from the same start, so two hosts give the same ids)
const told = options => steady(async () => story(await notebookSuite(options)));
async function story(s) {
    for (let i = 0; i < 30; i += 1) {
        await s.say(i % 7 === 3 ? [reveal('Oren', RITE)] : i % 5 === 1 ? [STRAY, TRUST] : i % 4 === 2 ? ['~ held Oren | why: danger'] : [TRUST]);
        if (i % 9 === 4) await s.swipe([reveal('Sister Temiwa', VEIL, 'Another way')]);
        if (i === 12) await s.cont(' A door bangs.');
        if (i === 20) await s.host.st.deleteMessage(newest(s) - 6);
    }
    await s.host.st.editMessage(newest(s), `The story goes on.\n\n<Changes>\n${TRUST}\n</Changes>`);
    return { prompts: s.host.st.promptLog.map(entry => [entry.key, entry.value]), state: plain(domains(s)), problems: s.problems() };
}

test('off: thirty replies with swipes, a Continue, a middle delete and an edit send and store exactly what the Director without the notebook did', async () => {
    const [was, now] = [await told({ on: false, notebook: false }), await told({ on: false })];
    assert.ok(was.prompts.length > 60);
    assert.deepEqual(now.prompts, was.prompts);
    assert.equal(now.state, was.state);
    assert.deepEqual(now.problems, was.problems);
    assert.doesNotMatch(now.state, /"notebook"/);
    const s = await notebookSuite({ on: false });
    await s.say([]);
    for (const name of ['lines', 'rows', 'told', 'due']) assert.equal(s.q(`director.notebook.${name}`), null, `${name} while off`);
    assert.equal((await s.make()).ok, false, 'nothing is made while off');
    assert.equal(s.book(), undefined);
});

test('on, with nobody to make a secret up for: the same story asks, tells and stores what it did without the notebook', async () => {
    const records = withBram();
    delete records.npc_bram;
    const [was, now] = [await told({ notebook: false, records: structuredClone(records) }), await told({ records })];
    assert.deepEqual(now.prompts, was.prompts);
    assert.equal(now.state, was.state);
});

test('a chat written before the notebook opens, re-reads and rebuilds the same with it and the switch on; a stray ~ told changes nothing', async () => {
    const old = await notebookSuite({ notebook: false });
    await story(old);
    const chat = structuredClone(old.host.ctx.chat);
    const was = domains(old);
    const s = await notebookSuite();
    await s.host.st.loadChat(structuredClone(chat), old.host.ctx.chatId);
    assert.equal(domains(s), was, 'opened');
    for (const at of [newest(s), newest(s) - 2, newest(s) - 10]) assert.equal((await s.host.turn.reread(at)).ok, true);
    assert.equal(domains(s), was, 'Re-read');
    s.rebuilt('rebuild');
    assert.equal(s.book(), undefined, 'nothing migrates');
});

test('off, the Director\'s afterReply is not wanted: the host passes it over, with no head drawn again after a reply; on, it is run', async () => {
    const s = await notebookSuite({ on: false });
    const director = () => s.host.registry.hookEntries('afterReply').find(entry => entry.moduleId === 'story-director').fn;
    let heads = 0;
    s.host.sdk.on('head', () => { heads += 1; });
    const count = async () => { heads = 0; await s.say([]); await new Promise(resolve => setTimeout(resolve, 20)); return heads; };
    assert.equal(director().wanted(), false);
    const off = await count();
    s.set('ready.on', true);
    assert.equal(director().wanted(), true);
    assert.equal(await count(), off + 1, 'on: its run draws the head once more');
});
