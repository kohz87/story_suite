// A chat with no usable start line, and a chat an earlier build saved, come out as the build before the start line (646fa9262) made them: requests, extension
// prompts, state, message texts, records and Problems (the names of rule marks added since and the state hashes aside). The fixture was recorded by running
// identity.helpers.js on that build.
// Re-recorded when checks became their own module (C1): with the two removed v1 rule marks, the director's `checks` state slice and its `? check` grammar line
// taken out of both builds' outputs, the two gave the same digests. The Problems digests were re-recorded when the "no change block" problem's text changed.
// identity.helpers.js on that build. The prompt, request and record hashes were made again when the `? loot` line went and the item line gained its
// `| desc:` sentence, and when it gained the containers, left-at-a-place and keepsake sentence (checked each time: with the old text
// put back, every hash matched). Again when the item line's gear words lost their stat words and the `~ you` line asked for outfit and look (bag drop 3;
// checked the same way, with a record's `mv` and `reply: true` left out of the hash).
// And for H22 (Bag v4): the item line's carriers, places and keepsakes sentence and the tail's `Carried (You, N of 30):` line before the wallet
// (only the request and prompt hashes; every changed string was diffed against the build before and differs only there); its rule mark
// `bagCarriers` is one of the names left out.
// And for the clothes wording (3 Dec, owner-approved): the outfit line and the Bag teaching's clothes sentence (request and prompt hashes; checked: with
// the old text put back every hash matched); its rule mark `giftOnGain` is one of the names left out.
// And for the gift wording (6 Dec, owner-approved: "to: Sai" gives one thing to a person; clothes and the rest go in their bag or Inventory): the request and prompt
// hashes of the new chats and of what a saved chat plays on (re-recorded by running identity.helpers.js; only those hashes changed; checked: with the old
// two sentences put back and the earlier fixture, every hash matched).
// And for the Director's header with the date on every reply (2 Jan): only the request and prompt hashes changed.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { GREETINGS, newChat, reopened } from './identity.helpers.js';

const before = JSON.parse(readFileSync(new URL('./fixtures/before-start-line.json', import.meta.url), 'utf8'));

for (const name of Object.keys(GREETINGS)) {
    test(`a new chat with no start line (${name} greeting) is what the build before made`, async () => {
        assert.deepEqual(await newChat(GREETINGS[name]), before.chats[name]);
    });
}

for (const [name, saved] of Object.entries(before.saved)) {
    test(`a chat saved by the build before (${name} greeting) loads and plays on as there; a line in it is never read, only hidden from what is sent`, async () => {
        const { chat, loaded, played } = saved;
        assert.deepEqual(await reopened(chat), { loaded, played });
    });
}
