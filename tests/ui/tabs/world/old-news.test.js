// Old news: the view-model marks it stale without changing its state; the editor ends open world news.
import test from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom } from '../../../helpers/ui-fake-dom.js';
import { openWorldEditor } from '../../../../ui/tabs/world/editor.js';
import { selectWorld } from '../../../../ui/select/world.js';

const flush = () => new Promise(resolve => setImmediate(resolve));

test('the view-model carries stale and kind and leaves the state as it is', () => {
    const view = selectWorld({ worldView: { news: [{ id: 'ev_1', kind: 'world', name: 'Boom', state: 'ongoing', open: true, stale: true }, { id: 'th_1', kind: 'event', name: 'Bell', state: '', open: true }] } });
    assert.deepEqual(view.news.map(item => [item.kind, item.state, item.stale]), [['world', 'ongoing', true], ['event', 'ongoing', undefined]]);
});

function open(target) {
    installFakeDom();
    const sent = [];
    const sheet = openWorldEditor({ command: (type, payload) => { sent.push([type, payload]); return Promise.resolve({ ok: true }); } }, target);
    return { sent, form: sheet.body.querySelector('.wsheet') };
}

test('open world news is marked ended; ended news, a dated happening and a place have no such button', async () => {
    const { sent, form } = open({ kind: 'news', id: 'ev_1', current: { name: 'Boom', state: 'ongoing' } });
    form.querySelector('.ended').click();
    await flush();
    assert.deepEqual(sent, [['chronicle.edit', { id: 'ev_1', state: 'resolved' }]]);
    for (const target of [{ kind: 'news', id: 'ev_1', current: { state: 'resolved' } }, { kind: 'news', id: 'th_1', thread: true, current: { state: 'ongoing' } }, { kind: 'place', id: 'p', current: {} }]) {
        const other = open(target).form;
        assert.equal(other.querySelector('.ended'), null);
        assert.equal(other.querySelector('.remove'), null);
    }
});
