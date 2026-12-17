// `~ npc Name | role: …` under the static rule mark `npcRole` (owner, 17 Dec: Az and Ys were still "azure-haired newborn" and "white-haired newborn"
// at thirteen; nothing in the story could change a role): the line gives a listed person a new role, told on the receipt; a role the reader locked in
// Edit is kept; "clear" is refused; the same role is no change. A reply without the mark reads the label as before ("is not a meter"). Swipe, Re-read,
// rebuild and a fresh load equal live. A form and its way back in one reply store the form (the 17 Dec wording asks for both lines).
import test from 'node:test';
import assert from 'node:assert/strict';
import { suite, dossiers } from './helpers/pacing-suite.js';
import { createStore } from '../../core/store.js';
import { createCommandBus } from '../../core/commands.js';
import { resolveNpcAppearance } from '../../modules/people/core/core.js';
import { formBodyOf } from '../../modules/people/domain/form-write.js';

const blank = () => ({ trust: 0, affection: 0, desire: 0, tension: 0 });
const OWN_LOOK = 'Small girl of about twelve with copper hair';
const NEWBORN = 'copper-haired newborn';
const WEARS = 'a grey wool smock';
const mira = extra => ({ id: 'npc_mira', name: 'Mira', aliases: ['Little Ember'], present: true, gender: 'female', overallAppearance: OWN_LOOK, appearance: WEARS, appearanceModelVersion: 2,
    memories: [], memoryStamps: {}, relationship: blank(), fieldChangeMessages: {}, role: NEWBORN, ...extra });
const her = s => s.host.head().domains.people.npcs.npc_mira;
const snap = s => JSON.stringify(s.host.head().domains);
const lastLine = s => s.host.store.receipts().map(item => item.receipt).filter(item => item.type === 'capture.npc').at(-1);
const told = s => lastLine(s)?.summary ?? '';
const quiet = async run => { const original = console.warn; console.warn = () => {}; try { return await run(); } finally { console.warn = original; } };
const same = (s, why) => { const live = snap(s); s.host.store.rebuild(); assert.equal(snap(s), live, why); };
// A second store over a copy of the chat, as a reload makes it.
const reloaded = s => {
    const r = s.host.registry;
    const validate = (state, names) => names.flatMap(name => { const fn = r.validator(name); const out = typeof fn === 'function' ? fn(state?.domains?.[name], state) : []; return Array.isArray(out) ? out.map(String) : []; });
    const store = createStore({ chat: () => structuredClone(s.host.ctx.chat), metadata: () => structuredClone(s.host.ctx.chatMetadata ?? {}), save: () => {}, validate, scratch: n => r.scratch(n), seed: n => r.deferredInitial(n), holders: n => r.holders(n) });
    createCommandBus({ store, registry: r, settings: id => s.host.sdk.settings(id) });
    store.ensureInitial(r.initialState());
    return store;
};
const sameReload = (s, why) => assert.equal(JSON.stringify(reloaded(s).head().domains), snap(s), why);
const begin = async (extra = {}) => suite({ lines: true, records: { ...dossiers(), npc_mira: mira(extra) } });


test('a role line gives her a new role, told on the receipt and stamped; rebuild and a fresh load equal live', async () => {
    const s = await begin();
    const at = await s.say(['~ npc Mira | role: guild apprentice']);
    assert.equal(her(s).role, 'guild apprentice');
    assert.match(told(s), /Mira: role now guild apprentice\./);
    assert.equal(her(s).fieldChangeMessages.role, at, 'the role changed on this reply');
    same(s, 'rebuild == live');
    sameReload(s, 'a fresh load == live');
});

test('the role she has already is not told as new; "clear" is refused; a role the reader locked is kept', async () => {
    const s = await begin();
    const before = JSON.stringify(her(s));
    await s.say(['~ npc Mira | role: The copper-haired newborn.']);
    assert.doesNotMatch(told(s), /role now/, 'the same role is not told as new');
    await s.say(['~ npc Mira | role: ' + NEWBORN]);
    assert.equal(JSON.stringify(her(s).role), JSON.stringify(JSON.parse(before).role), 'restated as it is: the same role');
    await s.say(['~ npc Mira | role: clear']);
    assert.ok(lastLine(s).data.problems.includes('role: a role is never cleared; write their new role.'));
    assert.equal(her(s).role, NEWBORN);
    const locked = await begin({ manualProfileFields: ['role'], role: 'my ward' });
    await locked.say(['~ npc Mira | role: guild apprentice']);
    assert.match(told(locked), /role is locked by you; not changed\./);
    assert.equal(her(locked).role, 'my ward');
});

test('a role line with other labels: each applies; the role is cut to 60 characters', async () => {
    const s = await begin();
    await s.say([`~ npc Mira | role: ${'apprentice '.repeat(10)} | goal: pass the guild test`]);
    assert.ok(her(s).role.length <= 60);
    assert.ok(her(s).role.startsWith('apprentice apprentice'));
    assert.equal(her(s).goal, 'pass the guild test');
});

test('a reply without the mark reads role: as before ("is not a meter"), live and on Re-read; rebuild equals live', async () => {
    const s = await begin();
    const { setRuleMarks } = s.host.store;
    s.host.store.setRuleMarks = (index, names) => { if (names.includes('npcRole')) names.splice(names.indexOf('npcRole'), 1); return setRuleMarks(index, names); };
    const at = await s.say(['~ npc Mira | role: guild apprentice | goal: pass the guild test']);
    s.host.store.setRuleMarks = setRuleMarks;
    const unused = '"role" is not a meter (meters: trust, affection, desire, tension).';
    assert.ok(lastLine(s).data.problems.includes(unused));
    assert.equal(her(s).role, NEWBORN);
    assert.equal(her(s).goal, 'pass the guild test', 'the rest of the line applies');
    await s.say([]);
    assert.equal((await s.host.sdk.reread(at)).ok, true);
    assert.equal(her(s).role, NEWBORN, 'Re-read keeps it unused');
    assert.ok(lastLine(s).data.problems.includes(unused));
    same(s, 'rebuild == live');
});

test('swipe and Re-read store what a live reply stores', async () => {
    const s = await begin();
    await s.say(['~ npc Mira | role: guild apprentice']);
    await s.swipe(['~ npc Mira | mood: calm']);
    assert.equal(her(s).role, NEWBORN, 'the swiped-away role is gone');
    const at = await s.say(['~ npc Mira | role: harbour runner']);
    assert.equal((await s.host.sdk.reread(at)).ok, true);
    assert.equal(her(s).role, 'harbour runner', 'Re-read');
    same(s, 'rebuild == live');
    sameReload(s, 'a fresh load == live');
});

test('a form and the way back in one reply: the form is stored and she ends in her own body', async () => {
    const s = await begin();
    await s.say(['~ npc Mira | form: Half-dragon | look: copper horns and a long scaled tail out', '~ npc Mira | form: own']);
    assert.deepEqual(her(s).appearanceForms.map(form => form.name), ['Half-dragon']);
    assert.ok(!her(s).currentForm, 'back in her own body');
    same(s, 'rebuild == live');
});

test('a restated role outlasts a middle delete of the reply that first gave it; rebuild and a fresh load equal live', async () => {
    const s = await begin();
    const first = await s.say(['~ npc Mira | role: guild apprentice']);
    await s.say(['~ npc Mira | role: Guild apprentice']);
    await quiet(async () => { await s.host.st.deleteMessage(first); await s.host.st.deleteMessage(first - 1); });
    assert.equal(her(s).role.toLowerCase(), 'guild apprentice', 'the later reply still says it');
    same(s, 'rebuild after a middle delete == live');
    sameReload(s, 'a fresh load after a middle delete == live');
});
