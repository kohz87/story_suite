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

// (the owner's chat of 21 Dec: a long dialogue tag, one sentence, between two pieces of a whisper; rule mark `longTag`)
const WHISPER = 'She stirs in the sling. "Dark round the wood inside the keg," comes a thread-thin whisper against your throat, barely louder than breath through reeds yet formed in clear, halting words that raise the fine hairs along your neck. "Keep your blood-smell on me. The others will not find us then."';
const LONG = { long: true };

test('longTag: two pieces across a long one-sentence tag stand, whatever the marks at the join; an older reply reads them as before', () => {
    assert.equal(quoteStands('Dark round the wood inside the keg. Keep your blood-smell on me. ...', WHISPER, 'told', LONG), true, 'the owner\'s quote: a comma made a full stop');
    assert.equal(quoteStands('Dark round the wood inside the keg, keep your blood-smell on me.', WHISPER, 'told', LONG), true, 'the comma kept');
    assert.equal(quoteStands('Dark round the wood inside the keg keep your blood-smell on me', WHISPER, 'told', LONG), true, 'no marks at all');
    assert.equal(quoteStands('"Dark round the wood inside the keg!" "Keep your blood-smell on me."', WHISPER, 'told', LONG), true, 'marks added');
    assert.equal(quoteStands('Dark round the wood inside the keg. Keep your blood-smell on me. ...', WHISPER, 'told'), false, 'without the mark: a tag of 50 letters at most, as before');
    assert.equal(quoteStands(JOINED, REPLY, 'told', LONG), true, 'a short tag still stands');
});

test('longTag: still refused across narration, two speakers, or a tag over 200 letters', () => {
    const narration = '"Dark round the wood inside the keg," she breathes. The fire cracks and the wind turns. "Keep your blood-smell on me."';
    assert.equal(quoteStands('Dark round the wood inside the keg. Keep your blood-smell on me.', narration, 'told', LONG), false, 'a whole sentence of narration between');
    const speakers = '"Dark round the wood inside the keg," Ys whispers against your throat. Az stirs beside her in the warm dark of the sling, "Keep your blood-smell on me."';
    assert.equal(quoteStands('Dark round the wood inside the keg. Keep your blood-smell on me.', speakers, 'told', LONG), false, 'two speakers: a sentence stop inside the tag');
    const long = `"Dark round the wood inside the keg," comes a whisper ${'and on and on through the reeds '.repeat(9)}along your neck. "Keep your blood-smell on me."`;
    assert.equal(quoteStands('Dark round the wood inside the keg. Keep your blood-smell on me.', long, 'told', LONG), false, 'over 200 letters');
    const answers = '"Dark round the wood inside the keg," Ys whispers, and across the fire Brannock lifts his head from the pot and answers her in a low rough growl "Keep your blood-smell on me."';
    assert.equal(quoteStands('Dark round the wood inside the keg. Keep your blood-smell on me.', answers, 'told', LONG), false, 'two speakers: a second speech verb in a long tag');
    const enters = '"Dark round the wood inside the keg," said the priest, and then the door burst open as a soldier strode into the hall with his blade drawn and shouted over everyone "Keep your blood-smell on me."';
    assert.equal(quoteStands('Dark round the wood inside the keg. Keep your blood-smell on me.', enters, 'told', LONG), false, 'narration and a second speaker');
    const one = '"Dark round the wood inside the keg," Ys whispers against your throat, barely louder than breath through reeds yet formed in clear, halting words. "Keep your blood-smell on me."';
    assert.equal(quoteStands('Dark round the wood inside the keg. Keep your blood-smell on me.', one, 'told', LONG), true, 'one speech verb in a long tag stands');
    const noun = '"Dark round the wood inside the keg," Ys says against your throat in a low whisper, barely louder than breath through reeds yet formed in clear, halting words. "Keep your blood-smell on me."';
    assert.equal(quoteStands('Dark round the wood inside the keg. Keep your blood-smell on me.', noun, 'told', LONG), true, 'says in a whisper: a noun is no second verb');
    for (const [quote, reply] of [['I can\'t see once the light goes. Arn\'s boots are still well back.', REPLY], ['Nobody knows about the boat. I never wanted to tell.', '"Nobody knows about the boat," Tib says. Brannock shakes his head, "I never wanted to tell."']]) {
        assert.equal(quoteStands(quote, reply, 'told', LONG), false, quote);
    }
});
