// The story window of a new person's fill-in: their reply and the message before it, further back only as far as they are named.
import test from 'node:test';
import assert from 'node:assert/strict';
import { fillTranscript, useTranscriptSource } from '../../modules/people/transcript/transcript.js';

const said = (user, mes) => ({ is_user: user, name: user ? 'Ari' : 'Narrator', mes });
const chat = [
    said(false, 'Rain on the road.'), said(true, 'I ride on.'), said(false, 'A farrier called Floris is said to work at the watch.'), said(true, 'We go there.'),
    said(false, 'The gate opens.'), said(true, 'I ask for the farrier.'), said(false, 'Floris Vann wipes her hands.'),
];
useTranscriptSource({ context: () => ({ chat, name1: 'Ari', name2: 'Narrator' }), scanDepth: () => 8 });
const first = text => text.split('\n')[0];

test('someone first named in the reply: that reply and the message before it', () => {
    chat[2].mes = 'The road bends.';
    assert.equal(fillTranscript(8, { names: ['Floris Vann'], reply: 6 }), 'Ari: I ask for the farrier.\nNarrator: Floris Vann wipes her hands.');
});

test('someone named earlier: from there on, never past the window', () => {
    chat[2].mes = 'A farrier called Floris is said to work at the watch.';
    assert.match(first(fillTranscript(8, { names: ['Floris Vann'], reply: 6 })), /called Floris/);
    assert.equal(first(fillTranscript(3, { names: ['Floris Vann'], reply: 6 })), 'Ari: I ask for the farrier.');
});

test('a later try keeps their own reply; a reply no longer in the window gives the whole window', () => {
    chat[2].mes = 'The road bends.';
    chat.push(said(true, 'I pay.'), said(false, 'Coins change hands.'));
    assert.equal(first(fillTranscript(8, { names: ['Floris Vann'], reply: 6 })), 'Ari: I ask for the farrier.');
    assert.equal(fillTranscript(2, { names: ['Floris Vann'], reply: 6 }), 'Ari: I pay.\nNarrator: Coins change hands.');
});
