// The lore a pack secret opens (design n2112 §3): each of the shipped Arsveil pack's secrets that writes a fact, told by Mark revealed (npc.open, the
// reader's hand) or by the story's `~ reveal` line, puts `learned:<cast id>/<secret id>` and its `fact:` in the world's ledger, and the hidden lore that
// waits on that fact opens. Let people tell their secrets is on. A pack note is stored with no id (its id comes from its gate and text): the
// world read it by the stored id and never found one. Ids only in every assertion: no secret's text is printed.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ersveilLines } from './helpers/ersveil-lines.js';
import { normalizeSecrets } from '../../modules/people/meters/npc-meters.js';
import { ledgerOf } from '../../modules/world/chronicle/conditions/ledger.js';

const PACK = 'examples/packs/arsveil/pack.json';
const content = JSON.parse(readFileSync(new URL(`../../${PACK}`, import.meta.url), 'utf8')).content;
const SECRETS = content.cast.flatMap(person => (person.secrets ?? []).filter(secret => typeof secret.writes_fact === 'string')
    .map(secret => ({ cast: person.id, name: person.name, secret: secret.id, fact: secret.writes_fact })));
const NAMES = [...new Set(SECRETS.map(item => item.name))];
// The hidden lore entries that wait on one of these facts.
const LORE = content.lore.filter(entry => entry.hidden && SECRETS.some(item => String(entry.gate ?? '').includes(`fact:${item.fact}`))).map(entry => entry.id);

async function story(t) {
    t.mock.method(console, 'warn', () => {});
    const s = await ersveilLines({ packs: [PACK], game: false, features: { 'story-director.world-events': true }, director: { 'ready.on': true } });
    await s.say('The travellers gather.', NAMES.map(name => `+ present ${name}`));
    const ledger = () => Object.keys(ledgerOf(s.host.head().domains.chronicle?.ledger).anchors ?? {});
    const noteOf = item => normalizeSecrets(s.person(item.name)?.secrets).find(note => note.packId === item.secret)?.id;
    return { s, ledger, noteOf };
}

function written(ledger) {
    const anchors = ledger();
    for (const item of SECRETS) {
        assert.ok(anchors.includes(`learned:${item.cast}/${item.secret}`), `learned:${item.cast}/${item.secret}`);
        assert.ok(anchors.includes(`fact:${item.fact}`), `fact:${item.fact}`);
    }
    for (const id of LORE) assert.ok(anchors.includes(`opened:lore/${id}`), `the lore ${id} opens`);
}

test('the shipped pack has 14 secrets that write a fact (13 facts: two write the same), and two hidden lore entries wait on them', () => {
    assert.equal(SECRETS.length, 14);
    assert.equal(new Set(SECRETS.map(item => item.fact)).size, 13);
    assert.deepEqual(LORE.sort(), ['emperors-chamber', 'northern-tap']);
});

test('Mark revealed: each of the 14 opens its note, and the reply after it writes its learned anchor and fact; the lore that waits on them opens', async t => {
    const { s, ledger, noteOf } = await story(t);
    try {
        for (const item of SECRETS) {
            const id = noteOf(item);
            assert.ok(id, `${item.cast}/${item.secret} is in the dossier`);
            const done = await s.host.sdk.command('npc.open', { name: s.person(item.name).id, open: [id] });
            assert.equal(done.ok, true, `${item.cast}/${item.secret} opens`);
            await s.say(`${item.name} is quiet for a while.`, []);
            assert.ok(ledger().includes(`learned:${item.cast}/${item.secret}`), `${item.cast}/${item.secret} learned`);
        }
        await s.say('The road goes on.', []);
        written(ledger);
        const live = JSON.stringify(s.host.head().domains);
        s.host.store.rebuild();
        assert.ok(JSON.stringify(s.host.head().domains) === live, 'a rebuild gives the same state');
    } finally { s.close(); }
});

test('~ reveal: each of the 14 told in the story writes its learned anchor and fact with that reply; the lore opens', async t => {
    const { s, ledger, noteOf } = await story(t);
    try {
        for (const name of NAMES) await s.host.sdk.command('npc.set', { name: s.person(name).id, meters: { trust: 100, affection: 100 } });
        for (const item of SECRETS) {
            const id = noteOf(item);
            await s.say(`${item.name} looks up. "There is something you should know," they say.`, [`~ reveal ${item.name} | opened: ${id} | quote: "There is something you should know"`]);
            assert.ok(s.bonds()[s.person(item.name).id]?.unlocked?.includes(id), `${item.cast}/${item.secret} opened by the line`);
            assert.ok(ledger().includes(`fact:${item.fact}`), `fact:${item.fact} with the reply`);
        }
        await s.say('The road goes on.', []);
        written(ledger);
    } finally { s.close(); }
});

test('an older reply (no learnedIds mark) records on Re-read what it did before the fix; the next new reply records the told secret', async t => {
    const { s, ledger, noteOf } = await story(t);
    try {
        const item = SECRETS[0];
        assert.equal((await s.host.sdk.command('npc.open', { name: s.person(item.name).id, open: [noteOf(item)] })).ok, true);
        const index = await s.say(`${item.name} is quiet for a while.`, []);
        assert.ok(ledger().includes(`learned:${item.cast}/${item.secret}`), 'live, a new reply records it');
        const record = s.host.ctx.chat[index].extra.storySuite;
        record.rules = record.rules.filter(rule => rule !== 'learnedIds');
        assert.equal((await s.host.turn.reread(index)).ok, true);
        const old = JSON.stringify(s.host.head().domains);
        assert.deepEqual(ledger().filter(key => /^(learned|fact):/.test(key)), [], 'the older reply records no learned anchor and no fact, as before');
        assert.ok(!s.host.store.receipts().some(entry => entry.index === index && entry.receipt?.type === 'chronicle.world.learned'), 'and runs no learned step (the hook asks with the same flag)');
        assert.equal((await s.host.turn.reread(index)).ok, true);
        assert.ok(JSON.stringify(s.host.head().domains) === old, 'the same on every Re-read');
        await s.say('The road goes on.', []);
        assert.ok(ledger().includes(`learned:${item.cast}/${item.secret}`) && ledger().includes(`fact:${item.fact}`), 'the next new reply records it');
        const live = JSON.stringify(s.host.head().domains);
        s.host.store.rebuild();
        assert.ok(JSON.stringify(s.host.head().domains) === live, 'a rebuild gives the same state');
    } finally { s.close(); }
});
