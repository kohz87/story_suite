// The `checkYou` rule mark (static, owner 4 Dec): a `? check … | who:` names the reader by NPC State's player-name rule (people/you-name-rule.js):
// the name Edit stored, else the one pinned on the reply, never the live persona name; the whole or the first name, unless a person holds its words.
// A reply with no mark reads `who:` as before (the stored or the live persona name, whole). Replay == live: a rename, a Re-read, a rebuild.
import test from 'node:test';
import assert from 'node:assert/strict';
import { applyCheck } from '../../../modules/checks/capture.js';
import { initialChecks } from '../../../modules/checks/state.js';
import { checksModule } from '../../../modules/checks/module.js';
import { createHost } from '../../../testkit/index.js';
import { EVIDENCE } from './helpers.js';

const ctxOf = ({ rules = ['youName', 'checkYou'], you = 'Corvan Ashe', npcs = {}, queries = {} } = {}) => {
    const calls = [];
    const answers = { 'skills.reader': { name: '' }, 'persona.name': 'Ilse Marr', 'npc.identity': null, ...queries };
    const ctx = {
        source: { evidence: EVIDENCE }, settings: () => ({}), read: domain => (domain === 'people' ? { npcs } : initialChecks()),
        carrier: { rules, ...(you ? { you } : {}) },
        fail: (code, message) => { throw Object.assign(new Error(message), { code }); },
        call: (name, payload) => { calls.push(payload); return { summary: 'ok', narrate: false }; },
        query: name => { if (!Object.hasOwn(answers, name)) throw new Error('none'); return answers[name]; },
    };
    return { ctx, calls };
};
const who = (options, name) => { const { ctx, calls } = ctxOf(options); applyCheck(ctx, { name: 'Archery', labels: { who: name } }); return calls[0].who ?? 'reader'; };

test('marked: the pinned name, whole or first, is the reader; the live persona name is never read', () => {
    assert.equal(who({}, 'Corvan'), 'reader');
    assert.equal(who({}, 'Corvan Ashe'), 'reader');
    assert.equal(who({}, 'you'), 'reader');
    assert.throws(() => who({}, 'Ilse Marr'), error => error.code === 'NOT_FOUND', 'the live persona');
    assert.throws(() => who({ you: '' }, 'Corvan'), error => error.code === 'NOT_FOUND', 'nothing pinned');
    assert.equal(who({ queries: { 'skills.reader': { name: 'Sefa Lune' } } }, 'Sefa'), 'reader', 'the stored name first');
});

test('marked: a person who holds the name\'s words wins', () => {
    const tull = { npcs: { npc_corvan_tull: { name: 'Corvan Tull' } }, queries: { 'npc.identity': { id: 'np_corvant1', name: 'Corvan Tull' } } };
    assert.equal(who(tull, 'Corvan'), 'np_corvant1');
    assert.equal(who({ ...tull, queries: {} }, 'Corvan Ashe'), 'reader', 'the whole name no one else holds');
});

test('unmarked: the stored or live persona name, whole, as before', () => {
    const old = { rules: [] };
    assert.equal(who(old, 'Ilse Marr'), 'reader');
    assert.throws(() => who(old, 'Ilse'), error => error.code === 'NOT_FOUND');
    assert.throws(() => who(old, 'Corvan'), error => error.code === 'NOT_FOUND', 'the pin is not read');
});

const reply = (text, ...lines) => `${text}\n\n<Changes>\n${lines.join('\n')}\n</Changes>`;
const rows = host => host.sdk.query('checks.recent', {}).map(row => [row.skill, row.who]);
async function world(t) {
    t.mock.method(console, 'warn', () => {});
    const host = await createHost({ modules: [checksModule] });
    t.after(() => host.close());
    host.st.ctx.name1 = 'Corvan Ashe';
    await host.send('Begin.', 'Opening.');
    return host;
}

test('a marked reply reads the first name as the reader; after a rename a Re-read and a rebuild give the same state', async t => {
    const host = await world(t);
    await host.send('Shoot.', reply('You draw.', '? check Archery — a long shot | who: Corvan'));
    const at = host.store.headIndex();
    assert.deepEqual(rows(host), [['Archery', 'You']]);
    const live = JSON.stringify(host.head());
    host.st.ctx.name1 = 'Ilse Marr';
    assert.equal((await host.turn.reread(at)).ok, true);
    assert.equal(JSON.stringify(host.head()), live, 'the Re-read after the rename');
    host.store.rebuild();
    assert.equal(JSON.stringify(host.head()), live, 'rebuild');
});

test('an older reply without the mark reads who: as before, live and on Re-read', async t => {
    const host = await world(t), { setRuleMarks } = host.store;
    // (in place: the capture keeps the list it handed over)
    host.store.setRuleMarks = (index, names) => { if (names.includes('checkYou')) names.splice(names.indexOf('checkYou'), 1); return setRuleMarks(index, names); };
    await host.send('Shoot.', reply('You draw.', '? check Archery — a long shot | who: Corvan', '? check Stealth — slip by | who: Corvan Ashe'));
    host.store.setRuleMarks = setRuleMarks;
    const at = host.store.headIndex();
    assert.deepEqual(rows(host), [['Stealth', 'You']]);
    assert.ok(host.turn.problems().some(problem => problem.code === 'NOT_FOUND' && /who: Corvan$/.test(problem.line ?? '')));
    const live = JSON.stringify(host.head());
    assert.equal((await host.turn.reread(at)).ok, true);
    assert.equal(JSON.stringify(host.head()), live);
});
