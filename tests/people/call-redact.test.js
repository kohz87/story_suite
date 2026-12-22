// NPC State's `hooks.redactCalls`: Diagnostics › Model calls never shows the text of a hidden note that is not told yet.
import test from 'node:test';
import assert from 'node:assert/strict';
import { hideNotes, hideSecretsFields } from '../../modules/people/adapter/call-redact-text.js';
import { createCallRedactor } from '../../modules/people/adapter/call-redact.js';

const NOTE = 'She is the duke\'s lost daughter and fears the harbour bells';
const PACK = 'Odile poisoned the old magistrate to take the seal';
const OTHER = 'Kel once sold the garrison\'s map to the river clans';

test('a whole note, a cut note, a joined note and a note in a quoted JSON string are all hidden', () => {
    assert.equal(hideNotes(`Mira (hidden): ${NOTE}\nKel stands by.`, [NOTE]), 'Mira (hidden): (hidden note)\nKel stands by.');
    assert.equal(hideNotes('Mira: She is the duke\'s lost daughter and fe\nNext line', [NOTE]), 'Mira: (hidden note)\nNext line');
    assert.equal(hideNotes(`Mira:${NOTE.replace(/ /g, '')} then more.`, [NOTE]), 'Mira:(hidden note) then more.');
    assert.equal(hideNotes(`{"text":"${NOTE}","at":5}`, [NOTE]), '{"text":"(hidden note)","at":5}');
});

test('a hidden stretch ends with its line or its note, and two overlapping notes make one', () => {
    assert.equal(hideNotes(`${NOTE} but she smiles.`, [NOTE]), '(hidden note) but she smiles.');
    assert.equal(hideNotes(`${NOTE} ${OTHER}`, [NOTE, OTHER]), '(hidden note) (hidden note)');
    assert.equal(hideNotes(`${NOTE}\n${OTHER}`, [NOTE, OTHER]), '(hidden note)\n(hidden note)');
    assert.equal(hideNotes(`Plain text with no note. ${NOTE}`, [NOTE, 'short']), 'Plain text with no note. (hidden note)');
});

test('a note written with JSON escapes, with curly quotes or other capitals is hidden', () => {
    const quoted = 'He said "never tell the duke" and she\'s sworn to it';
    assert.equal(hideNotes(`x ${JSON.stringify(quoted)} y`, [quoted]), 'x "(hidden note)" y');
    assert.equal(hideNotes(`Mira: ${quoted.replace(/'/g, '\u2019').replace(/"/g, '\u201c')}`, [quoted]), 'Mira: (hidden note)');
    assert.equal(hideNotes(`MIRA: ${NOTE.toUpperCase()}`, [NOTE]), 'MIRA: (hidden note)');
    assert.equal(hideNotes(JSON.stringify({ note: NOTE.replace('duke\'s', 'duke\u2019s') }), [NOTE]), '{"note":"(hidden note)"}');
});

test('each line of a note of several lines is hidden (a line of under 8 letters is left), and the escaped note too', () => {
    const note = `First the harbour bells ring\nok\nThen the old magistrate falls silent`;
    assert.equal(hideNotes(`A: ${note}\nB.`, [note]), 'A: (hidden note)\nok\n(hidden note)\nB.');
    assert.equal(hideNotes(JSON.stringify({ note }), [note]), '{"note":"(hidden note)"}');
});

test('no notes, or a text with none of them, comes back as it was', () => {
    assert.equal(hideNotes('nothing here', []), 'nothing here');
    assert.equal(hideNotes('nothing here', [NOTE]), 'nothing here');
});

test('the value of every "secrets" field is blanked, cut-off JSON too', () => {
    assert.equal(hideSecretsFields('{"a":1,"secrets":[{"text":"x \\" ]"}],"b":2}'), '{"a":1,"secrets":"(hidden note)","b":2}');
    assert.equal(hideSecretsFields('{"npc":{"secrets": [{"title":"A","text":"She is'), '{"npc":{"secrets": "(hidden note)"');
    assert.equal(hideSecretsFields('{"secrets":null,"x":1}'), '{"secrets":null,"x":1}');
});

// A head state with one stored dossier (Mira) holding `secrets`, `opened` of them in her meters entry; the redactor reads it as the world brief does.
const stateOf = ({ opened = [], secrets = [{ id: 'sec_1', text: NOTE }, { id: 'sec_2', text: OTHER }] } = {}) => ({
    domains: { people: { npcs: { npc_a: { id: 'npc_a', name: 'Mira', secrets } }, bonds: { npcs: { mira: { name: 'Mira', unlocked: opened } } } } },
});
function redactor({ opened = [], cast = [], secrets } = {}) {
    const state = stateOf({ opened, ...(secrets ? { secrets } : {}) });
    const real = createCallRedactor({ cast: () => cast });
    return { redact: (text, field) => real.redact(text, field, state), notTold: () => real.notTold(state) };
}

test('a dossier\'s note not opened is hidden, an opened one is shown', () => {
    const text = `${NOTE}\n${OTHER}`;
    assert.equal(redactor({ opened: ['sec_2'] }).redact(text, 'prompt'), `(hidden note)\n${OTHER}`);
});

test('a pack cast secret of someone not met is hidden; one a dossier has opened is not', () => {
    const cast = [{ id: 'arn', secrets: [{ text: 'Arn forged the ledger that ruined the guild' }, { text: OTHER }] }];
    const text = 'Arn forged the ledger that ruined the guild.\nKel once sold the garrison\'s map to the river clans.';
    assert.equal(redactor({ cast, opened: ['sec_2'], secrets: [{ id: 'sec_2', text: OTHER }] }).redact(text, 'system'), '(hidden note).\nKel once sold the garrison\'s map to the river clans.');
});

test('in an answer, "secrets" values go too; elsewhere they are left', () => {
    const answer = '{"secrets":[{"text":"anything at all"}]}';
    assert.equal(redactor().redact(answer, 'answer'), '{"secrets":"(hidden note)"}');
    assert.equal(redactor().redact(answer, 'prompt'), answer);
});

test('cost: a 63 KB prompt with 150 notes is hidden in under 8 milliseconds', () => {
    const notes = Array.from({ length: 150 }, (_, i) => `note ${i} ${'the quiet harbour keeps its old debts '.repeat(2)}and sealed letter ${i}`);
    const prompt = Array.from({ length: 920 }, (_, i) => (i % 5 === 0 ? `Mira (hidden): ${notes[i % 150]}` : `Narration line ${i} about the quiet harbour and the mill.`)).join('\n');
    hideNotes(prompt, notes);
    // (the fastest of them: a busy machine slows some runs, slow code slows all)
    let each = Infinity;
    for (let i = 0; i < 20; i += 1) {
        const start = performance.now();
        hideNotes(prompt, notes);
        each = Math.min(each, performance.now() - start);
    }
    assert.ok(prompt.length > 63_000);
    assert.ok(each < 8, `${each} ms`);
});

test('the notes are read once for the texts of one call, and again for the next call', async () => {
    let reads = 0;
    const one = createCallRedactor({ cast: () => { reads += 1; return []; } });
    const state = stateOf();
    one.redact('a', 'system', state);
    one.redact('b', 'prompt', state);
    one.redact('c', 'answer', state);
    assert.equal(reads, 1);
    await Promise.resolve();
    one.redact('d', 'prompt', state);
    assert.equal(reads, 2);
});

test('an opened pack secret that the dossier keeps with other spacing is shown', () => {
    const spaced = 'Odile  poisoned the old magistrate  to take the seal';
    const state = stateOf({ opened: ['sec_9'], secrets: [{ id: 'sec_9', text: PACK }] });
    const redact = createCallRedactor({ cast: () => [{ secrets: [{ text: spaced }] }] });
    assert.equal(redact.redact(`${PACK}.`, 'prompt', state), `${PACK}.`);
});
