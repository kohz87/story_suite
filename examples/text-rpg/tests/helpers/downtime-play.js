// What the downtime host tests share: the lines, a chat with the story clock set, and the checks that rebuild and Re-read equal live.
import assert from 'node:assert/strict';
import { reply, slice } from './host.js';
import { clockHost } from './clock-host.js';

export const HUNT = '+ downtime Party — hunting | days: 7 | prey: common';
export const WEEK = '! time +7 days';
export const FOES = '+ foes rats | count: 2 | kind: common';
export const TRY = '? try Astra | STR | trivial';
export const XP = '+ xp Party — two rats fall | foes: 2';

export const receiptsOf = (host, type) => host.store.receipts().map(entry => entry.receipt).filter(receipt => receipt.type === type);

export function rebuilt(host) {
    const live = JSON.stringify(host.head());
    host.store.rebuild();
    assert.equal(JSON.stringify(host.head()), live, 'rebuild == live');
}

export async function rereadSame(host) {
    const live = structuredClone(slice(host));
    assert.equal((await host.turn.reread(host.ctx.chat.length - 1)).ok, true);
    assert.deepEqual(slice(host), live, 'Re-read == live');
}

/** `extra`: more of the character's create payload (a `level`). The clock stands at June 3. */
export async function started(t, extra = {}) {
    t.mock.method(console, 'warn', () => {});
    const host = await clockHost(extra);
    t.after(() => host.close());
    await host.send('Hello.', reply('The road.', ['~ time June 3, 1200, 08:00 am']));
    return host;
}
