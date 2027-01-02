// With no interaction kind registered, the prompt, chat metadata, receipts and guard mark are byte-identical to what main
// produced before interactions existed. The fixture was written by running this same scenario on origin/main (WRITE_NO_KIND=1).
// FU147 patched the fixture by script (not re-recorded) for one intended change only: the item grammar line ends with the supplies sentence.
// 3 Dec (owner-approved clothes wording) patched the fixture by script: the outfit line, the Bag teaching's clothes sentence and the giftOnGain rule mark.
// ARS-ENGINE-FIX patched the fixture by script (not re-recorded) for one intended change only: the new rule mark packPlaceIds in each record's sorted rule list.
// Patched by script (not re-recorded) the same way for the new rule mark `ageAnchor` in each record's sorted rule list.
// And for the new rule mark `twinBirthdays`.
// And for the new rule mark `stubKnows`.
// C1 patched it for the two removed v1 rule marks (`checks`, `diceInOrder`) only.
// B3 (bag drop 3) patched it by script for its intended changes only: the item line's gear words and the `~ you` line's outfit and look.
// B1 (bag drop 1) patched the fixture by script (not re-recorded) for its intended changes only: the `? loot` grammar line is gone, the item grammar
// line ends with the description sentence, and the new rule mark `itemLenient` is in each record's sorted rule list.
// B2 (bag drop 2) patched it by script the same way for one intended change only: the item grammar line ends with the containers,
// left-at-a-place and keepsake sentence.
// H22 (Bag v4) rewrote it (WRITE_NO_KIND=1) for its intended changes only, each checked in the diff: the item grammar line's carriers, places
// and keepsakes sentence, the tail's `Carried (You, N of 30):` line before the wallet, and the new rule mark `bagCarriers` in the rule lists.
// And for the rule mark `oneMount` and the item line's mount sentence of 14 Dec only, checked in the diff.
// And for the rule mark `itemHead` of 15 Dec only (two lines of the mark list), checked in the diff.
// And for the rule mark `mountOwners` of 15 Dec only (two lines of the mark list), checked in the diff.
// And for the camp sentence's two moving-out sentences of 16 Dec only (owner-approved), checked in the diff.
// And for the rule mark `npcRole` of 17 Dec only (two lines of the mark list), checked in the diff.
// And for the rule mark `giveMany` of 18 Dec only (two lines of the mark list), checked in the diff.
// And for the rule mark `wornLine` of 21 Dec (two lines of the mark list) and the first reply's "Carried: nothing listed yet. Write + item …" (two lines), checked in the diff.
// And for the rule mark `sharedTraining` of 20 Dec only (two lines of the mark list), checked in the diff.
// And for the rule mark `oneSkill` of 20 Dec only (two lines of the mark list), checked in the diff.
// And for the rule mark `itemSibling` of 21 Dec only (two lines of the mark list), checked in the diff.
// And for the rule mark `learnedIds` of 21 Dec only (two lines of the mark list), checked in the diff.
// And for the rule mark `itemWeight` of 21 Dec only (two lines of the mark list), checked in the diff.
// And the item grammar's weight sentence of 21 Dec ("For something new and not small, add its weight: …"), patched by script after the desc sentence.
// And its rewording of 21 Dec ("…add the weight of one: …; not animals or carts."), patched by script in place.
// And for the rule mark `longTag` of 21 Dec only (two lines of the mark list), checked in the diff.
// And for the rule mark `rankTasks` of 21 Dec only (two lines of the mark list), checked in the diff.
// And the item teaching of 21 Dec that counts what is used up by its pieces, with the coin, desc, gift, arrows, camp and tidy words trimmed to make room, patched by script in place.
// And its fix round of 21 Dec (restock with ~, what one piece gives; the gift and arrows words back as before, the supply, desc and coin words trimmed instead), patched by script in place.
// And its second fix round of 21 Dec (restock a listed one with ~, the supply's grain example shortened to make room), patched by script in place.
// And for the rule mark `skillRoom` of 22 Dec only (two lines of the mark list), checked in the diff.
// And for the rule mark `trainMonths` of 22 Dec only (two lines of the mark list), checked in the diff.
// And for the rule mark `placeAt` of 22 Dec (two lines of the mark list) and the place line's `at:` words, by script in place, checked in the diff.
// And for the rule mark `bankPace` of 22 Dec only (two lines of the mark list), by script, checked in the diff.
// And for the rule mark `mountTold` of 23 Dec (two lines of the mark list) and the mount line's name:, desc: and age: words, by script in place, checked in the diff.
// And for the rule mark `absentGift` of 23 Dec only (two lines of the mark list), by script, checked in the diff.
// And for the rule mark `mountPlace` of 23 Dec (two lines of the mark list) and the mount line's words for `where:` and `condition:`, by script in place, checked in the diff.
// And for the rule mark `mountWhole` of 23 Dec only (two lines of the mark list), by script, checked in the diff.
// And for the rule mark `mountTown` of 23 Dec (two lines of the mark list) and the tidy teaching's `left at: Town / Loft`, by script in place, checked in the diff.
// And for the rule mark `townLoad` of 23 Dec (two lines of the mark list), by script in place.
// And for the rule mark `itemWhole` of 23 Dec (two lines of the mark list), by script in place.
// And for the rule mark `placeFell` of 24 Dec (two lines of the mark list), by script in place.
// And for the rule mark `yearsOld` of 24 Dec (two lines of the mark list), by script in place.
// And for the rule mark `descLong` of 24 Dec (two lines of the mark list), by script in place.
// And for the rule marks `bodyKept` and `mountRoom` of 25 Dec (four lines of the mark list), by script in place.
// And for the rule marks `dayRest`, `stubFills`, `gateBands`, `moodMoves` `mountNoNpc`, `mountYou`, `townRegion`, `inNone`, `spotName`, `mountStowed`, `mountAlong`, `bagMoves`, `repeatRest`, `moodWords`, `loadApart`, `theirPurse`, `mapWords`, `downLoose`, `tripWith`, `downNote`, `lateStart`, `mapTells`, `descNew`, `fineWays`, `theName` and `packMeet` of 28 Dec to 2 Jan (forty-six lines of the mark list), by script in place.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { createHost } from '../../testkit/index.js';
import { STATIC_KEY, TAIL_KEY } from '../../core/turn.js';
import { createGuards } from '../../core/commands/guards.js';

const FIXTURE = new URL('./fixtures/no-kind-identity.json', import.meta.url);
const reply = (text, lines) => `${text}\n\n<Changes>\n${lines.join('\n')}\n</Changes>`;

// Ids are random: fix the sources so two runs of the same code write the same bytes.
function fixIds(t) {
    let seed = 7, n = 0;
    t.mock.method(Math, 'random', () => { seed = (seed * 48271) % 2147483647; return seed / 2147483647; });
    t.mock.method(globalThis.crypto, 'getRandomValues', bytes => { for (let i = 0; i < bytes.length; i += 1) bytes[i] = Math.floor(Math.random() * 256); return bytes; });
    t.mock.method(globalThis.crypto, 'randomUUID', () => `00000000-0000-4000-8000-${String(n++).padStart(12, '0')}`);
}

async function scenario() {
    const host = await createHost();
    const out = {};
    try {
        const first = await host.send('I look around.', reply('A rope hangs here.', ['+ item Rope', '~ place Harbour']));
        out.prompt = { static: host.st.prompt(STATIC_KEY), tail: host.st.prompt(TAIL_KEY), request: first.request };
        await host.send('I take it.', reply('You take it.', ['+ item Coin']));
        await host.swipe(reply('You take it, slowly.', ['+ item Lamp']));
        // A third reply, a middle delete, a rewind and a swipe flip: the head-move reconcile and the hooks run on each and touch nothing.
        await host.send('I look again.', reply('A map.', ['+ item Map']));
        await host.st.deleteMessage(2);
        const last = host.store.receipts().at(-1);
        await host.sdk.rewind({ index: last.index, beforeRev: last.receipt.rev });
        await host.st.swipeTo(host.ctx.chat.length - 1, 0);
        await host.turn.onChatChanged();
        out.prompts = host.st.promptLog;
        out.metadata = host.ctx.chatMetadata;
        out.records = host.ctx.chat.map(message => message.extra?.storySuite ?? null);
        out.state = host.head();
        // The checkpoint trust mark (what main computes for this host): no `;kinds:` suffix while no module registers a kind.
        out.guardMark = createGuards({ registry: host.registry, findQuery: () => null }).guardMark();
    } finally { host.close(); }
    // (a record's own `mv` and `reply: true`, written since gear is always on, are left out)
    return JSON.parse(JSON.stringify(out, (key, item) => (key === 'mv' || (key === 'reply' && item === true) ? undefined : item)));
}

test('no kind registered: prompt, chat metadata, receipts and guard mark equal main\'s recorded output', async t => {
    fixIds(t);
    const got = await scenario();
    if (process.env.WRITE_NO_KIND === '1') { writeFileSync(FIXTURE, `${JSON.stringify(got, null, 1)}\n`); return; }
    const want = JSON.parse(readFileSync(FIXTURE, 'utf8'));
    assert.ok(want.metadata && typeof want.metadata === 'object', 'the fixture records chat metadata');
    assert.ok(Array.isArray(want.prompts) && want.prompts.length > 0, 'the fixture records every extension-prompt write');
    assert.ok(got.metadata && typeof got.metadata === 'object', 'chat metadata is present');
    assert.deepEqual(got.prompt, want.prompt, 'the prompt');
    assert.deepEqual(got.prompts, want.prompts, 'every extension-prompt write (static and tail text)');
    assert.deepEqual(got.metadata, want.metadata, 'chat metadata');
    assert.deepEqual(got.records, want.records, 'receipts and the guard mark on each reply');
    assert.deepEqual(got.state, want.state, 'the state');
    assert.equal(typeof want.guardMark, 'string', 'the fixture records the guard mark');
    // The core registers no kind: the mark is main's byte for byte.
    assert.equal(got.guardMark, want.guardMark, 'the guard mark, byte for byte');
    assert.ok(!JSON.stringify(got).includes('interaction'), 'no interaction key appears anywhere');
});
