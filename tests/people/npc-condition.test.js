// `~ npc Name | condition: <a few words>` under the static rule mark `npcCondition` (owner, 5 Dec): how a person is, kept on their record and shown
// as blue "other" condition tags after any wound or strain; "clear" removes it. A reply without the mark leaves the label unused. Replay equals live.
import test from 'node:test';
import assert from 'node:assert/strict';
import { suite, dossiers } from './helpers/pacing-suite.js';
import { unmarked } from '../modules/skills/skills-pass-helpers.js';
import { mergeScanResult, normalizeNpcRecord } from '../../modules/people/core/core.js';

const blank = () => ({ trust: 0, affection: 0, desire: 0, tension: 0 });
const ys = (extra = {}) => ({ id: 'npc_ys', name: 'Ys', aliases: [], present: true, memories: [], memoryStamps: {}, relationship: blank(), fieldChangeMessages: {}, ...extra });
const her = s => s.host.head().domains.people.npcs.npc_ys;
const condition = (s, other) => s.host.sdk.query('people.condition', { id: 'npc_ys', ...(other ? { other } : {}) });
const lastLine = s => s.host.store.receipts().map(item => item.receipt).filter(item => item.type === 'capture.npc').at(-1);
const told = s => lastLine(s)?.summary ?? '';
const same = s => { const live = JSON.stringify(s.host.head().domains.people); s.host.store.rebuild(); assert.equal(JSON.stringify(s.host.head().domains.people), live, 'replay equals live'); };
const begin = (extra = {}) => suite({ lines: true, records: { ...dossiers(), npc_ys: ys(extra) } });

test('the words are stored, stamped, told in the receipt and shown as blue tags; the caller\'s own states follow them', async () => {
    const s = await begin();
    await s.say(['~ npc Ys | goal: rest']);   // (a person's first line only says their meters started)
    const at = await s.say(['~ npc Ys | condition: nosebleed,  tired , ']);
    assert.equal(her(s).condition, 'nosebleed, tired ,');
    assert.equal(her(s).fieldChangeMessages.condition, at);
    assert.match(told(s), /condition/);
    assert.deepEqual(condition(s).tags, [{ kind: 'other', text: 'nosebleed' }, { kind: 'other', text: 'tired' }]);
    assert.deepEqual(condition(s, ['soaked']).tags.map(tag => tag.text), ['nosebleed', 'tired', 'soaked']);
    assert.equal(s.host.sdk.query('people.dossier', { id: 'npc_ys' }).condition, 'nosebleed, tired ,');
    assert.equal(s.host.sdk.query('people.list', {}).find(row => row.id === 'npc_ys').condition, 'nosebleed, tired ,');
    same(s);
});

test('condition tags come after a wound tag', async () => {
    const s = await begin();
    await s.say(['~ npc Ys | condition: tipsy']);
    await s.host.sdk.command('people.hit', { id: 'npc_ys', degree: 'light' });
    const kinds = condition(s).tags.map(tag => tag.kind);
    assert.deepEqual(kinds.at(-1), 'other');
});

test('"clear" removes it, and a rebuild equals live', async () => {
    const s = await begin();
    await s.say(['~ npc Ys | condition: soaked']);
    await s.say(['~ npc Ys | condition: clear']);
    assert.equal(her(s).condition, undefined);
    assert.deepEqual(condition(s).tags, []);
    same(s);
});

test('a reply without the mark leaves the label unused, live and on Re-read', async () => {
    const s = await begin({ condition: 'soaked' });
    await s.say(['~ npc Ys | goal: wait']);
    const restore = unmarked(s.host, 'npcCondition');
    const at = await s.say(['~ npc Ys | condition: nosebleed | goal: rest']);
    restore();
    assert.equal(her(s).condition, 'soaked');
    assert.equal(her(s).goal, 'rest', 'the rest of the line still applies');
    assert.match(JSON.stringify(lastLine(s)), /condition\\" is not a meter/);
    assert.equal((await s.host.sdk.reread(at)).ok, true);
    assert.equal(her(s).condition, 'soaked');
    same(s);
});

test('a record with no condition carries no key, and a scan keeps, replaces or clears one', () => {
    assert.equal('condition' in normalizeNpcRecord({ id: 'npc_a', name: 'Ada' }), false);
    const state = { npcs: [normalizeNpcRecord({ id: 'npc_a', name: 'Ada', condition: 'soaked', present: true })] };
    const merged = row => mergeScanResult(state, { npcs: [{ id: 'npc_a', name: 'Ada', present: true, ...row }] }, {}).state.npcs[0].condition;
    assert.equal(merged({}), 'soaked');
    assert.equal(merged({ condition: 'tipsy' }), 'tipsy');
    assert.equal(merged({ conditionState: 'clear' }), undefined);
});
