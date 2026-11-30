// Every Story Suite reader that makes model text (or matches names) from chat messages, given a chat whose greeting still holds a start line, bare or as a
// comment: none of what they answer holds it.
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { startlessText, stripStartLine } from '../../../../core/capture.js';
import { hideStartLines } from '../../../../core/turn/start-hide.js';
import { recentStory as plannerStory } from '../../../../modules/arc/controller.js';
import { recentStory as castStory, soughtTexts } from '../../../../modules/cast/cast/hooks-parts/text.js';
import { tail as namesTail } from '../../../../modules/cast/names/index-parts/tail.js';
import { storyTextsForAdmission } from '../../../../modules/people/calls/scan-context-parts/admission.js';
import { currentExchangeBodies, currentExchangeProse, currentExchangeTranscript } from '../../../../modules/people/transcript/transcript-parts/exchange-text.js';
import { recentTranscript } from '../../../../modules/people/transcript/transcript-parts/recent.js';
import { cleanMessage } from '../../../../modules/people/transcript/transcript-parts/shared-clean.js';
import { skippedExchangesWindow } from '../../../../modules/people/transcript/transcript-parts/skipped.js';
import { useTranscriptSource } from '../../../../modules/people/transcript/transcript-parts/source.js';

const BARE = '~ start 599-10-01 07:00 | place: Hulkrow';
const narrator = mes => ({ name: 'Narrator', is_user: false, is_system: false, mes });
const reader = mes => ({ name: 'You', is_user: true, is_system: false, mes });

for (const [form, line] of [['bare', BARE], ['comment', `<!-- ${BARE} -->`]]) {
    test(`the ${form} line in message 0 is in nothing a reader answers`, () => {
        const greeting = narrator(`${line}\nMorning comes with tar on the air.`);
        for (const chat of [[greeting], [greeting, reader('I look around.')]]) {
            useTranscriptSource({ context: () => ({ chat, name1: 'You', name2: 'Narrator' }), scanDepth: () => 6 });
            const said = [
                plannerStory(chat, 6), castStory(chat), soughtTexts(chat), cleanMessage(greeting), recentTranscript(6), currentExchangeTranscript(0), currentExchangeBodies(0), currentExchangeProse(0),
                storyTextsForAdmission(chat), skippedExchangesWindow(0), startlessText(greeting, chat),
            ];
            const text = JSON.stringify(said);
            assert.match(text, /tar on the air/);
            assert.doesNotMatch(text, /~\s*start|599-10-01|Hulkrow/i);
        }
    });
}

test('the names profiles are not matched on a name only the start line holds', () => {
    const chat = [narrator(`${BARE}\nMorning.`)];
    const view = { state: { domains: { names: { people: { a: { name: 'Hulkrow', profile: { role: 'docker' } } } } } }, story: { chat: () => chat }, chat: { length: 1 }, query: () => [], settings: () => ({}), feature: () => true };
    assert.doesNotMatch(JSON.stringify(namesTail(view)), /docker/);
});

test('a bare line goes only from message 0, and only when that is the story\'s; the prompt form takes it from a joined prompt', () => {
    const later = narrator(`${BARE}\nProse.`), first = narrator(`${BARE}\nMorning.`);
    assert.equal(startlessText(later, [first, later]), later.mes);
    const own = reader(`${BARE}\nMine.`);
    assert.equal(startlessText(own, [own]), own.mes);
    assert.equal(hideStartLines(`System text\nNarrator: ${BARE}\nMorning.\nYou: hi`, [first]), 'System text\nNarrator: Morning.\nYou: hi');
    // The line's words go wherever they stand: an instruct suffix or a comment may follow them on the same line.
    assert.equal(hideStartLines(`You: ${BARE} is what I typed`, [first]), 'You: is what I typed');
    for (const suffix of ['<|im_end|>', '</s>', '[/INST]', ' <!-- x -->']) {
        assert.equal(hideStartLines(`Narrator: ${BARE}${suffix}\nYou: hi`, [first]), `Narrator: ${suffix.trimStart()}\nYou: hi`, suffix);
    }
    assert.equal(hideStartLines(`Narrator: <!-- ${BARE}\nMorning.\ngate --> well`, [first]), 'Narrator: \nMorning.\ngate --> well');
    assert.equal(hideStartLines(`${BARE}\nProse.`, [own]), `${BARE}\nProse.`);
    for (const header of ['~ Start of Chapter One ~', '~ Start of Chapter 1 ~', '~ start of the 2nd act']) {
        const own = narrator(`${header}\nProse.`);
        assert.equal(startlessText(own, [own]), own.mes, header);
        assert.equal(hideStartLines(`Narrator: ${own.mes}`, [own]), `Narrator: ${own.mes}`, header);
    }
});
