// The live mount for the new view's tests: the testkit host on a fake DOM page and, with `next`, the new view mounted on it as SillyTavern mounts it (ui/entry/turn-on.js).
import { createHost } from '../../../testkit/index.js';
import { makeMessage } from '../../helpers/ui-fake-dom.js';
import { setupDom } from '../view/mounts/helpers.js';
import { seedCrypto } from '../../suite/qa/helpers/seeded.js';
import { turnOn } from '../../../ui/entry/turn-on.js';
import { createCardSource } from '../../../ui/port/reply-cards.js';

export const settle = async () => { for (let n = 0; n < 8; n += 1) await new Promise(resolve => setImmediate(resolve)); };

/** `{ doc, host, draw, replied() }`. SillyTavern's `generate(type)` is the fake page's own, answering `reply`; `callModel` is the host's model. */
export async function livePage(t, { next = true, seed = 4401, reply = 'Astra opens the gate.', callModel = null } = {}) {
  const restore = seedCrypto(seed);
  t.after(restore);
  const doc = setupDom();
  const form = doc.createElement('div'); form.id = 'send_form'; doc.body.appendChild(form);
  doc.defaultView = { confirm: () => true, localStorage: null };
  const host = await createHost({ ...(callModel ? { callModel } : {}) });
  t.after(() => host.close());
  // the page's own event dispatch with the event object (the fake DOM's carries only the type), and SillyTavern's elements the view looks for
  doc.dispatchEvent = event => { for (const entry of [...doc.listeners]) if (entry.type === event.type) entry.fn(event); return true; };
  doc.head ??= doc.createElement('head');
  doc.getElementById ??= id => doc.querySelector(`#${id}`);
  for (const id of ['extensions_settings2', 'extensionsMenu', 'chat', 'send_textarea']) { const el = doc.createElement('div'); el.id = id; doc.body.appendChild(el); }
  await host.send('Begin.', 'Opening.');
  host.ctx.name1 = 'Astra';
  let replying = null;
  host.ctx.generate = type => { replying = host.st.generate(type, { reply }); return replying; };
  const draw = () => { for (const old of doc.querySelectorAll('.mes')) old.remove(); host.ctx.chat.forEach((message, index) => makeMessage(doc, index)); };
  await settle();
  if (next) t.after(turnOn({ doc, base: 'http://suite.test/ui/', ctx: () => host.ctx, StoryBlock: { sdk: host.sdk, writes: null, tools: null, cards: createCardSource({ registry: host.registry, store: host.store, ctx: () => host.ctx }) } }));
  return { doc, host, draw, replied: () => replying };
}
