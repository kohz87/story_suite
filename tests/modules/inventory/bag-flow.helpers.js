// A real-pipeline Bag story for the containers, left-at-place and keepsake tests: the host, reply helpers, and "replay equals live".
import assert from 'node:assert/strict';
import { createHost } from '../../../testkit/index.js';
import { reload, clone } from '../../core/helpers/timeline.js';

export const reply = (text, lines) => `${text}\n\n<Changes>\n${lines.join('\n')}\n</Changes>`;

export async function fresh(t) {
    t.mock.method(console, 'warn', () => {});
    const host = await createHost({ modules: [] });
    t.after(() => host.close());
    await host.send('Hello.', 'The road.');
    return host;
}

export const bag = host => host.sdk.query('inventory.bagGroups');
export const indexOf = (host, text) => host.ctx.chat.findIndex(message => message.mes.includes(text));
export const notUsed = host => host.turn.problems().filter(row => row.kind === 'notUsed').map(row => row.reason);
export const kept = (host, name) => (host.sdk.query('people.dossier', { name })?.keepsakes ?? []).map(entry => [entry.name, entry.description]);
export const stacksNamed = (host, name) => {
    const { defs, stacks } = host.head().domains.inventory;
    return Object.values(stacks).filter(stack => defs[stack.def].name === name);
};

/** The Bag's groups with names in place of IDs: { carried: ['Pack[Arrows x12]', …], left: ['Stray Oar: Wool blanket x2'] }. */
export function shape(host) {
    const groups = bag(host);
    const row = item => `${item.name} x${item.qty}`;
    const walk = nodes => nodes.flatMap(node => (node.type === 'container' ? [`${node.row.name}[${walk(node.groups).join(', ')}]`] : node.rows.map(row)));
    return { carried: walk(groups.carried), left: groups.left.map(place => `${place.place}: ${place.items.map(row).join(', ')}`) };
}

const picture = host => JSON.stringify([bag(host), host.head().domains.inventory.stacks, host.head().domains.people?.npcs ?? null]);

/** A rebuild and a reload of the chat give the Bag, the stacks and the people the live chat has. */
export async function same(t, host, label) {
    const live = picture(host);
    host.store.rebuild();
    assert.equal(picture(host), live, `${label}: a rebuild equals live`);
    const cold = await reload(createHost, { chat: clone(host.ctx.chat), metadata: clone(host.ctx.chatMetadata) }, [], {});
    t.after(() => cold.close());
    assert.equal(picture(cold), live, `${label}: a reload equals live`);
    return live;
}

/** People NPC State holds, written on the newest reply: `[{ id, name, keepsakes? }]`. */
export async function writePeople(host, list) {
    const source = host.store.sourceAt(host.store.headIndex());
    const npcs = Object.fromEntries(list.map(person => [person.id, { aliases: [], role: 'Ferry hand', keepsakes: [], ...person }]));
    const view = { v: 1, order: list.map(person => person.id), npcs, candidates: [], dismissed: [], userDismissedGroups: [], socialGraph: {}, portraitAssets: {} };
    assert.equal((await host.sdk.command('people.write', { v: 1, source: { sid: source.sid, swipeKey: source.swipeKey }, view })).ok, true);
}
