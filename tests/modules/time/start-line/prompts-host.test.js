// No model is ever sent a greeting's start line, in chat completion or text completion, with every feature and every assist helper on: the story's prompts,
// the history (kept change blocks included), the extension prompts and each helper's own prompt. Checked for the comment form and for a bare line the
// rewrite never saw (typed into a chat after it was opened).
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { castPlans } from '../../../../modules/cast/cast/index.js';
import { createModule } from '../../../../modules/director/module.js';
import { createHost } from '../../../../testkit/index.js';
import { fakeFightRunner } from '../../../suite/integration/director/helpers/fake-fight-runner.js';
import { LINE, PROSE, greetingOf, lined, pack, reply } from './start.helpers.js';

const LINE_WORDS = /~\s*start|599-10-01 07:00/i;
const settle = () => new Promise(resolve => { setTimeout(resolve, 60); });

async function played(mainApi, greeting, { typed = false } = {}) {
    const asked = [];
    let h = null;
    const module = createModule({ host: { settings: id => h?.sdk.settings(id) ?? null, substitute: text => h?.sdk.substitute(text), callModel: request => h.sdk.callModel(request), canCallModel: () => true, chat: () => h?.ctx.chat ?? [], query: (name, args) => h?.sdk.query(name, args) } });
    h = await createHost({
        modules: [fakeFightRunner(), module], realDefaults: true, st: { mainApi },
        callModel: (...args) => { asked.push(JSON.stringify(args)); return 'none'; },
        settings: { modules: { 'story-block': { assistClassifier: true, assistExtractor: true, assistRepair: true }, 'story-director': { 'tracker.maxJump': 60 } } },
    });
    for (const feature of h.registry.features()) h.features.set(feature.id, true);
    assert.equal((await h.packs.packs.install(pack(), { origin: 'pack.json' })).ok, true);
    await h.st.loadChat([greetingOf(typed ? PROSE : greeting)]);
    if (typed) {
        await h.st.editMessage(0, greeting);
        assert.equal(h.ctx.chat[0].mes, greeting, 'an edit is not rewritten');
    }
    const turn = async act => { castPlans.clear(); await act(); await settle(); };
    // The lone greeting read again: it is the latest reply, so the helpers that fill in a reply's missing changes read it.
    const before = asked.length;
    await turn(() => h.sdk.reread(0));
    const aboutGreeting = asked.slice(before);
    await turn(() => h.send('I look around and ask Odo what is new.', 'Odo shrugs. A cart goes by.'));
    await turn(() => h.cont(' He says nothing more.'));
    await turn(() => h.swipe(reply('Odo grins.', ['~ you wearing: a coat'])));
    await turn(() => h.sdk.reread(0));
    await turn(() => h.send('I attack the rats with my knife.', 'It rains. Odo leaves.'));
    await turn(() => h.quiet('A summary.'));
    await turn(() => h.st.generate('impersonate', { reply: 'I wait.' }));
    const requests = JSON.stringify(h.st.requests);
    const extensions = JSON.stringify(h.st.promptLog);
    h.close();
    return { requests, extensions, asked, aboutGreeting };
}

for (const mainApi of ['openai', 'textgenerationwebui']) {
    for (const [name, greeting, options] of [
        ['the comment form', lined(LINE), {}],
        ['a bare line typed in after the chat was opened', lined(LINE.replace(/^<!-- | -->$/g, '')), { typed: true }],
    ]) {
        test(`${mainApi === 'openai' ? 'chat' : 'text'} completion, ${name}: nothing sent holds the line`, async () => {
            const { requests, extensions, asked, aboutGreeting } = await played(mainApi, greeting, options);
            assert.match(requests, /Morning comes with tar on the air/, 'the greeting itself is sent');
            assert.ok(asked.length > 0, 'helpers asked a model');
            assert.ok(aboutGreeting.some(text => text.includes('tar on the air')), 'a helper read the greeting');
            for (const [what, text] of [['a request', requests], ['an extension prompt', extensions], ...asked.map((entry, at) => [`helper call ${at}`, entry])]) {
                const found = LINE_WORDS.exec(text);
                assert.equal(found, null, `${what}: ${found ? text.slice(Math.max(0, found.index - 200), found.index + 120) : ''}`);
            }
        });
    }
}
