import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { staticText, GRAMMAR } from '../../../../modules/time/tracker/note.js';
import { createHost } from '../../../../testkit/host.js';
import { createModule } from '../../../../modules/director/module.js';

// Frozen baseline of the non-quest prompt bytes (re-frozen for the "Who knows what" line, 14 Dec; before: the pacing rule and the grammar's "something new"; before: the lean diet, 3 Nov): also available in shallow and lone CI clones.
const main = JSON.parse(readFileSync(new URL('./fixtures/non-quest-prompt.json', import.meta.url), 'utf8'));
for (const fights of [false, true]) test(`non-quest prompt bytes equal main (fights ${fights}), also after reload and rebuild`, async t => {
    const h = await createHost({ modules: [createModule()] }); t.after(() => h.close());
    const check = () => {
        assert.equal(staticText({ fights }), main.text[Number(fights)]);
        for (const [kind, grammar] of Object.entries(main.grammar)) assert.equal(GRAMMAR[kind], grammar, kind);
    };
    await h.send('Walk.', 'A quiet road.'); check();
    await h.st.loadChat(structuredClone(h.ctx.chat)); check(); h.store.rebuild(); check();
});
