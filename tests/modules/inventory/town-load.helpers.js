// A story with a wagon and a cart in two towns the map knows, for the tests of the `townLoad` rule mark (made-up names).
import assert from 'node:assert/strict';
import { createHost } from '../../../testkit/index.js';
import { createModule } from '../../../modules/director/module.js';
import { reload, clone } from '../../core/helpers/timeline.js';
import { reply, notUsed, stacksNamed } from './bag-flow.helpers.js';

export const say = (host, ...lines) => host.send('Go on.', reply('On.', lines));
export const refused = async (host, ...lines) => { const before = notUsed(host).length; await say(host, ...lines); return notUsed(host).slice(before); };
export const park = (host, where, mount = 'Ash wagon') => say(host, `~ mount ${mount} | where: ${where}`);
export const mountRow = (host, name = 'Ash wagon') => Object.values(host.head().domains.scene.mounts).find(row => row.name === name);
/** The item lines of the newest reply's Changes list, as `line · detail`. */
export const changes = host => (host.sdk.query('reply.changes', {})?.lines ?? []).filter(line => line.glyph === 'item').map(line => [line.line, line.detail].filter(Boolean).join(' · '));

/** Where each lot is: its place, `wagon` or `cart` (a mount), a bag's name or `loose`, with how many. */
export const lots = (host, name) => stacksNamed(host, name).map(stack => {
  const { stacks, defs } = host.head().domains.inventory;
  return [stack.place ?? (stack.in ? defs[stacks[stack.in].def].name : stack.on ? stack.on.split(' ').at(-1) : 'loose'), stack.qty];
}).sort((a, b) => (`${a}` < `${b}` ? -1 : 1));

/** The scene is at Tarn / Eel Quay; 24 Rations and 3 Oat sacks lie on the Ash wagon, 2 Rope on the Dun cart. `old`: a story before the mark. */
export async function story(t, { old = false } = {}) {
  t.mock.method(console, 'warn', () => {});
  const host = await createHost({ modules: [createModule()] });
  t.after(() => host.close());
  const { setRuleMarks } = host.store;
  if (old) host.store.setRuleMarks = (index, names) => { if (names.includes('townLoad')) names.splice(names.indexOf('townLoad'), 1); return setRuleMarks(index, names); };
  await say(host, '~ place Farrowgate | kind: town', '+ mount Ash wagon | kind: wagon | where: with the party', '+ mount Dun cart | kind: cart | where: with the party');
  await say(host, '~ place Tarn / Kiln Row | kind: street');
  await say(host, '~ place Tarn / Eel Quay | kind: street', '+ item Rations | qty: 24 | on: Ash wagon', '+ item Oat sack | qty: 3 | on: Ash wagon', '+ item Rope | qty: 2 | on: Dun cart');
  assert.deepEqual(notUsed(host), []);
  return host;
}

/** A Re-read, a rebuild and a reload give what the live chat has. */
export async function same(t, host) {
  const picture = from => JSON.stringify([from.head().domains.scene, from.head().domains.inventory]);
  const live = picture(host);
  assert.equal((await host.sdk.reread(host.store.headIndex())).ok, true);
  assert.equal(picture(host), live, 'a Re-read equals live');
  host.store.rebuild();
  assert.equal(picture(host), live, 'a rebuild equals live');
  const cold = await reload(createHost, { chat: clone(host.ctx.chat), metadata: clone(host.ctx.chatMetadata) }, [createModule()], {});
  t.after(() => cold.close());
  assert.equal(picture(cold), live, 'a reload equals live');
}
