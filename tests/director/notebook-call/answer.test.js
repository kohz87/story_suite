// The made-up secret call's words: the request's wording, the strict answer reading, and what Diagnostics › Model calls hides.
import test from 'node:test';
import assert from 'node:assert/strict';
import { hideNotebook, readNotebookAnswer } from '../../../modules/director/notebook-call/answer.js';
import { NOTEBOOK_SYSTEM, notebookPrompt } from '../../../modules/director/notebook-call/prompt.js';

const SECRET = 'SECRET: Mara sold her late mother\'s ring to pay a debt and tells everyone it was stolen.';
const C1 = 'CLUE: Mara keeps her left hand in her pocket whenever jewellery comes up.';
const C2 = 'CLUE: Mara never walks past the pawnbroker\'s window without looking away.';
const read = (...lines) => readNotebookAnswer(lines.join('\n'), 'Mara');

test('the system text and the request are the design\'s words', () => {
    assert.equal(NOTEBOOK_SYSTEM, 'You help run a story. You write one secret for one person in it: something true about them that they keep to themselves and that the player does not know yet. Answer only with the lines asked for.');
    const text = notebookPrompt({ person: { name: 'Mara' }, persona: 'Edda' });
    assert.ok(text.startsWith('Person: Mara\n\nWrite one secret for Mara.\n- It fits everything above'));
    assert.ok(text.includes('that would matter to Edda if it came out. No hidden royalty, magic or villainy unless the story points there.\n- It is about Mara alone: it does not echo Edda\'s own story, body or troubles.\n- It can be told'));
    assert.ok(notebookPrompt({ person: { name: 'Mara' } }).includes('\n- It is about Mara alone: it does not echo {{user}}\'s own story, body or troubles.\n'), 'no persona name: {{user}}');
    assert.ok(text.endsWith('Answer with exactly these three lines:\nSECRET: one or two sentences, at most 300 characters\nCLUE: one sentence, at most 120 characters\nCLUE: one sentence, at most 120 characters'));
});

test('the other made-up secrets: one line before the ask, the last five, each quoted and cut at a word to 80 characters; none, no line; Model calls hide it', () => {
    const text = notebookPrompt({ person: { name: 'Mara' }, persona: 'Edda', others: ['Old Brannock\'s left ear has been dead since late summer, and the right is going; he has told nobody.', 'Tib cannot see once the light goes.'] });
    assert.ok(text.startsWith('Person: Mara\n\nOther secrets already in this story (write something of a different kind): "Old Brannock\'s left ear has been dead since late summer, and the right is…"; "Tib cannot see once the light goes.".\nWrite one secret for Mara.\n'));
    const six = notebookPrompt({ person: { name: 'Mara' }, others: ['one secret', 'two "secret"', 'three', 'four', 'five', 'six', '', null] });
    assert.ok(six.includes(': "two \'secret\'"; "three"; "four"; "five"; "six".\nWrite one'));
    assert.equal(notebookPrompt({ person: { name: 'Mara' }, persona: 'Edda', others: [] }), notebookPrompt({ person: { name: 'Mara' }, persona: 'Edda' }), 'none: the request as it was');
    assert.equal(hideNotebook(`${text}`).split('\n')[2], 'Other secrets already in this story (write something of a different kind): (hidden)');
    assert.equal(hideNotebook(text).includes('Brannock') || hideNotebook(text).includes('Tib'), false);
    const part = text.split('Write one secret')[0];
    assert.equal(hideNotebook(part), 'Person: Mara\n\nOther secrets already in this story (write something of a different kind): (hidden)\n', 'a request cut short, with no line asked for: hidden too');
});

test('a line with an empty field is left out, with no stray full stop, and each field is cut to its length', () => {
    const only = notebookPrompt({ person: { name: 'Mara', background: 'Raised on the quay.' } });
    assert.ok(only.includes('Who they are: Raised on the quay.\n'));
    assert.equal(/Personality|What they want|Between them|What happened/.test(only), false);
    const role = notebookPrompt({ person: { name: 'Mara', role: 'a broker.' } });
    assert.ok(role.includes('Who they are: a broker\n'));
    const cut = notebookPrompt({ person: { name: 'Mara', role: 'r', background: 'b'.repeat(900), personality: 'p'.repeat(400), goal: 'g'.repeat(400), relationshipSummary: 'x'.repeat(900) }, story: 's'.repeat(5000) });
    assert.ok(cut.includes(`Who they are: r. ${'b'.repeat(600)}\nPersonality: ${'p'.repeat(200)}\nWhat they want now: ${'g'.repeat(160)}\nBetween them and the player: ${'x'.repeat(300)}\nWhat happened lately:\n${'s'.repeat(2000)}\n`));
});

test('exactly one SECRET of 20–300 characters is needed; it is kept with the clues that pass, none at all too', () => {
    const ok = read(SECRET, C1, C2);
    assert.equal(ok.clues.length, 2);
    assert.equal(read(SECRET, C1).clues.length, 1);
    assert.deepEqual(read(SECRET), { text: SECRET.slice(8), clues: [] }, 'no clue: the secret with none');
    assert.equal(read(SECRET, SECRET, C1), null, 'two secrets');
    assert.equal(read('SECRET: Too short.', C1), null);
    assert.equal(read(`SECRET: ${'a '.repeat(160)}`, C1), null, 'over 300');
    assert.equal(read(C1, C2), null);
});

test('bullets, bold marks, reasoning and other lines around the three are tolerated', () => {
    const out = read('<think>SECRET: not this one, reasoning only</think>', 'Here you go:', `- **SECRET:** ${SECRET.slice(8)}`, `* ${C1}`, `1. **CLUE:** ${C2.slice(6)}`);
    assert.equal(out.text, SECRET.slice(8));
    assert.equal(out.clues.length, 2);
});

test('a clue must start with the name, be 12–120 long and share no word of three letters or more with the secret; a dropped one leaves the secret', () => {
    const none = text => assert.deepEqual(read(SECRET, text), { text: SECRET.slice(8), clues: [] }, text);
    none('CLUE: She keeps her left hand in her pocket whenever she can.');
    none('CLUE: Mara keeps her mother\'s thing close.');   // ("mother" is in the secret)
    none('CLUE: Mara.');
    none(`CLUE: Mara ${'waits '.repeat(30)}`);
    assert.equal(read(SECRET, C1, C1).clues.length, 1, 'the same clue twice is one');
});

test('the name\'s own words, their possessives and common words are no shared word; one word of the name leads a clue, as a whole word', () => {
    const name = 'Marabel Voss';
    const secret = 'SECRET: Marabel Voss never told anyone that Marabel\'s brother deserted, and the Vosses still pay his debts.';
    const of = (...clues) => readNotebookAnswer([secret, ...clues.map(clue => `CLUE: ${clue}`)].join('\n'), name).clues;
    assert.deepEqual(of('Marabel Voss never sits with her back to the door.'), ['Marabel Voss never sits with her back to the door.'], 'name, possessive and "never"');
    assert.deepEqual(of('Marabel\'s hand goes to her collar when soldiers pass.'), ['Marabel\'s hand goes to her collar when soldiers pass.'], 'the possessive leads');
    assert.deepEqual(of('Marabel hums when the bells ring.'), ['Marabel hums when the bells ring.'], 'the first name alone leads');
    assert.deepEqual(of('Voss folds every letter twice.'), ['Voss folds every letter twice.'], 'any one word of it leads');
    assert.deepEqual(of('Marabelle the cook hums a soldier song.'), [], 'a longer word is not the name');
    assert.deepEqual(of('Marabel sends money away every month for his debts.'), [], 'a word of the secret that is not the name still counts');
    assert.deepEqual(readNotebookAnswer('SECRET: Tom of the Mill sold the miller\'s seed corn last winter.\nCLUE: The lamp in the loft burns late.', 'Tom of the Mill').clues, [], '"the" alone is no lead');
});

test('ordinary words (right, that, contractions) are no shared word; a short telling word of the secret (ear, year) is', () => {
    const brannock = 'SECRET: My left ear\'s near dead. At the ford I never caught the name that lad gave, so when the seal asked me was it right, I just gaped, and they took him.';
    const side = 'Old Brannock shifts round to get a speaker on his right side before he answers anything that matters.';
    const over = 'Old Brannock has people say a thing over once more before he\'ll agree to it.';
    const of = (secret, name, ...clues) => readNotebookAnswer([secret, ...clues.map(clue => `CLUE: ${clue}`)].join('\n'), name).clues;
    assert.deepEqual(of(brannock, 'Old Brannock', over, side), [over, side], '"right" and "that" are ordinary');
    assert.deepEqual(of(brannock, 'Old Brannock', 'Old Brannock cups a hand to his ear when the wind is up.'), [], '"ear" is the secret\'s own');
    const wenna = 'SECRET: I signed my team over for last winter\'s fodder and I can\'t pay. Come spring they\'re taken, carts and all, and I\'ve let every one of you think there\'s work with me next year.';
    const coins = 'Wenna counts the coins in her pouch, then counts them again before putting it away.';
    assert.deepEqual(of(wenna, 'Wenna', coins, 'Wenna changes the subject, loudly, whenever talk turns to what everyone will do next year.'), [coins], '"next year" tells');
    assert.deepEqual(of(wenna, 'Wenna', 'Wenna hums an old winter song at the trough.'), [], 'a possessive\'s word ("winter\'s") counts');
    assert.deepEqual(of(wenna, 'Wenna', 'Wenna looks at everyone twice before she answers anything.').length, 1, '"everyone" and "anything" are ordinary');
    const boat = 'SECRET: I sank my own boat for the insurance money, and the old man who drowned in it was my uncle.';
    const bench = 'Hal keeps to his own end of the bench and sits there with an old cup.';
    assert.deepEqual(of(boat, 'Hal', bench), [bench], '"own" and "old" are ordinary');
});

test('SECRET and CLUE lines are hidden in every field, and stored made-up texts too; the request\'s own template line stays', () => {
    const logged = `Answer:\n${SECRET}\n**CLUE:** ${C1.slice(6)}\n- clue: another\nSECRET: one or two sentences, at most 300 characters\nplain line`;
    assert.equal(hideNotebook(logged, [], true), 'Answer:\nSECRET: (hidden)\nCLUE: (hidden)\nCLUE: (hidden)\nSECRET: one or two sentences, at most 300 characters\nplain line');
    const stored = 'Mara   sold her\nlate mother\'s ring to pay a debt';
    assert.equal(hideNotebook(`The note said: ${stored}.`, ['Mara sold her late mother\'s ring to pay a debt']), 'The note said: (hidden).');
    assert.equal(hideNotebook('nothing here', ['short']), 'nothing here');
    assert.equal(hideNotebook(7), 7);
    // another module's SECRET lines (the arc plan's) stay as logged unless the notebook call is running
    const plan = 'ARC: The flood\nBEAT: The gate — it opens\nSECRET: The reeve is bribed by the miller';
    assert.equal(hideNotebook(plan), plan);
    assert.equal(hideNotebook(plan, [], true).endsWith('SECRET: (hidden)'), true);
    assert.equal(hideNotebook(`${plan}\nCLUE: Mara hums`).endsWith('CLUE: (hidden)'), true, 'an answer with a clue line is the notebook\'s whatever is running');
});
