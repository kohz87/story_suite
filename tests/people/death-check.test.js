// The death check's parts (owner, 16 Dec: "both"): who a reply flags, the question and the reading of its answer, the People-page
// questions kept in the chat's metadata, and the after-reply hook with a scripted model (the suite run: tests/suite/integration/death-check.test.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { deathFlags, MAX_PEOPLE } from '../../modules/people/death-check/flags.js';
import { deathPrompt, readDeathAnswer } from '../../modules/people/death-check/ask.js';
import { ASKS_KEY, addDeathAsks, deathAsks, dropDeathAsk } from '../../modules/people/death-check/asks.js';
import { createDeathCheck, DEATH_TOKENS } from '../../modules/people/death-check/hook.js';

const PEOPLE = [
    { id: 'np_hessa', name: 'Hessa' }, { id: 'np_brelka', name: 'Old Brelka', aliases: ['Brelka'] }, { id: 'np_az', name: 'Az' },
    { id: 'np_velt', name: 'Sander Velt' }, { id: 'np_sander', name: 'Sander Bos' }, { id: 'np_vonder', name: 'Dirk Vonder', lifeState: 'deceased' },
];
const hidden = lines => `\n<!--\n<Changes>\n${lines.join('\n')}\n</Changes>\n-->`;
const names = flags => flags.map(flag => flag.name);

test('a living person named beside a death word is flagged; the dead, one the reply wrote a line for and a plain mention are not', () => {
    const mes = `Hessa was found hanging in the barn. Brelka lay dead by the hearth. Az walks on. Dirk Vonder's corpse is cold.${hidden(['~ npc Az | mood: grim'])}`;
    assert.deepEqual(names(deathFlags(mes, PEOPLE, ['~ npc Az | mood: grim'])), ['Hessa', 'Old Brelka']);
    assert.deepEqual(deathFlags('Az killed the wolf and grinned.', PEOPLE, ['~ npc Az | mood: grim']), [], 'a line for Az says Az is still about');
    assert.deepEqual(deathFlags('Hessa sang by the hearth.', PEOPLE, []), [], 'no death word');
    assert.deepEqual(deathFlags('Hessa was found dead.', PEOPLE, ['~ npc Hessa | died | how: hanged']), [], 'a died line already');
});

test('names match in any case; more phrasings; a pronoun sentence right after the name is read with it', () => {
    assert.deepEqual(names(deathFlags('HESSA was shot dead. the old brelka? brelka was beaten to death.', PEOPLE, [])), ['Hessa', 'Old Brelka']);
    const [flag] = deathFlags('Hessa fell from the wall. She was dead before she hit the stones.', PEOPLE, []);
    assert.deepEqual(flag.sentences, ['Hessa fell from the wall. She was dead before she hit the stones.']);
    assert.deepEqual(deathFlags('Hessa fell from the wall. The guard was dead.', PEOPLE, []), [], 'no pronoun: someone else');
});

test('a shared first name never matches alone; a unique surname does; story lines are read like the story', () => {
    assert.deepEqual(names(deathFlags('Sander was found dead.', PEOPLE, [])), [], 'two people are called Sander');
    assert.deepEqual(names(deathFlags('Velt burns to death in his smithy.', PEOPLE, [])), ['Sander Velt']);
    assert.deepEqual(names(deathFlags('Night fell.', PEOPLE, ['! event Plague — Hessa and Old Brelka were found dead at dawn'])), ['Hessa', 'Old Brelka']);
    assert.deepEqual(names(deathFlags('<think>Hessa died?</think>Night fell.', PEOPLE, [])), [], 'closed reasoning is not story');
});

test('the flags are capped: people, sentences per person, sentence length', () => {
    const many = Array.from({ length: 12 }, (_, at) => ({ id: `np_${at}`, name: `Person${at}` }));
    assert.equal(deathFlags(many.map(row => `${row.name} was slain.`).join(' '), many, []).length, MAX_PEOPLE);
    const [flag] = deathFlags(`Hessa died. Hessa died again. Hessa was slain. Hessa is dead. ${'Hessa was killed '.repeat(40)}.`, PEOPLE, []);
    assert.equal(flag.sentences.length, 3);
    assert.ok(flag.sentences.every(text => text.length <= 400));
});

test('the prompt lists the sentences once and each person; the answer reader takes dead, alive and unsure, and a person it has no clear line for is unsure', () => {
    const flags = [{ id: 'a', name: 'Hessa', sentences: ['Hessa was found hanging.'] }, { id: 'b', name: 'Old Brelka', sentences: ['Hessa was found hanging.'] }, { id: 'c', name: 'Az', sentences: ['x'] }, { id: 'd', name: 'Wat', sentences: ['x'] }];
    const prompt = deathPrompt(flags);
    assert.equal(prompt.split('Hessa was found hanging.').length, 2, 'a sentence is told once');
    assert.match(prompt, /People:\n- Hessa\n- Old Brelka\n- Az\n- Wat$/);
    const read = readDeathAnswer('<think>let me see</think>\n1. **Hessa**: dead | how: hanged in the barn | by the miller\nold brelka: Alive\nAz: dead\nAz: alive\nSomeone: dead', flags);
    assert.deepEqual(read.map(item => [item.name, item.verdict, item.how]), [['Hessa', 'dead', 'hanged in the barn, by the miller'], ['Old Brelka', 'alive', ''], ['Az', 'unsure', ''], ['Wat', 'unsure', '']]);
});

test('the questions are kept in the chat\'s metadata: one per person (the newest), capped, dropped by id; no chat keeps none', () => {
    let saves = 0;
    const ctx = { chatMetadata: {}, saveMetadataDebounced() { saves += 1; } };
    assert.equal(addDeathAsks(ctx, [{ id: 'a', name: 'Hessa', index: 3, sid: 'r1' }, { id: 'b', name: 'Brelka', index: 3 }]), true);
    addDeathAsks(() => ctx, [{ id: 'a', name: 'Hessa', index: 9, sid: 'r2' }, { id: 'bad', index: 1 }]);
    assert.deepEqual(deathAsks(ctx), [{ id: 'b', name: 'Brelka', index: 3, sid: null }, { id: 'a', name: 'Hessa', index: 9, sid: 'r2' }]);
    assert.equal(dropDeathAsk(ctx, 'b'), true);
    assert.equal(dropDeathAsk(ctx, 'b'), false);
    assert.deepEqual(ctx.chatMetadata[ASKS_KEY].map(item => item.id), ['a']);
    assert.equal(saves, 3);
    addDeathAsks(ctx, Array.from({ length: 30 }, (_, at) => ({ id: `p${at}`, name: 'P', index: at })));
    assert.equal(deathAsks(ctx).length, 20);
    assert.equal(addDeathAsks(null, [{ id: 'a', name: 'Hessa', index: 1 }]), false);
    assert.deepEqual(deathAsks(() => { throw new Error('no chat'); }), []);
});

test('the hook: dead → a died line through the safety-net capture; unsure → a question; once per reply; no flag, a Continue and a reply with no block make no call', async () => {
    const calls = [];
    const captured = [];
    const ctx = { chatMetadata: {} };
    const rows = PEOPLE.map(row => ({ ...row }));   // (the store: the capture records the death)
    const check = createDeathCheck({ ask: async request => { calls.push(request); return { ok: true, text: 'Hessa: dead | how: hanged in the barn\nOld Brelka: unsure' }; }, people: () => rows, chat: () => ctx, wait: async () => {} });
    const reply = { index: 7, swipe: 0, sid: 'r7', type: 'normal', mes: 'Hessa was found hanging. Brelka lay dead.', lines: ['~ weather rain'], capture: async (text, at, opts) => { captured.push([text, at, opts]); rows[0].lifeState = 'deceased'; return { receipts: [{}] }; } };
    await check.afterReply(reply);
    assert.equal(calls.length, 1);
    assert.deepEqual([calls[0].role, calls[0].maxTokens, calls[0].yields], ['quick', DEATH_TOKENS, true]);
    assert.deepEqual(captured, [['~ npc Hessa | died | how: hanged in the barn | read: check', { index: 7, swipe: 0 }, { assist: true }]]);
    assert.deepEqual(deathAsks(ctx), [{ id: 'np_brelka', name: 'Old Brelka', index: 7, sid: 'r7' }]);
    await check.afterReply(reply);
    await check.afterReply({ ...reply, type: 'continue', sid: 'r8' });
    await check.afterReply({ ...reply, missing: true, sid: 'r9' });
    await check.afterReply({ ...reply, mes: 'Brelka sang.', sid: 'r10' });
    assert.equal(calls.length, 1);
});

test('the hook waits out NPC State\'s own call in flight; a failed call, a refusal or a throw asks about everyone flagged; a death not recorded is asked about', async () => {
    const ctx = { chatMetadata: {} };
    const answers = [{ ok: false, error: 'BUSY' }, { ok: false, error: 'BUSY' }, { ok: true, text: 'Hessa: dead' }];
    const waits = [];
    const busy = createDeathCheck({ ask: async () => answers.shift(), people: () => PEOPLE, chat: () => ctx, wait: async ms => { waits.push(ms); } });
    const lines = [];
    await busy.afterReply({ index: 2, sid: 's2', mes: 'Hessa died.', capture: async text => { lines.push(text); return {}; } });
    assert.deepEqual([waits.length, lines], [2, ['~ npc Hessa | died | how: Died in the story. | read: check']]);
    assert.deepEqual(deathAsks(ctx).map(item => item.name), ['Hessa'], 'the scripted store never records her: asked about');
    for (const ask of [async () => ({ ok: false, error: 'FEATURE_OFF' }), async () => { throw new Error('down'); }, () => null]) {
        const fresh = { chatMetadata: {} };
        await createDeathCheck({ ask, people: () => PEOPLE, chat: () => fresh, wait: async () => {} }).afterReply({ index: 4, sid: 's4', mes: 'Hessa and Brelka were slain.', capture: async () => ({}) });
        assert.deepEqual(deathAsks(fresh).map(item => item.name), ['Hessa', 'Old Brelka']);
    }
    // (the next reply came first, the line was refused, or the capture threw: the store still has Hessa alive, so she is asked about)
    for (const capture of [async () => ({ dropped: true }), async () => ({ receipts: [], problems: ['refused'] }), async () => { throw new Error('gone'); }]) {
        const kept = { chatMetadata: {} };
        await createDeathCheck({ ask: async () => ({ ok: true, text: 'Hessa: dead\nOld Brelka: unsure' }), people: () => PEOPLE, chat: () => kept, wait: async () => {} })
            .afterReply({ index: 5, sid: 's5', mes: 'Hessa and Brelka were slain.', capture });
        assert.deepEqual(deathAsks(kept).map(item => item.name), ['Hessa', 'Old Brelka']);
    }
    // A death the store now holds is not asked about.
    const rows = PEOPLE.map(row => ({ ...row }));
    const done = { chatMetadata: {} };
    await createDeathCheck({ ask: async () => ({ ok: true, text: 'Hessa: dead\nOld Brelka: unsure' }), people: () => rows, chat: () => done, wait: async () => {} })
        .afterReply({ index: 6, sid: 's6', mes: 'Hessa and Brelka were slain.', capture: async () => { rows[0].lifeState = 'deceased'; return { receipts: [{}] }; } });
    assert.deepEqual(deathAsks(done).map(item => item.name), ['Old Brelka']);
});
