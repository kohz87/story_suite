// codePoints counts what Array.from(text).length counts (surrogate pairs as one, a lone surrogate as one), without the array.
import test from 'node:test';
import assert from 'node:assert/strict';
import { codePoints } from '../../../modules/world/chronicle/days-parts/shared-values.js';

const unit = code => String.fromCharCode(code);

test('codePoints equals Array.from(text).length, pairs, lone halves and non-text included', () => {
    const units = ['a', String.fromCodePoint(0xE9), unit(0xD83D), unit(0xDE00), String.fromCodePoint(0x1F600), String.fromCodePoint(0x1D538), ' ', unit(0xDBFF) + unit(0xDFFF), unit(0xDC00) + unit(0xD800)];
    let seed = 3;
    const rand = n => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed % n; };
    for (let round = 0; round < 2000; round++) {
        let text = '';
        for (let i = rand(12); i > 0; i--) text += units[rand(units.length)];
        assert.equal(codePoints(text), Array.from(text).length, JSON.stringify(text));
    }
    for (const value of [undefined, null, 5, {}, '']) assert.equal(codePoints(value), 0);
});
