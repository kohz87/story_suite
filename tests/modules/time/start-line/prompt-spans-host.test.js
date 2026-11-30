// A mistyped start comment in the greeting must not take the story with it: whatever "-->" or "<!--" stands elsewhere in the prompt, only the start
// comment's own line is left out, and the stored greeting stays as written.
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { createModule } from '../../../../modules/director/module.js';
import { createHost } from '../../../../testkit/index.js';
import { LINE, PROSE, greetingOf, pack } from './start.helpers.js';

const UNCLOSED = [['never closed', '<!-- ~ start 599-10-01 | place: Hulkrow'], ['closed with "->"', '<!-- ~ start 599-10-01 | place: Hulkrow ->']];
const WORDS = ['tar on the air', 'FIRSTWORDS', 'REPLYONE', 'SECONDWORDS', 'REPLYTWO', 'LASTWORDS', 'FINAL'];

async function sent(mainApi, line, { second = 'SECONDWORDS I go on.', answer = 'REPLYTWO More road.', last = 'LASTWORDS FINAL.', stray = '' } = {}) {
    let h = null;
    const module = createModule({ host: { settings: id => h?.sdk.settings(id) ?? null, substitute: text => text, chat: () => h?.ctx.chat ?? [], query: (name, args) => h?.sdk.query(name, args) } });
    h = await createHost({ modules: [module], st: { mainApi } });
    assert.equal((await h.packs.packs.install(pack(), { origin: 'pack.json' })).ok, true);
    // Another extension's text, ahead of the history in the prompt.
    if (stray) h.ctx.setExtensionPrompt('other_notes', stray, 0, 0);
    const greeting = `${line}\n${PROSE}`;
    await h.st.loadChat([greetingOf(greeting)]);
    await h.send('FIRSTWORDS I walk.', 'REPLYONE The road bends.');
    await h.send(second, answer);
    await h.send(last, 'ok');
    const result = { text: JSON.stringify(h.st.requests.at(-1)), codes: h.turn.problems().map(item => item.code), stored: h.ctx.chat[0].mes, greeting };
    h.close();
    return result;
}
const whole = ({ text }) => {
    assert.deepEqual(WORDS.filter(word => !text.includes(word)), [], 'the history is sent whole');
    assert.doesNotMatch(text, /~\s*start|599-10-01 \|/i);
};

for (const mainApi of ['openai', 'textgenerationwebui']) {
    const api = mainApi === 'openai' ? 'chat' : 'text';
    for (const [how, line] of UNCLOSED) {
        for (const [what, options] of [
            ['a later "-->" in a reader message', { last: 'LASTWORDS I draw the route: gate --> well. FINAL.' }],
            ['an ordinary comment in a later reply', { answer: 'REPLYTWO More road. <!-- image: road -->' }],
        ]) {
            test(`${api} completion, a start comment ${how}, then ${what}: only its line goes`, async () => {
                const result = await sent(mainApi, line, options);
                whole(result);
                assert.ok(result.text.includes(options.last ? 'gate --> well' : '<!-- image: road -->'));
                assert.ok(result.codes.includes('START_UNREADABLE'));
                assert.equal(result.stored, result.greeting);
            });
        }
    }
    test(`${api} completion: a comment with "<!--" and "-->" on lines of their own is used and is not sent`, async () => {
        for (const line of ['<!--\n~ start 599-10-01 07:00 | place: Hulkrow\n-->', '<!-- ~ start 599-10-01 07:00 | place: Hulkrow\r\n-->']) {
            const result = await sent(mainApi, line);
            whole(result);
            assert.doesNotMatch(result.text, /599-10-01|<!--|-->/);
            assert.deepEqual(result.codes.filter(code => code.startsWith('START_')), []);
            assert.equal(result.stored, result.greeting);
        }
    });
    test(`${api} completion: a stray "<!--" earlier in the prompt does not let an intact line through`, async () => {
        const result = await sent(mainApi, LINE, { stray: 'Card: write <!-- to hide a note.' });
        assert.ok(result.text.includes('to hide a note'), 'the stray text is in the prompt');
        whole(result);
        assert.equal(result.stored, result.greeting);
    });
}
