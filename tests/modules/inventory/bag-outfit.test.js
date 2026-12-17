// The Bag's Edit window's Outfit field (owner, 17 Dec: the worn row "Worn dark grey frieze cloak hung by the door, …" could not be changed):
// Save sends the new words as the reader's scene.you outfit (an older wearing cleared), the narrator is told them next reply, and a reload keeps them.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHost } from '../../../testkit/index.js';
import { reload, clone } from '../../core/helpers/timeline.js';
import { saveBagText } from '../../../ui/tabs/bag/bag-text-save.js';

const block = (story, list) => `${story}\n\n<Changes>\n${list.join('\n')}\n</Changes>`;
const worn = you => [you?.outfit, you?.wearing].filter(Boolean).join(', ');

test('Save with a changed Outfit: the worn words are the typed ones, told next reply, kept on reload; unchanged sends nothing', async t => {
    t.mock.method(console, 'warn', () => {});
    const host = await createHost({ modules: [] });
    t.after(() => host.close());
    await host.send('Hello.', block('Home.', ['~ you outfit: Worn dark grey frieze cloak hung by the door, mended wool shirt']));
    assert.match(worn(host.sdk.query('scene.you')), /hung by the door/);
    const sent = [];
    const port = { command: (type, payload) => { sent.push(type); return host.sdk.command(type, payload); } };
    assert.equal(await saveBagText(port, null, [], () => {}, null), null, 'nothing changed: nothing sent');
    assert.deepEqual(sent, []);
    const answer = await saveBagText(port, null, [], () => {}, 'Mended wool shirt, corded barge-trousers, river-boots');
    assert.notEqual(answer?.ok, false, answer?.message);
    assert.deepEqual(sent, ['scene.you']);
    assert.equal(worn(host.sdk.query('scene.you')), 'Mended wool shirt, corded barge-trousers, river-boots');
    await host.send('Walk.', block('Out.', ['~ time 9:00 am']));
    assert.ok(JSON.stringify(host.st.requests.at(-1)).includes('Mended wool shirt, corded barge-trousers, river-boots'), 'the narrator is told the new outfit');
    const cold = await reload(createHost, { chat: clone(host.ctx.chat), metadata: clone(host.ctx.chatMetadata) }, [], {});
    t.after(() => cold.close?.());
    assert.equal(worn(cold.sdk.query('scene.you')), 'Mended wool shirt, corded barge-trousers, river-boots');
});
