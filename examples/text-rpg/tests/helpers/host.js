// A whole Story Block host (the testkit) with the Text RPG module registered through the public sdk shapes only.
import { createHost } from '../../../../testkit/index.js';
import { rng } from '../../../../core/commands/rng.js';
import { replyDice } from '../../src/dice/roll.js';
import { textRpgModule } from '../../src/module.js';
import { HAND } from '../../../../tests/modules/inventory/helpers/hand-over.js';

export const BUY = { str: 7, vit: 6, agi: 7, dex: 7, int: 6, wis: 6, cha: 6 };
export const SKILLS = [
    { name: 'Obscure', about: 'melts into shadow', stat: 'agi', type: 'movement', cost: { pool: 'sp', n: 2 } },
    { name: 'Lore', about: 'old stories', stat: 'int', type: 'utility' },
];

export const reply = (text, lines = []) => (lines.length ? `${text}\n<Changes>\n${lines.join('\n')}\n</Changes>` : text);
export const slice = host => host.head().domains.textRpg;
export const sent = (host, key) => host.st.promptLog.filter(entry => entry.key === key && entry.value).map(entry => entry.value);

/** `features`: the reader's feature choices (Text RPG is on unless told otherwise); `settings`: extra host settings (a tone). */
export async function newHost(features = {}, settings = {}) {
    let host = null;
    const sdk = { feature: id => host.sdk.feature(id), settings: id => host.sdk.settings(id), promptText: id => host.sdk.promptText(id), command: (...args) => host.sdk.command(...args), query: (...args) => host.sdk.query(...args) };
    host = await createHost({ modules: [textRpgModule(sdk), HAND], settings: { ...settings, features: { 'text-rpg.on': true, ...features } } });
    return host;
}

/** A host with Astra made through the command (`extra`: more of the create payload, a `level`). */
export async function withAstra(features, settings, extra = {}) {
    const host = await newHost(features, settings);
    const made = await host.sdk.command('textRpg.create', { name: 'Astra', stats: BUY, skills: SKILLS, ...extra });
    if (!made.ok) throw new Error(made.message);
    return host;
}

export const astraOf = host => Object.values(slice(host).members).find(member => member.pc);

/** The receipts the `? try` lines made, oldest first. */
export const tries = host => host.store.receipts().map(entry => entry.receipt).filter(receipt => receipt.type === 'capture.try');

/** The `{ list, floor }` of the latest dice step (what the next reply's lines and tail use). */
export const drawn = host => host.store.receipts().map(entry => entry.receipt).filter(receipt => receipt.type === 'textRpg.dice').at(-1)?.data ?? null;

/**
 * For the test `t`, makes the first die of each reply drawn from here on `face`. Command seeds are otherwise random, so a roll's band is too.
 * Every seed handed out is a different one: a repeated seed would repeat the ids a command makes from it.
 */
export function pinDie(t, face) {
    const real = globalThis.crypto.getRandomValues.bind(globalThis.crypto);
    let next = 0;
    t.mock.method(globalThis.crypto, 'getRandomValues', array => {
        if (!(array instanceof Uint32Array) || array.length !== 1) return real(array);
        // (the dice step draws its own seed from its command seed's first number: commands/dice.js)
        while (replyDice(Math.floor(rng(next)() * 4294967296) >>> 0)[0] !== face) next += 1;
        array[0] = next++;
        return array;
    });
}
