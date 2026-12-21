// A `~ told` or `~ clue` quote: whole as NPC State reads quotes, or two spoken pieces joined across a short dialogue tag (modules/director/notebook/quote.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { quoteStands } from '../../../modules/director/notebook/quote.js';

// (the reply and the refused quote of the 21 Dec trial, step 22)
const REPLY = 'Somewhere past the second shed, Tib stops talking.\n\n"I can\'t see once the light goes," he says, hardly more than breath. "Past the fire there\'s nothing, it\'s just black." The strap tugs. "Don\'t tell Da."\n\nArn\'s boots are still well back.';
const JOINED = 'I can\'t see once the light goes. Past the fire there\'s nothing, it\'s just black.';

test('two spoken pieces joined across the dialogue tag stand; a whole quote and one with "..." stand as before', () => {
    assert.equal(quoteStands(JOINED, REPLY), true);
    assert.equal(quoteStands('“I can’t see once the light goes,” he says, hardly more than breath. “Past the fire', REPLY), true, 'the tag quoted too: whole');
    assert.equal(quoteStands('I can\'t see once ... it\'s just black', REPLY), true);
    assert.equal(quoteStands('Tib stops talking', REPLY), true);
    assert.equal(quoteStands('\'Past the fire,\' he says. \'There is nothing.\'', '\'Past the fire,\' he says. \'There is nothing.\''), true, 'single quote marks');
});

test('refused: a piece under eight letters, the pieces the wrong way round, too far apart, joined across narration with no quote mark, or not in the reply', () => {
    assert.equal(quoteStands('No. I can\'t see once the light goes.', '"No," he says. "I can\'t see once the light goes."'), false, '"No" is two letters');
    assert.equal(quoteStands('Past the fire there\'s nothing. I can\'t see once the light goes.', REPLY), false, 'the wrong way round');
    assert.equal(quoteStands('I can\'t see once the light goes. Arn\'s boots are still well back.', REPLY), false, 'a whole sentence and more between them');
    assert.equal(quoteStands('I can\'t see once the light goes. The strap tugs on.', '"I can\'t see once the light goes," he says. The strap tugs on.'), false, 'speech then narration: one quote mark between, not two');
    assert.equal(quoteStands('I can\'t see once the light goes. Tib\'s strap tugs on.', '"I can\'t see once the light goes," he says, and Arn\'s ox lows. Tib\'s strap tugs on.'), false, 'apostrophes inside words are no quote marks');
    assert.equal(quoteStands('Somewhere past the second shed. The strap tugs.', 'Somewhere past the second shed, Tib stops talking. The strap tugs.'), false, 'narration, no quote mark between');
    assert.equal(quoteStands('I can\'t see once the light goes. Past the river there is a boat.', REPLY), false);
    assert.equal(quoteStands('I keep it hidden from them all. She turns beneath the lamp.', '"I keep it hidden from them all," he says. "Yes." She turns beneath the lamp.'), false, 'speech, another quote, then narration');
    assert.equal(quoteStands('Nobody knows about the boat. I never wanted to tell.', '"Nobody knows about the boat," Tib says. Brannock shakes his head, "I never wanted to tell."'), false, 'two speakers');
    assert.equal(quoteStands(undefined, REPLY), false);
    assert.equal(quoteStands('', REPLY), false);
});
