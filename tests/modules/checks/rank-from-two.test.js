// The `rankFromTwo` rule mark (static, owner 4 Dec): a check's rank bonus defaults are Novice +2 … Legend +8. A reply with no mark reads the old
// defaults (Novice 0 … Legend 6) where the reader chose no value, so its Re-read rolls what it first rolled; a value the reader chose wins in both.
// The pre-roll carries the rule in its stored payload (it runs before the reply's lines mark the reply). Replay == live: a Re-read and a rebuild.
import test from 'node:test';
import assert from 'node:assert/strict';
import { applyCheck } from '../../../modules/checks/capture.js';
import { initialChecks } from '../../../modules/checks/state.js';
import { precheck } from '../../../modules/assist/classifier-parts/precheck.js';
import { resetCommand } from '../../../ui/port/resets.js';
import { begin, checks, added, reply } from '../skills/host-setup.js';
import { EVIDENCE } from './helpers.js';

const unmarked = host => {
    const { setRuleMarks } = host.store;
    // (in place: the capture keeps the list it handed over)
    host.store.setRuleMarks = (index, names) => { if (names.includes('rankFromTwo')) names.splice(names.indexOf('rankFromTwo'), 1); return setRuleMarks(index, names); };
    return () => { host.store.setRuleMarks = setRuleMarks; };
};
const stealth = host => host.sdk.command('skills.apply', { write: 'wr_create02', skills: [{ name: 'Archery', rank: 'Adept', cost: 'straining' }, { name: 'Stealth', rank: 'Novice' }] }, { cause: 'ui' });
const sneak = reply('You slip along the wall.', '? check Stealth — past the gate | dc: fair');
const novice = host => added(checks(host).at(-1)).filter(([reason]) => /^Stealth/.test(reason));

async function world(t) {
    const { host, live } = await begin(t);
    assert.equal((await stealth(host)).ok, true);
    const same = async label => {
        const at = host.ctx.chat.length - 1, before = JSON.stringify(host.head());
        assert.equal((await host.turn.reread(at)).ok, true);
        assert.equal(JSON.stringify(host.head()), before, `${label}: Re-read == live`);
        live(label);
    };
    return { host, same };
}

test('a new reply: a Novice skill adds +2, and its Re-read and rebuild roll the same', async t => {
    const { host, same } = await world(t);
    await host.send('I sneak.', sneak);
    assert.deepEqual(novice(host), [['Stealth (Novice)', 2]]);
    await same('marked');
});

test('an older reply without the mark Re-reads with the old Novice +0, live and after the default changed', async t => {
    const { host, same } = await world(t);
    const restore = unmarked(host);
    await host.send('I sneak.', sneak);
    restore();
    assert.deepEqual(novice(host), [], 'Novice 0 adds nothing');
    await same('unmarked');
    await host.send('Again.', sneak);
    assert.deepEqual(novice(host), [['Stealth (Novice)', 2]], 'the next reply is marked');
});

test('a value the reader chose wins with the mark and without it, even one equal to the new default', async t => {
    const { host } = await world(t);
    host.settings.set('checks', 'rankNovice', 2);
    const restore = unmarked(host);
    await host.send('I sneak.', sneak);
    restore();
    assert.deepEqual(novice(host), [['Stealth (Novice)', 2]], 'chosen 2 on an older reply');
    host.settings.set('checks', 'rankNovice', 5);
    assert.equal((await host.turn.reread(host.ctx.chat.length - 1)).ok, true);
    assert.deepEqual(novice(host), [['Stealth (Novice)', 5]], 'the reader\'s own number on Re-read');
    await host.send('Again.', sneak);
    assert.deepEqual(novice(host), [['Stealth (Novice)', 5]], 'and on a marked reply');
});

test('Reset Pulse and checks is no choice: an older reply without the mark still Re-reads with Novice +0, live and after a rebuild', async t => {
    const { host, same } = await world(t);
    const restore = unmarked(host);
    await host.send('I sneak.', sneak);
    restore();
    assert.deepEqual(novice(host), [], 'Novice 0 adds nothing');
    const reset = resetCommand('settings.action', { key: 'settings.reset', value: 'Reset Pulse and checks to defaults' }, { settings: host.settings, features: host.features }, () => []);
    assert.deepEqual(reset, { ok: true });
    assert.equal(Object.hasOwn(host.settings.stored('checks'), 'rankNovice'), false, 'the reset leaves no stored rank bonus');
    await same('reset');
    assert.deepEqual(novice(host), [], 'still Novice 0 after the Re-read');
});

const capturedFor = (line, rules) => {
    const calls = [];
    const ctx = {
        source: { evidence: EVIDENCE }, settings: () => ({}), read: () => initialChecks(), carrier: { rules },
        fail: (code, message) => { throw Object.assign(new Error(message), { code }); },
        call: (_name, payload) => { calls.push(payload); return { summary: 'ok', narrate: false }; },
        query: name => (name === 'skills.reader' ? { name: '' } : null),
    };
    applyCheck(ctx, line);
    return calls[0].rankFromTwo === true;
};

test('the capture hands the rule to checks.roll: from the reply\'s mark, or from a pre-roll\'s line', () => {
    assert.equal(capturedFor({ name: 'Stealth' }, ['rankFromTwo']), true);
    assert.equal(capturedFor({ name: 'Stealth' }, []), false);
    assert.equal(capturedFor({ name: 'Stealth', rankFromTwo: true }, []), true);
});

test('a pre-roll passes rankFromTwo on only when its stored payload has it (an older pre-roll keeps the old defaults)', () => {
    const sent = payload => {
        const calls = [];
        const ctx = { claim: () => true, fail: (code, message) => { throw Object.assign(new Error(message), { code }); }, call: (_name, line) => { calls.push(line); return {}; } };
        precheck(ctx, { key: '1-abc', line: { op: '?', kind: 'check', name: 'Stealth', text: '', labels: {} }, ...payload });
        return calls[0].rankFromTwo === true;
    };
    assert.equal(sent({ rankFromTwo: true }), true);
    assert.equal(sent({}), false);
    assert.throws(() => sent({ rankFromTwo: 'yes' }), error => error.code === 'INVALID');
});
