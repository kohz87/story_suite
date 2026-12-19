// The You tab's "Lasting note" row: the lasting note shown with Edit and Clear, which send the reader's scene.you; no row without a note.
import test from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom } from '../../../helpers/ui-fake-dom.js';
import { createHost, aiMessage } from '../../../../testkit/index.js';
import { createSbPort } from '../../../../ui/port/sb-port.js';
import { buildSelectors } from '../../../../ui/select/build.js';
import { checkShape } from '../../../../ui/contract/shapes.js';
import { YOU_SHAPE } from '../../../../ui/contract/you.js';
import { selectYou } from '../../../../ui/select/you.js';
import { createTabViews } from '../../../../ui/shell/tab-views.js';
import { activeEditWindow, editWindowButton } from '../../helpers/edit-window.js';

const NOTE = 'does not age; wounds close by morning';
const tick = async () => { for (let n = 0; n < 8; n += 1) await new Promise(resolve => setImmediate(resolve)); };
const draw = (port, always, refresh = () => {}) => createTabViews({ port, doc: globalThis.document, refresh })('you', selectYou({ you: { always } }));
const port = (answer = { ok: true }, can = () => true) => { const sent = []; return { sent, can, command: async (type, payload) => { sent.push([type, payload]); return answer; } }; };

test('the note is a plain row over the skills; without one there is no row', () => {
  installFakeDom();
  const vm = selectYou({ you: { always: NOTE } });
  assert.equal(vm.always, NOTE);
  assert.deepEqual(checkShape(vm, YOU_SHAPE), []);
  const row = draw(port(), NOTE).children[0];
  assert.equal(row.dataset.part, 'always');
  assert.deepEqual(row.querySelector('.you-al-text').children.map(node => node.textContent), ['Lasting note', NOTE, 'The narrator is told this in every reply.']);
  assert.deepEqual(row.querySelectorAll('button').map(node => node.textContent), ['Edit', 'Clear']);
  for (const none of ['', undefined]) assert.equal(draw(port(), none).querySelector('.you-always'), null);
  assert.equal(Object.hasOwn(selectYou({ you: null }), 'always'), false, 'the look is off');
  assert.equal(draw(port({ ok: true }, type => type !== 'scene.you'), NOTE).querySelector('[data-part="always"]').querySelector('button'), null, 'nothing answers the command');
});

test('Edit sends the new note, and keeps the window open with the reason when it is refused', async () => {
  installFakeDom();
  const good = port();
  let fresh = 0;
  draw(good, NOTE, () => { fresh += 1; }).querySelector('[data-act="always-edit"]').click();
  const input = activeEditWindow().querySelector('input');
  assert.equal(input.value, NOTE);
  input.value = ' never sleeps ';
  editWindowButton('save').click();
  await tick();
  assert.deepEqual([good.sent, fresh, activeEditWindow()], [[['scene.you', { always: 'never sleeps' }]], 1, null]);
  draw(port({ ok: false, message: 'Not now.' }), NOTE).querySelector('[data-act="always-edit"]').click();
  editWindowButton('save').click();
  await tick();
  assert.match(activeEditWindow().textContent, /Not now\./);
});

test('Clear sends an empty note; a refusal is said in the row', async () => {
  installFakeDom();
  const good = port();
  draw(good, NOTE).querySelector('[data-act="always-clear"]').click();
  await tick();
  assert.deepEqual(good.sent, [['scene.you', { always: '' }]]);
  const row = draw(port({ ok: false, message: 'Not now.' }), NOTE);
  row.querySelector('[data-act="always-clear"]').click();
  await tick();
  assert.equal(row.querySelector('.you-msg').textContent, 'Not now.');
});

test('on a real host both are the reader\'s own change of the note', async t => {
  installFakeDom();
  const host = await createHost({ chat: [aiMessage('Hello.')] });
  t.after(() => host.close?.());
  assert.equal((await host.sdk.command('scene.you', { always: NOTE })).ok, true);
  const live = createSbPort({ sdk: host.sdk, selectors: buildSelectors(() => host.ctx, host.sdk) });
  const note = () => host.sdk.query('scene.you').always;
  const tab = () => createTabViews({ port: live, doc: globalThis.document, refresh: () => {} })('you', live.view('you'));
  tab().querySelector('[data-act="always-edit"]').click();
  activeEditWindow().querySelector('input').value = 'never sleeps';
  editWindowButton('save').click();
  await tick();
  assert.equal(note(), 'never sleeps');
  tab().querySelector('[data-act="always-clear"]').click();
  await tick();
  assert.equal(note(), undefined);
  assert.equal(tab().querySelector('.you-always'), null);
});
