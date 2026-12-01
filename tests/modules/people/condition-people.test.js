// NPC State's wounds and strain commands on a fake context (no host): a companion is hit, strained, healed, rested and healed by time, each change
// written to the people draft. The handlers are the ones peopleCondition gives for the `people` domain.
import test from 'node:test';
import assert from 'node:assert/strict';
import { peopleCondition } from '../../../modules/people/condition-commands.js';
import { readPersonCondition } from '../../../modules/people/condition-people.js';

const DOMAIN = 'people';
const ID = 'npc_00000001';
const CHECK = 'ck_00000001';
const handlers = Object.fromEntries(Object.entries(peopleCondition(DOMAIN).commands).map(([name, spec]) => [name, spec.handler]));

/** A people state with Sai (a companion) who has Archery at a straining cost, and the given condition ({ wounds, strain, shield }). */
function state(condition = undefined, extra = {}) {
    const record = { name: 'Sai', abilities: [{ name: 'Archery', cost: 'straining' }], ...extra };
    const kept = { wounds: {}, strain: {}, shields: {} };
    if (condition) {
        kept.wounds[ID] = { wounds: condition.wounds };
        kept.strain[ID] = { strain: condition.strain };
        for (const fight of condition.shield) kept.shields[`${ID} ${fight}`] = true;
    }
    return { domains: { [DOMAIN]: { npcs: { [ID]: record }, condition: kept } } };
}

/** A fake ctx: the draft is a copy the handler may change; `marks` records ifThere and absolute. */
function ctxOf(current, { caller = 'skills', queries = {}, checks = {}, reply = null } = {}) {
    const drafts = {};
    const marks = [];
    const claims = new Set();
    const ctx = {
        caller,
        read: domain => structuredClone(drafts[domain] ?? current.domains[domain]),
        draft: domain => { drafts[domain] ??= structuredClone(current.domains[domain]); return drafts[domain]; },
        claim: key => { if (claims.has(key)) return false; claims.add(key); return true; },
        ifThere: (domain, path) => marks.push(`ifThere ${domain}${path}`),
        absolute: (domain, path) => marks.push(`absolute ${domain}${path}`),
        reply,
        settings: id => (id === 'checks' ? checks : {}),
        query: name => {
            if (!Object.hasOwn(queries, name)) throw new Error(`no ${name}`);
            return queries[name];
        },
        fail: (code, message) => { throw Object.assign(new Error(message), { code }); },
    };
    return { ctx, drafts, marks };
}

const conditionIn = drafts => readPersonCondition(drafts[DOMAIN], ID);

test('a blow lands on a companion, lightened by their armour (asked of Bag by the dossier id), and kept beside the record', () => {
    const { ctx, drafts } = ctxOf(state(), { queries: { 'inventory.armour': { armour: true, shield: false } } });
    const out = handlers['people.hit'](ctx, { id: ID, steps: 3, key: 'rp_1:0:hit:' });
    assert.deepEqual(conditionIn(drafts), { wounds: 2, strain: 0, shield: [] });
    assert.deepEqual(out.data.v2.result, { applied: 2, blocked: 1, wounds: 2 });
    assert.deepEqual(drafts[DOMAIN].condition.wounds[ID], { wounds: 2 });
    assert.equal(drafts[DOMAIN].npcs[ID].condition, undefined);
});

test('a blow is a line\'s: other callers are refused, an unknown person is NOT_FOUND', () => {
    const current = state();
    assert.throws(() => handlers['people.hit'](ctxOf(current, { caller: 'story' }).ctx, { id: ID, steps: 1, key: 'k' }), error => error.code === 'REFUSED');
    assert.throws(() => handlers['people.hit'](ctxOf(current).ctx, { id: 'npc_00000009', steps: 1, key: 'k' }), error => error.code === 'NOT_FOUND');
});

test('two hits on a companion in one reply with a shield held: the shield turns the first, the second lands', () => {
    const shielded = { 'inventory.armour': { armour: false, shield: true } };
    const first = ctxOf(state(), { queries: shielded, reply: { sid: 'rp_1' } });
    handlers['people.hit'](first.ctx, { id: ID, steps: 2, key: 'rp_1:0:hit:a' });
    assert.equal(conditionIn(first.drafts).wounds, 0);
    const second = ctxOf(state({ wounds: 0, strain: 0, shield: ['rp_1'] }), { queries: shielded, reply: { sid: 'rp_1' } });
    handlers['people.hit'](second.ctx, { id: ID, steps: 2, key: 'rp_1:1:hit:b' });
    assert.equal(conditionIn(second.drafts).wounds, 2);
});

test('a check\'s try by a companion costs their ability\'s strain; a free ability costs none', () => {
    const { ctx, drafts } = ctxOf(state(), { caller: 'checks' });
    handlers['people.strain'](ctx, { id: ID, skill: 'archery', check: CHECK, band: 'success' });
    assert.equal(conditionIn(drafts).strain, 1);
    const free = state(undefined, { abilities: [{ name: 'Archery', cost: 'free' }] });
    const none = ctxOf(free, { caller: 'checks' });
    handlers['people.strain'](none.ctx, { id: ID, skill: 'Archery', check: CHECK, band: 'failure' });
    assert.equal(none.drafts[DOMAIN], undefined);
});

test('at Spent a companion\'s straining try that fails costs a wound step', () => {
    const { ctx, drafts } = ctxOf(state({ wounds: 0, strain: 3, shield: [] }), { caller: 'checks' });
    handlers['people.strain'](ctx, { id: ID, skill: 'Archery', check: CHECK, band: 'failure' });
    assert.deepEqual(conditionIn(drafts), { wounds: 1, strain: 3, shield: [] });
});

test('a night\'s rest sets a companion\'s strain (absolute) and a short rest takes a step off', () => {
    const current = state({ wounds: 2, strain: 3, shield: [] });
    const short = ctxOf(current);
    handlers['people.rest'](short.ctx, { id: ID, kind: 'short', key: 'rp_1:0:rest:' });
    assert.deepEqual(conditionIn(short.drafts), { wounds: 2, strain: 2, shield: [] });
    const night = ctxOf(current);
    handlers['people.rest'](night.ctx, { id: ID, kind: 'night', key: 'rp_1:0:rest:' });
    assert.ok(night.marks.includes(`absolute ${DOMAIN}/condition/strain/${ID}/strain`));
    assert.equal(conditionIn(night.drafts).strain, 0);
});

test('a heal takes wound steps off a companion; healing by time is asked by the reader\'s clock and needs skills as caller', () => {
    const current = state({ wounds: 2, strain: 0, shield: [] });
    const healed = ctxOf(current);
    handlers['people.heal'](healed.ctx, { id: ID, steps: 1, key: 'rp_1:0:heal:' });
    assert.equal(conditionIn(healed.drafts).wounds, 1);
    const none = ctxOf(current);
    handlers['people.timeHeal'](none.ctx, { steps: 0 });
    assert.equal(none.drafts[DOMAIN], undefined);
    const timed = ctxOf(current);
    handlers['people.timeHeal'](timed.ctx, { steps: 1 });
    assert.equal(conditionIn(timed.drafts).wounds, 1);
    assert.throws(() => handlers['people.timeHeal'](ctxOf(current, { caller: 'story' }).ctx, { steps: 1 }), error => error.code === 'REFUSED');
});

test('the people condition query gives the reader\'s view of a companion, or null for nobody', () => {
    const query = peopleCondition(DOMAIN).queries['people.condition'];
    const view = query(state({ wounds: 4, strain: 1, shield: [] }), { id: ID });
    assert.deepEqual([view.wounds.word, view.strain.word, view.lead], ['Badly wounded', 'Tired', ['badly wounded', 'tired']]);
    assert.equal(query(state(), { id: 'npc_00000009' }), null);
});

test('a companion keeps the shield turns of their last ten fights only', () => {
    const current = state();
    let slice = current;
    for (let at = 0; at < 12; at += 1) {
        const { ctx, drafts } = ctxOf(slice, { queries: { 'inventory.armour': { armour: false, shield: true } } });
        handlers['people.hit'](ctx, { id: ID, steps: 1, key: `k${at}`, fight: `f${at}` });
        slice = { domains: { [DOMAIN]: drafts[DOMAIN] } };
    }
    const fights = readPersonCondition(slice.domains[DOMAIN], ID).shield;
    assert.deepEqual([fights.length, fights[0], fights.at(-1)], [10, 'f2', 'f11']);
});
