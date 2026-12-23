// Chats written by hand for the random chats' rules (helpers/random/run.js): cases a few seeds seldom draw, each played with every rule checked after every step.
import test from 'node:test';
import assert from 'node:assert/strict';
import { runChat } from './helpers/random/run.js';

const line = (op, kind, name, ...labels) => ({ op, kind, name, text: '', labels });
const reply = (...lines) => ({ do: 'reply', lines });
const EDIT = (pick, ...lines) => ({ do: 'editReply', pick, lines });
const REREAD = pick => ({ do: 'reread', pick });
const CHATS = {
    'part of a pile put down, then taken up again': [reply(line('+', 'item', 'Rope', ['qty', 5])), reply(line('-', 'item', 'Rope', ['qty', 2], ['left at', 'Weir'])), REREAD(0.99), reply(line('~', 'place', 'Weir')), reply(line('+', 'item', 'Rope', ['qty', 2], ['from', 'Weir'])), REREAD(0.5)],
    'a thing loaded on a horse put down': [reply(line('+', 'item', 'Brown mare', ['mount', ''])), reply(line('+', 'item', 'Tent', ['on', 'Brown mare'])), reply(line('-', 'item', 'Tent', ['left at', 'Weir'])), REREAD(0.99), { do: 'rebuild' }],
    'gained and put down in one reply, read again with another after it': [reply(), reply(line('+', 'item', 'Lamp'), line('+', 'item', 'Rope'), line('-', 'item', 'Rope', ['left at', 'Weir'])), reply(line('+', 'coin', '3')), REREAD(0.5), { do: 'reload' }],
    'a place edited out of its reply, the story gone on': [reply(), reply(line('~', 'place', 'Stone Ring')), reply(line('~', 'place', 'Weir')), reply(), EDIT(0, line('+', 'coin', '3')), REREAD(0.4), { do: 'reload' }, reply(line('~', 'place', 'Stone Ring')), reply()],
    'a place edited out of its reply while a thing lies there': [reply(line('+', 'item', 'Rope')), reply(line('~', 'place', 'Stone Ring')), reply(line('-', 'item', 'Rope', ['left at', 'Stone Ring'])), reply(line('~', 'place', 'Weir')), EDIT(0, line('+', 'coin', '3')), { do: 'rebuild' }],
    'a reply edited that still goes to a spot by its own name alone': [reply(line('~', 'place', 'Sails')), reply(line('~', 'place', 'Deep Cave', ['kind', 'building'])), reply(line('~', 'place', 'Sails / Loft')), { ...EDIT(0.4), keep: true }],
    'a spot edited out of its reply that a quest names by its own name alone': [reply(line('~', 'place', 'Sails')), reply(line('~', 'place', 'Deep Cave', ['kind', 'building'])), reply({ ...line('+', 'quest', 'Old stones'), text: 'look in Deep Cave' }), reply(line('~', 'place', 'Weir')), EDIT(0.4, line('+', 'coin', '3')), { do: 'reload' }],
    'a pile given to someone who is there': [reply(line('+', 'item', 'Rope', ['qty', 5])), reply(line('-', 'item', 'Rope', ['qty', 2], ['to', 'Joost']), line('+', 'present', 'Joost')), REREAD(0.99), reply(line('-', 'item', 'Rope', ['qty', 2], ['to', 'Joost'])), { do: 'reload' }],
    'a pile given to someone who is not there': [reply(line('+', 'item', 'Rope', ['qty', 5])), reply(line('-', 'item', 'Rope', ['qty', 3], ['to', 'Joost'])), REREAD(0.99), { do: 'rebuild' }],
};
// The chats a line of which is refused on purpose, with how many.
const REFUSED = { 'a pile given to someone who is not there': 1 };

for (const [title, steps] of Object.entries(CHATS)) {
    test(title, async () => {
        const { failure, stats } = await runChat(steps, { seed: 3, reloadEvery: 2 });
        assert.equal(failure, null, failure && `${failure.rule}: ${failure.message} (step ${failure.step})`);
        assert.equal(stats.idle, 0);
        assert.equal(stats.refusedLines, REFUSED[title] ?? 0, 'every other line was used');
    });
}
