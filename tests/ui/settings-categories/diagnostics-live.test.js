// Diagnostics on a real host: "This reply" counts the change lines the newest reply had, the ones the engine turned away included, and each tool opens on live data.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHost } from '../../../testkit/index.js';
import { BUILTIN_MODULES } from '../../../core/modules-list.js';
import { createInspectorSource } from '../../../packs/screens/inspect.js';
import { buildSelectors } from '../../../ui/select/build.js';
import { createSbPort } from '../../../ui/port/sb-port.js';
import { createToolsHandle } from '../../../ui/port/tools-handle.js';
import { createSettingsOverlay } from '../../helpers/settings-shell.js';
import { installFakeDom } from '../../helpers/ui-fake-dom.js';

async function live(t) {
  t.mock.method(console, 'warn', () => {});
  const host = await createHost({ core: true, modules: BUILTIN_MODULES });
  t.after(() => host.close());
  await host.send('Look around.', 'You find rope.\n<Changes>\n+ item Rope\n+ nonsense line\n</Changes>');
  const inspector = createInspectorSource({ store: host.store, chat: () => host.ctx.chat, chatId: () => host.ctx.chatId, problems: () => [] });
  const tools = createToolsHandle({ runtime: host, toolsParts: () => ({ inspector }) });
  const port = createSbPort({ sdk: host.sdk, writes: { settings: host.settings, features: host.features }, tools, selectors: buildSelectors(() => host.ctx, host.sdk, tools) });
  return { port };
}

test('This reply reads the newest reply: one of its two change lines was read, and the other is under Needs you', async t => {
  const { port } = await live(t);
  const view = port.view('diagnostics');
  assert.deepEqual(view.reply.changeLines, { read: 1, of: 2 });
  assert.ok(view.reply.promptTokens > 0);
  assert.equal(view.needs.count, 1);
  assert.match(view.needs.items[0].text, /nonsense line/);
});

test('Show what’s sent, World log and the chat’s state open on the live data, and back returns to Diagnostics', async t => {
  const { port } = await live(t);
  installFakeDom();
  const ov = createSettingsOverlay({ doc: globalThis.document, settings: port.view('settings'), onView: (name, args) => port.view(name, args), onAction: (key, value) => port.command('settings.action', { key, value }) });
  ov.open('diagnostics');
  for (const [tool, text] of [['sent', 'The text sent with this reply'], ['calls', 'Every model call Story Suite made'], ['worldlog', 'Planner calls in this chat'], ['chatdata', 'Export this chat’s people']]) {
    ov.el.querySelector(`[data-tool="${tool}"]`).click();
    assert.ok(ov.el.querySelector('.spage').textContent.includes(text), tool);
    ov.el.querySelector('.spage .back').click();
    assert.equal(ov.el.querySelectorAll('.spage [data-tool]').length, 5, tool);
  }
});
