// stripStartLine: only `~ start` comments (and, in message 0, bare `~ start` lines) go; every other comment and all the story text stay as written.
import test from 'node:test';
import assert from 'node:assert/strict';
import { stripBlock, stripStartLine } from '../../core/capture.js';

test('the comment form goes with its line, and no blank line is left at the top', () => {
    const body = 'Morning at the desk.\n\n"Business?"';
    for (const gap of ['\n', '\n\n', '\r\n\r\n', '\n  \n\n']) assert.equal(stripStartLine(`<!-- ~ start CY 599-10-01 07:00 | place: A / B -->${gap}${body}`), body, JSON.stringify(gap));
    assert.equal(stripStartLine('  <!--~START 1-1-1-->  \nHi', { first: true }), 'Hi');
    assert.equal(stripStartLine('<!-- ~ start 1-1-1 -->'), '');
});

test('a bare line goes only in message 0', () => {
    const text = '~ start 599-10-01 | place: Hulkrow\n\nMorning.';
    assert.equal(stripStartLine(text, { first: true }), 'Morning.');
    assert.equal(stripStartLine(text), text);
});

test('every start line goes, in the middle and at the end too', () => {
    assert.equal(stripStartLine('One.\n<!-- ~ start 1-1-1 -->\nTwo.\n~ start 2-2-2', { first: true }), 'One.\nTwo.');
    assert.equal(stripStartLine('<!-- ~ start 1-1-1 -->\n<!-- ~ start 2-2-2 -->\n\nHi'), 'Hi');
    assert.equal(stripStartLine('Hi.\n\n<!-- ~ start 1-1-1 -->\n'), 'Hi.');
});

test('a comment in the middle of a line goes, and the words around it stay', () => {
    assert.equal(stripStartLine('Hello <!-- ~ start 1-1-1 --> there.'), 'Hello  there.');
    assert.equal(stripStartLine('~ start 1-1-1 <!-- mine -->\nHi', { first: true }), ' <!-- mine -->\nHi');
});

test('other comments and other lines stay byte for byte', () => {
    for (const text of [
        '<!-- a note -->\nHi\n<!-- STORY_SUITE_V2\n<Changes>\n~ time Goldwane 12\n</Changes>\n-->',
        '<!--\nnotes\n~ start 1-1-1\n-->\nHi',
        '<!-- STORY_SUITE_V2\n~ start 1-1-1\n-->',
        '<!-- the ~ start of it -->',
        '~ started to rain.\n~ quest Start | step: go\nShe wrote ~ start on the wall.\n- ~ start of a list',
        '\n\n  Spaced out.  \n\n',
        '',
    ]) assert.equal(stripStartLine(text, { first: true }), text, JSON.stringify(text));
    assert.equal(stripStartLine('\n\nHi\n<!-- keep -->\n'), '\n\nHi\n<!-- keep -->\n');
    assert.equal(stripStartLine('<!-- ~ start 1-1-1 -->\n<!-- keep -->\n  indented'), '<!-- keep -->\n  indented');
    assert.equal(stripStartLine(null, { first: true }), '');
});

test('a start comment that is never closed loses its own line only, in the reader strip and the prompt strip', () => {
    for (const byLine of [false, true]) {
        for (const [text, left] of [
            ['<!-- ~ start never closed\nHi', 'Hi'],
            ['<!-- ~ start 1-1-1 ->\r\n\r\nHi', 'Hi'],
            ['Hi\n  <!--~start 1-1-1\nBye', 'Hi\nBye'],
            ['Hi\n<!-- ~ start 1-1-1', 'Hi'],
            ['Narrator: <!-- ~ start 1-1-1\nHi', 'Narrator: \nHi'],
            ['<|im_start|>assistant\n[INST] <!-- ~ start 1-1-1<|im_end|>\nHi', '<|im_start|>assistant\n[INST] \nHi'],
            ['<!-- ~ start 1-1-1 <!-- ~ start 2-2-2\nHi', 'Hi'],
            ['<!-- ~ started\nHi', '<!-- ~ started\nHi'],
        ]) assert.equal(stripStartLine(text, { byLine }), left, JSON.stringify([byLine, text]));
        assert.equal(stripStartLine('<!--~start-->\nHi', { byLine }), 'Hi');
    }
});

test('the prompt strip never matches a start comment past its line', () => {
    for (const [text, left] of [
        ['<!-- ~ start 1-1-1\nProse.\nThe gate --> the well.', 'Prose.\nThe gate --> the well.'],
        ['<!-- ~ start 1-1-1\nProse.\n<!-- image -->', 'Prose.\n<!-- image -->'],
        ['Card: <!-- hidden\n<!-- ~ start 1-1-1 -->\nProse.', 'Card: <!-- hidden\nProse.'],
        ['x <!-- never closed <!-- ~ start 1-1-1 --> y', 'x <!-- never closed  y'],
    ]) assert.equal(stripStartLine(text, { byLine: true }), left, JSON.stringify(text));
});

test('stripBlock does not strip start lines yet: the prompt paths are as they were', () => {
    const text = '<!-- ~ start 1-1-1 -->\nHi';
    assert.equal(stripBlock(text), text);
});

test('a no-break or ideographic space inside the opener is still a start comment, in both strips', () => {
    for (const sp of [String.fromCodePoint(0xA0), String.fromCodePoint(0x3000)]) for (const byLine of [false, true]) {
        assert.equal(stripStartLine(`<!--${sp}~${sp}start 599-10-01 07:00 | place: Hulkrow -->\nHi`, { byLine }), 'Hi', JSON.stringify([sp, byLine]));
    }
});
