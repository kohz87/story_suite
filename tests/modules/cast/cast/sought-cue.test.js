// The sought gate: a seeking cue shortly before a word of the person's kind opens it; neither alone does.

import assert from 'node:assert/strict';
import test from 'node:test';
import { afterCues } from '../../../../modules/cast/cast/sought-parts/cue.js';
import { kindTouches } from '../../../../modules/cast/cast/sought.js';
import { readEntry } from '../../../../modules/cast/cast/entries.js';

const healer = readEntry({ pack: 'demo', packVersion: '1', id: 'wen', name: 'Wen Arrow', aliases: [], fields: { Calling: 'Healer' }, about: 'Wen mends the sick.' });
const touches = text => kindTouches(healer, text);

test('a cue then the calling fires, in any case and close variants', () => {
    for (const text of ['I am looking for a healer.', 'LOOK FOR the healer', 'We need a healer now', 'Who can heal? Anyone who is a healer', 'where can I find a healer?', 'Where would I find a healer?', 'We need healers', 'in search of a healer', 'Any healers nearby?', 'Who is the healer here?', 'I ask the innkeeper about a healer', 'We search the town for a healer', 'tell the runner to find captain Brask and the healer in the village', 'I need the healer', 'Help me find the healer', 'I ask the innkeeper for a healer', 'Do you know a healer?', 'Take me to the healer', 'Fetch a healer!', 'I require a healer', 'Where can I get a healer', "Where's the healer", 'Let us hire healers', 'searching for some healer', 'I want a healer', 'send for the healer', 'ask around for a healer', 'Is there a healer around?', 'Are there any healers here']) assert.equal(touches(text), true, text);
});

test('the calling alone does not fire', () => {
    for (const text of ['The healer walked past the well.', 'Healers are rare here.', 'I thank the healer.']) assert.equal(touches(text), false, text);
});

test('a cue alone does not fire', () => {
    for (const text of ['I am looking for my boots.', 'I need a drink', 'Who can say?', 'Where is the door?']) assert.equal(touches(text), false, text);
});

test('a calling too far from the cue, or in the next sentence, does not fire', () => {
    assert.equal(touches('I am looking for a quiet room, a hot meal, a long bath and a healer'), false);
    assert.equal(touches('I am looking around. The healer waits.'), false);
});

test('ordinary words that used to open the gate do not', () => {
    for (const text of ['The silver bell rings for years as we come north to listen to the clerk on the hunt, driven on.', 'Come and listen, the bell is silver.']) assert.equal(touches(text), false, text);
});

test('afterCues gives the words following each cue, to the end of the sentence', () => {
    assert.deepEqual(afterCues('Looking for a guide. Nothing here. Who can climb the north wall and also swim far away'), ['a guide', 'climb the north wall and']);
    assert.deepEqual(afterCues('no cue at all'), []);
});
