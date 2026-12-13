// The first figures after another chat opens are that chat's own on the real engine, whichever is read first: the next prompt's size, or the presets' and cards' tokens.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHost } from '../../../testkit/index.js';
import { createModule } from '../../../modules/director/module.js';
import { createToolsHandle } from '../../../ui/port/tools-handle.js';
import { turnOn } from '../../../ui/entry/turn-on.js';
import { installFakeDom } from '../helpers/dom.js';

const reply = lines => `The road bends.\n<Changes>\n${['~ time June 3, 1200, 08:00 am', ...lines].join('\n')}\n</Changes>`;
const newHost = () => createHost({ modules: [createModule()] });

// The Director teaches its rare kinds only to a story that uses them, so the two chats have other rules.
async function twoChats() {
  const made = async lines => {
    const host = await newHost();
    try {
      await host.send('Go on.', reply(lines));
      return structuredClone({ chat: host.ctx.chat, metadata: host.ctx.chatMetadata });
    } finally { host.close(); }
  };
  return { quiet: await made([]), busy: await made(['+ away Ren — scouting the north road', '+ landmark Old Weir | kind: ruin', '+ faction Guild — the guild | area: docks']) };
}
const opener = chats => (host, name) => { host.ctx.chatMetadata = structuredClone(chats[name].metadata); return host.st.loadChat(chats[name].chat, name); };

test('opening another chat: the token figures and the prompt size are right at the first look, in either order', async t => {
  t.mock.method(console, 'warn', () => {});
  const open = opener(await twoChats());
  const figures = { tokens: handle => handle.staticTokens(new Map()), size: handle => handle.sent().size.static };
  const own = {};
  for (const name of ['quiet', 'busy']) {
    const host = await newHost();
    const handle = createToolsHandle({ runtime: host });
    try { await open(host, name); handle.sent(); own[name] = { size: figures.size(handle), tokens: figures.tokens(handle) }; } finally { host.close(); }
  }
  assert.notEqual(own.quiet.tokens, own.busy.tokens);
  for (const [from, to] of [['busy', 'quiet'], ['quiet', 'busy']]) for (const order of [['tokens', 'size'], ['size', 'tokens']]) {
    const host = await newHost();
    const handle = createToolsHandle({ runtime: host });
    try {
      await open(host, from);
      handle.sent();
      await open(host, to);
      for (const name of order) assert.equal(figures[name](handle), own[to][name], `${from} to ${to}, ${order.join(' then ')}: ${name}`);
    } finally { host.close(); }
  }
});

test('another chat opened under the Settings page: the bar there changes to that chat\'s figure, with no page shown in between', async t => {
  t.mock.method(console, 'warn', () => {});
  const open = opener(await twoChats());
  const host = await newHost();
  const tools = createToolsHandle({ runtime: host, toolsParts: () => ({ inspector: { replies: () => [{ index: 1 }], reply: () => null } }) });
  host.ctx.maxContext = 9000;   // (small, so the two chats' rules are some per cent of it apart)
  const doc = installFakeDom();
  doc.head = doc.createElement('head');
  doc.getElementById = id => doc.querySelector(`#${id}`);
  for (const id of ['extensions_settings2', 'extensionsMenu', 'chat', 'send_textarea', 'send_form']) { const el = doc.createElement('div'); el.id = id; doc.body.appendChild(el); }
  globalThis.requestAnimationFrame = fn => { setTimeout(fn, 0); return 1; };
  await open(host, 'busy');
  const off = turnOn({ doc, base: 'x/', ctx: () => host.ctx, StoryBlock: { sdk: host.sdk, writes: null, tools } });
  t.after(() => { off(); host.close(); delete globalThis.requestAnimationFrame; });
  const bar = async () => {
    await new Promise(resolve => { setTimeout(resolve, 150); });
    return Object.fromEntries(doc.querySelectorAll('.gframe .bb-item').map(el => [el.dataset.key, el.querySelector('.bb-val').textContent]));
  };
  doc.querySelector('#extensionsMenu').children[0].click();
  doc.querySelector('.gframe .gnav-item[data-page="settings"]').click();
  const before = await bar();
  await open(host, 'quiet');
  const first = await bar();
  doc.querySelector('.gframe [data-act="close"]').click();
  doc.querySelector('#extensionsMenu').children[0].click();
  doc.querySelector('.gframe .gnav-item[data-page="settings"]').click();
  assert.deepEqual(first, await bar());
  assert.notDeepEqual(first, before);
});
