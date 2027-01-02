// HISTKEEP: the host setting `keepRecentBlocks` (default on) keeps the narrator's own change block on the two newest replies of the
// reply's own prompt. Off, every prompt is what origin/main sent (fixture recorded there); on, only those two replies change and the
// chat's records and state are the same as main's at every step (swipe, swipe back, edited Re-read grown and shrunk, middle delete,
// rewind, reload, chat change).
// FU147 patched the fixture by script (not re-recorded) for two intended changes only: the item grammar line ends with the supplies sentence,
// and `Carried:` lists supplies first (the lamp).
// FU147b patched it by script again: the reworded supplies sentence (it names `kind: supply`), the lamp and bread on a `Supplies:` line of their own, and the state
// hashes the new `supplyKind` rule mark moves (with the mark left out, the old hashes still matched).
// ARS-ENGINE-FIX patched only the state hashes by script, the same way, for the new rule mark `packPlaceIds`.
// Patched the same way for the new rule mark `xpAimedFirst`.
// And for the new rule mark `hitWear`.
// And for the new rule mark `companionKnownLevel`.
// And for the new rule marks `foeBandsFine` and `downtimeXp`.
// And for the new rule marks `companionGear` and `companionMatch`.
// And for the new rule mark `ageAnchor`.
// And for the new rule marks `prologueStart` and `youBody` (state hashes; the `~ you` grammar line also gained its two body and age clauses).
// And for the new rule mark `foeSteps` (state hashes only).
// And for the new rule mark `twinBirthdays` (state hashes only).
// And for the new rule mark `stubKnows` (state hashes only).
// And for the new rule marks `skillsPass` and `formKeepsWear` (state hashes only).
// And for the new rule mark `npcCondition` (state hashes only).
// And for the new rule mark `normalWord` (state hashes only).
// And for the new rule mark `rollChain` (state hashes only).
// And for the new rule mark `cartLoad` (state hashes only).
// And for the new rule mark `npcFirst` (state hashes only).
// And for the new rule mark `lookBodyless` (state hashes only).
// And for the new rule mark `keepsBody` (state hashes only).
// And for the new rule mark `itemLots` (state hashes only).
// And for the new rule marks `helpSteady` and `noBackfire` (state hashes only).
// And for the new rule marks `rollTeaches`, `killPractice`, `unreachedFrees`, `abilityRenamed` and `placeAbout` (state hashes only), and the place line's `about:` words (owner-approved 13 Dec).
// And for the new rule mark `youngLooks` (state hashes only).
// And for the new rule mark `prologueNews` (state hashes only).
// And for the new rule marks `lookRoom` and `npcRoom` (state hashes only), and the `~ you` line's 120 characters for the outfit and the look (owner-approved 14 Dec).
// Patched by script for the camp sentence's two moving-out sentences of 16 Dec only (owner-approved; prompts only, no state hash moved).
// C1 patched the state hashes for the two removed v1 rule marks (`checks`, `diceInOrder`) only (with the marks put back, the old hashes matched).
// B3 (bag drop 3) patched it by script for its intended changes only: the item line's gear words and the `~ you` line's outfit and look.
// B1 (bag drop 1) patched the fixture by script (not re-recorded) for its intended changes only: the `? loot` grammar line is gone, the item grammar
// line ends with the description sentence, and the new rule mark `itemLenient` moves the state hashes.
// B2 (bag drop 2) patched it by script the same way for one intended change only: the item grammar line ends with the containers,
// left-at-a-place and keepsake sentence.
// H22 (Bag v4) rewrote it by script for its intended changes only: the item grammar line's carriers, places and keepsakes sentence, the tail's
// `Carried (You, N of 30):` line before the wallet, and the state hashes the new rule mark `bagCarriers` moves (with the mark left out, every
// old hash matched; every text matched).
// And for the new rule mark `skillReword` (state hashes only; without the mark every old hash matched).
// And for `oneMount` and the item line's mount sentence of 14 Dec (one + mount line, no item; without the mark every old hash matched, every other text too).
// And for the new rule mark `itemHead` of 15 Dec (state hashes only, by script; every other field matched).
// And for the new rule mark `mountOwners` of 15 Dec (state hashes only, by script; every other field matched).
// And for the new rule mark `npcRole` of 17 Dec (state hashes only, by script; with the mark left out every old hash matched).
// And for the new rule mark `giveMany` of 18 Dec (state hashes only, by script; every other field matched).
// And for the rule mark `wornLine` of 21 Dec (state hashes only) and the first reply's "Carried: nothing listed yet. Write + item …" (the one prompt line that has it), by script.
// And for the new rule mark `sharedTraining` of 20 Dec (state hashes only, by script; every other field matched).
// And for the new rule mark `oneSkill` of 20 Dec (state hashes only, by script; every other field matched).
// And for the new rule mark `itemSibling` of 21 Dec (state hashes only, by script; every other field matched).
// And for the new rule mark `learnedIds` of 21 Dec (state hashes only, by script; with the mark left out every old hash matched, every other field too).
// And for the new rule mark `itemWeight` of 21 Dec (state hashes only, by script; every other field matched).
// And the item grammar's weight sentence of 21 Dec ("For something new and not small, add its weight: …"), patched by script after the desc sentence.
// And its rewording of 21 Dec ("…add the weight of one: …; not animals or carts."), patched by script in place.
// And the item teaching of 21 Dec that counts what is used up by its pieces, with the coin, desc, gift, arrows, camp and tidy words trimmed to make room, patched by script in place.
// And its fix round of 21 Dec (restock with ~, what one piece gives; the gift and arrows words back as before, the supply, desc and coin words trimmed instead), patched by script in place.
// And its second fix round of 21 Dec (restock a listed one with ~, the supply's grain example shortened to make room), patched by script in place.
// And for the new rule mark `longTag` of 21 Dec (state hashes only, by script; every other field matched).
// And for the new rule mark `rankTasks` of 21 Dec (state hashes only, by script; with the mark left out every old hash matched, every other field too).
// And for the new rule mark `skillRoom` of 22 Dec (state hashes only, by script; with the mark left out every old hash matched, every other field too).
// And for the new rule mark `trainMonths` of 22 Dec (state hashes only, by script; with the mark left out every old hash matched, every other field too).
// And for the new rule mark `placeAt` of 22 Dec (state hashes, by script; with the mark left out every old hash matched, every other field too), then the place line's `at:` words, by script in place.
// And for the new rule mark `bankPace` of 22 Dec (state hashes only, by script; with the mark left out every old hash matched, every other field too).
// And for the new rule mark `mountTold` of 23 Dec (state hashes, by script; with the mark left out every old hash matched), then the mount line's name:, desc: and age: words, by script in place.
// And for the new rule mark `absentGift` of 23 Dec (state hashes only, by script; with the mark left out every old hash matched, every other field too).
// And for the new rule mark `mountPlace` of 23 Dec (state hashes, by script; with the mark left out every old hash matched), then the mount line's words for `where:` and `condition:`, by script in place.
// And for the new rule mark `mountWhole` of 23 Dec (state hashes only, by script; with the mark left out every old hash matched, every other field too).
// And for the new rule mark `mountTown` of 23 Dec (state hashes, by script; with the mark left out every old hash matched), then the tidy teaching's `left at: Town / Loft`, by script in place.
// And for the new rule mark `townLoad` of 23 Dec (state hashes only, by script; with the mark left out every old hash matched, every other field too).
// And for the new rule mark `itemWhole` of 23 Dec (state hashes only, by script; with the mark left out every old hash matched, every other field too).
// And for the new rule mark `placeFell` of 24 Dec (state hashes only, by script; with the mark left out every old hash matched, every other field too).
// And for the new rule mark `yearsOld` of 24 Dec (state hashes only, by script; with the mark left out every old hash matched, every other field too).
// And for the new rule mark `descLong` of 24 Dec (state hashes only, by script; with the mark left out every old hash matched, every other field too).
// And for the new rule marks `bodyKept` and `mountRoom` of 25 Dec (state hashes only, by script; with the marks left out every old hash matched, every other field too).
// And for the new rule marks `dayRest`, `stubFills`, `gateBands`, `moodMoves` `mountNoNpc`, `mountYou`, `townRegion`, `inNone`, `spotName`, `mountStowed`, `mountAlong`, `bagMoves`, `repeatRest`, `moodWords`, `loadApart`, `theirPurse`, `mapWords`, `downLoose`, `tripWith`, `downNote`, `lateStart`, `mapTells`, `descNew`, `fineWays`, `theName` and `packMeet` of 28 Dec to 2 Jan (state hashes only, by script; with the marks left out every old hash matched, every other field too).
// And the place line's words on telling a place from a near town, not the last stop (owner-approved 29 Dec).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHost } from '../../testkit/index.js';
import { withAssist } from '../../core/capture.js';
import { keepBlocks, KEEP_REPLIES } from '../../core/turn/keep-blocks.js';
import { seedCrypto } from '../suite/qa/helpers/seeded.js';
import { compact, runScript, said } from './keep-blocks.helpers.js';

// (3 Dec, by script: the outfit line and the Bag teaching's clothes sentence the owner approved, and the state hashes the new giftOnGain mark gives)
// (6 Dec, by script: the Bag teaching's gift sentences the owner approved: "to: Sai" gives one thing to a person; clothes and the rest go in their bag or Inventory)
// The owner's items sentence of 3 Dec ("When someone hands, lends or sells …") and the camp sentence of 4 Dec ("When you make camp …") were patched into the
// fixture by script after the item grammar's Bag sentence.
const MAIN = JSON.parse(readFileSync(new URL('./fixtures/keep-blocks-main.json', import.meta.url), 'utf8'));
const seeded = async keep => { const restore = seedCrypto(42); try { return await runScript(keep); } finally { restore(); } };
const replies = step => step.prompt.filter(line => line.startsWith('assistant:')).map(line => line.slice('assistant:'.length));
const stepOf = (steps, name) => steps.find(step => step.name === name);

test('off (stored false): every step sends what origin/main sent and keeps the same records and state', async () => {
    assert.deepEqual(compact(await seeded(false)), MAIN);
});

test('default (not stored): on', async () => {
    assert.deepEqual(compact(await seeded(null)), compact(await seeded(true)));
    assert.notDeepEqual(compact(await seeded(null)), MAIN, 'the default is not main\'s prompts');
});

test('on: the two newest replies keep the narrator\'s own block, older ones lose it; records and state are main\'s at every step', async () => {
    assert.equal(KEEP_REPLIES, 2);
    const on = compact(await seeded(true));
    assert.deepEqual(on.map(step => [step.name, step.stateHash, step.text]), MAIN.map(step => [step.name, step.stateHash, step.text]), 'replay == live: only prompts differ');
    assert.deepEqual(replies(stepOf(on, 'four')).slice(-3), ['You buy bread.', 'You walk on.', 'A lamp lies here.\n\n<Changes>\n+ item Lamp\n</Changes>'], 'a miss counts as one of the two');
    assert.deepEqual(replies(stepOf(on, 'swipe')).slice(-2), ['You buy bread.\n\n<Changes>\n+ item Bread\n</Changes>', 'You walk on.'], 'the reply being swiped is not in its own prompt');
    assert.deepEqual(replies(stepOf(on, 'grown')).slice(-1), ['You take it and a cup.\n\n<Changes>\n+ item Coin\n+ item Cup\n</Changes>'], 'an edited Re-read (grown) shows its new block');
    assert.deepEqual(replies(stepOf(on, 'shrunk')).slice(-2), ['You take it and a cup.\n\n<Changes>\n+ item Coin\n+ item Cup\n</Changes>', 'You go on, empty-handed.'], 'an edited Re-read (emptied) shows none');
    assert.deepEqual(replies(stepOf(on, 'middle delete')).slice(-2), ['You go on, empty-handed.', 'You stop.\n\n<Changes>\n+ item Stone\n</Changes>']);
    assert.deepEqual(replies(stepOf(on, 'reload')).slice(-2), ['You stop.\n\n<Changes>\n+ item Stone\n</Changes>', 'You rest.\n\n<Changes>\n+ item Blanket\n</Changes>'], 'a reload keeps the same two');
    assert.deepEqual(replies(stepOf(on, 'other chat')), ['The story begins.'], 'another chat has none of this chat\'s blocks');
    for (const step of on.filter(item => item.prompt)) {
        const older = replies(step).slice(0, -KEEP_REPLIES);
        assert.ok(older.every(text => !text.includes('<Changes>') && !text.includes('STORY_SUITE_V2')), `${step.name}: older replies stay stripped`);
        assert.ok(replies(step).every(text => !text.includes('STORY_SUITE_V2')), `${step.name}: never the hidden comment`);
    }
});

test('on: only the narrator\'s own lines come back: no repair or assist lines, no echo section, nothing from a block it was cut off in', () => {
    const own = 'Story one.\n\n<!-- STORY_SUITE_V2\n<Changes>\n+ item Rope\n</Changes>\n<Changes-echo>\n+ item Rope\n</Changes-echo>\n-->';
    const repaired = withAssist('Story two.', ['+ item Lamp'], { repair: true });
    const cut = 'Story three.\n\n<!-- STORY_SUITE_V2 open\n<Changes>\n+ item Bre\n</Changes>\n-->';
    const strip = text => String(text).replace(/\s*<!--[\s\S]*?-->/g, '');
    for (const [text, want] of [[own, 'Story one.\n\n<Changes>\n+ item Rope\n</Changes>'], [repaired, 'Story two.'], [cut, 'Story three.']]) {
        const chat = [{ role: 'assistant', content: strip(text) }];
        keepBlocks(chat, [text], strip);
        assert.equal(chat[0].content, want);
    }
    // A list of parts: the block goes after the last text part.
    const parts = [{ type: 'text', text: own }, { type: 'image_url', image_url: { url: 'x' } }];
    const chat = [{ role: 'assistant', content: parts.map(part => (part.text ? { ...part, text: strip(part.text) } : part)) }];
    const added = keepBlocks(chat, [parts], content => content.map(part => (part.text ? { ...part, text: strip(part.text) } : part)));
    assert.equal(chat[0].content[0].text, 'Story one.\n\n<Changes>\n+ item Rope\n</Changes>');
    assert.equal(added, '\n\n<Changes>\n+ item Rope\n</Changes>'.length);
});

test('on: a quiet prompt gets no block; a Continue leaves the reply it continues as it is and keeps the two before it', async () => {
    const host = await createHost({ settings: { core: { keepRecentBlocks: true } } });
    try {
        await host.send('One.', said('Reply one.', ['+ item Rope']));
        await host.send('Two.', said('Reply two.', ['+ item Lamp']));
        const quiet = await host.quiet('summary');
        assert.ok(!JSON.stringify(quiet.request).includes('<Changes>\\n+ item'), 'a quiet prompt has none');
        await host.send('Three.', 'Half a reply');
        const { request } = await host.cont(said(' and the rest.', ['+ item Map']));
        const texts = request.chat.filter(m => m.role === 'assistant').map(m => m.content);
        assert.deepEqual(texts.slice(-3), ['Reply one.\n\n<Changes>\n+ item Rope\n</Changes>', 'Reply two.\n\n<Changes>\n+ item Lamp\n</Changes>', 'Half a reply']);
    } finally { host.close(); }
});

test('on: the echo guard inside one reply holds: a line written in the story and listed in the block is read once and shown once', async () => {
    for (const keep of [false, true]) {
        const host = await createHost({ settings: { core: { keepRecentBlocks: keep } } });
        try {
            await host.send('Look.', 'You find a rope.\n\n+ item Rope\n\n<Changes>\n+ item Rope\n</Changes>');
            const { request } = await host.send('Go.', 'You go.');
            const stack = Object.values(host.head().domains.inventory.stacks);
            assert.deepEqual(stack.map(item => [item.def, item.qty]), [['story/rope', 1]], `keep ${keep}: one rope`);
            const last = request.chat.filter(m => m.role === 'assistant').at(-1).content;
            assert.equal(last, keep ? 'You find a rope.\n\n<Changes>\n+ item Rope\n</Changes>' : 'You find a rope.');
        } finally { host.close(); }
    }
});
