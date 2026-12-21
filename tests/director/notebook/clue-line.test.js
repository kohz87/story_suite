// A clue's line, its marks kept to 48, and its words hidden where the reader reads what was sent. The clues on the real host: tests/people/director-clues*.test.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import { clueLine, hideClue, markTurn } from '../../../modules/director/notebook/clue-line.js';
import { worldLine } from '../../../modules/world/pulse/effects-parts/lines.js';

const LONGEST = `Bram ${'x'.repeat(114)}.`;

test('the line: the clue, how to show it and the line to write; a clue of 120 characters and a pack id are told whole, not cut', () => {
    assert.equal(clueLine('Bram rubs an old rope burn on his palm', 'nb_12ab34cd#1'), 'Bram rubs an old rope burn on his palm. Show this in one sentence, in passing, and do not come back to it in this reply, as something you could notice. Nobody explains it, asks about it or gives it weight. Then write: ~ clue nb_12ab34cd#1 | quote: "that sentence".');
    for (const id of ['nb_12ab34cd#2', 'sec_00xua3da#1']) {
        const line = clueLine(LONGEST, id);
        assert.equal(worldLine(line, 400), `World this reply: ${line}`);
        assert.ok(`World this reply: ${line}`.length <= 364, String(line.length));
    }
});

test('marks: written in the deferred domain\'s tables; past 48 the oldest goes, only while it is there', () => {
    const draft = {};
    const there = [];
    const ctx = { draft: () => draft, ifThere: (domain, path) => there.push([domain, path]) };
    markTurn(ctx, 'clues', 'nb_00000000#1', 3);
    assert.deepEqual(draft, { made: {}, edits: {}, marks: {}, clues: { 'nb_00000000#1': 3 }, seen: {} });
    for (let i = 1; i < 48; i += 1) markTurn(ctx, 'clues', `sec_${String(i).padStart(8, '0')}#1`, 10 + i);
    assert.deepEqual([Object.keys(draft.clues).length, there], [48, []]);
    markTurn(ctx, 'clues', 'nb_11111111#2', 99);
    assert.deepEqual([Object.keys(draft.clues).length, there, Object.hasOwn(draft.clues, 'nb_00000000#1')], [48, [['notebook', '/clues/nb_00000000#1']], false]);
    markTurn(ctx, 'seen', 'nb_11111111#2', 99);
    assert.deepEqual(draft.seen, { 'nb_11111111#2': 99 });
});

test('hidden: the words of a clue or a sign, nothing else of the line or the text', () => {
    const text = `[Director] a request\nWorld this reply: ${clueLine('Bram never sits facing the harbour.', 'nb_12ab34cd#2')}\nWorld this reply: A cart loses a wheel.`;
    assert.equal(hideClue(text), '[Director] a request\nWorld this reply: 1 hidden note. Show this in one sentence, in passing, and do not come back to it in this reply, as something you could notice. Nobody explains it, asks about it or gives it weight. Then write: ~ clue nb_12ab34cd#2 | quote: "that sentence".\nWorld this reply: A cart loses a wheel.');
    assert.equal(hideClue('World this reply: Oren hums. Show this in one sentence, in passing, and so on.'), 'World this reply: 1 hidden note. Show this in one sentence, in passing, and so on.', 'a sign of a reply from before clues');
    assert.equal(hideClue(null), null);
});
