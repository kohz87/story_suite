// The notebook call as part of the Director module: the hook gets { settings, query, command, model } and reads `ready.on`; Model calls hide the made-up secrets; and with
// the switch off the module's prompts, settings, domains and commands are exactly what they were without the part.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createModule, PARTS } from '../../../modules/director/module.js';
import { part, notebookCallHook } from '../../../modules/director/notebook-call/index.js';

const GOOD = 'SECRET: Mara sold her late mother\'s ring to pay a debt and tells everyone it was stolen.\nCLUE: Mara keeps her left hand in her pocket whenever jewellery comes up.';
// (the parts without this one: PARTS carries it now)
const BARE = PARTS.filter(([id]) => id !== 'notebookCall');
const WITH = [...BARE, ['notebookCall', part]];
const reply = { index: 4, swipe: 0, sid: 'r4', type: 'normal', mes: 'Mara nods.', missing: false };

function host(on) {
    const seen = { queries: [], commands: [], calls: [] };
    return {
        seen,
        settings: () => ({ 'ready.on': on }),
        substitute: text => text,
        chat: () => [],
        query: (name, args) => { seen.queries.push(name); return name === 'director.notebook.due' ? [{ person: 'np_9', name: 'Mara' }] : null; },
        command: (type, payload, options) => { seen.commands.push([type, payload, options]); return { ok: true }; },
        callModel: async request => { seen.calls.push(request); return { ok: true, text: GOOD }; },
    };
}

test('with "Let people tell their secrets" on, the Director\'s afterReply asks, calls the model and stores one made-up secret', async () => {
    const h = host(true);
    const def = createModule({ parts: WITH, host: h });
    assert.equal(await def.hooks.afterReply(reply), null);
    await notebookCallHook.idle();
    assert.equal(h.seen.calls.length, 1);
    assert.deepEqual(h.seen.commands.map(([type, payload, options]) => [type, payload.sid, payload.person, options]), [['director.notebook.made', 'r4', 'np_9', { background: true }]]);
});

test('with it off the hook asks nothing: no query, no call, no command', async () => {
    const h = host(false);
    const def = createModule({ parts: WITH, host: h });
    h.seen.queries.length = 0;   // (the module's own set-up asks for the calendar)
    assert.equal(await def.hooks.afterReply({ ...reply, index: 9, sid: 'r9' }), null);
    await notebookCallHook.idle();
    assert.deepEqual([h.seen.queries, h.seen.calls, h.seen.commands], [[], [], []]);
});

test('Model calls: SECRET and CLUE lines and the made-up secrets not told yet are hidden, a told one is shown', () => {
    const def = createModule({ parts: WITH, host: host(true) });
    const state = { domains: { notebook: { made: { nb_a: { person: 'np_1', text: 'Mara sold her mother\'s ring to pay a debt', clues: ['Mara hides her left hand when rings come up'] }, nb_b: { person: 'np_2', text: 'Oren once burned the mill down by accident', clues: [] } }, marks: { nb_b: { s: 'told', by: 'reader', turn: 3 } }, edits: { sec_pack_1: 'Oren keeps the ledger in the vestry' } } } };
    const hide = text => def.hooks.redactCalls(text, 'prompt', state);
    assert.equal(hide(`Notes: Mara sold her mother's ring to pay a debt; Oren once burned the mill down by accident; ${'Mara hides her left hand when rings come up'}.`), 'Notes: (hidden); Oren once burned the mill down by accident; (hidden).');
    assert.equal(hide(GOOD), 'SECRET: (hidden)\nCLUE: (hidden)');
    assert.equal(hide('ARC: A\nSECRET: the reeve is bribed'), 'ARC: A\nSECRET: the reeve is bribed', 'the arc plan\'s lines are not the notebook\'s');
    assert.equal(hide('He says: Oren keeps the ledger in the vestry'), 'He says: (hidden)', 'an edited text');
    assert.equal(hide('plain', 'answer'), 'plain');
    assert.equal(def.hooks.redactCalls('plain', 'answer', null), 'plain', 'a state with no notebook yet');
});

test('off is byte-identical: the static text, the tail, the settings, the domains, the commands and the kinds are the module\'s without the part', () => {
    const [bare, added] = [BARE, WITH].map(parts => createModule({ parts, host: host(false) }));
    assert.equal(bare.context.static({}), added.context.static({}));
    const view = { state: { domains: {} }, chat: [], query: () => null, settings: () => ({}) };
    const tail = def => { try { return JSON.stringify(def.context.tail(view)); } catch (error) { return `threw: ${error.message}`; } };
    assert.equal(tail(bare), tail(added));
    assert.equal(bare.context.budget, added.context.budget);
    assert.deepEqual(added.settings.defaults, bare.settings.defaults);
    assert.deepEqual(Object.keys(added.settings.schema), Object.keys(bare.settings.schema));
    assert.deepEqual(Object.keys(added.domains), Object.keys(bare.domains));
    assert.deepEqual(Object.keys(added.commands), Object.keys(bare.commands));
    assert.deepEqual(Object.keys(added.capture.kinds), Object.keys(bare.capture.kinds));
    assert.deepEqual(Object.keys(added.queries).filter(name => !Object.hasOwn(bare.queries, name)), ['director.notebookCall.status']);
    assert.equal(bare.hooks.afterReply, undefined);
    assert.deepEqual(Object.keys(added.hooks).filter(name => !Object.hasOwn(bare.hooks, name)), ['afterReply', 'redactCalls']);
});

test('the status query is counts only, and null while the switch is off', () => {
    const state = { domains: { notebook: { made: { nb_a: {}, nb_b: {} }, marks: { nb_b: { s: 'told' } } } } };
    const ask = on => createModule({ parts: WITH, host: { ...host(on), settings: () => ({ 'ready.on': on }) } }).queries['director.notebookCall.status'](state, {}, { settings: () => ({ 'ready.on': on }), query: () => null });
    assert.equal(ask(false), null);
    const counts = ask(true);
    assert.deepEqual([counts.made, counts.told], [2, 1]);
    assert.deepEqual(Object.keys(counts).sort(), ['calls', 'failed', 'made', 'stored', 'told']);
});
