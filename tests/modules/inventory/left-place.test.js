// The place a change line names: `left at` on a put-down line, `from` on a gain; matched to the atlas names when one fits.
import test from 'node:test';
import assert from 'node:assert/strict';
import { placeOfLine, placeName } from '../../../modules/inventory/left-place.js';
import { line } from './helpers/fake-ctx.js';

test('placeOfLine reads left at on a minus line and from on a plus line', () => {
    assert.equal(placeOfLine(line('-', 'item', 'Wool blanket', { 'left at': 'the Stray Oar' })), 'Stray Oar');
    assert.equal(placeOfLine(line('+', 'item', 'Wool blanket', { from: 'the Stray Oar' })), 'Stray Oar');
    assert.equal(placeOfLine(line('~', 'item', 'Wool blanket', { 'left at': 'Bluewatch' })), 'Bluewatch');
});

test('placeOfLine is null without the label, and does not read left at on a plus line', () => {
    assert.equal(placeOfLine(line('-', 'item', 'Rope', {})), null);
    assert.equal(placeOfLine(line('+', 'item', 'Rope', { 'left at': 'the Stray Oar' })), null);
});

test('placeName returns the atlas name a written place matches, ignoring case and a leading the', () => {
    const known = ['Stray Oar', 'Bluewatch Village'];
    assert.equal(placeName('the stray oar', known), 'Stray Oar');
    assert.equal(placeName('BLUEWATCH VILLAGE', known), 'Bluewatch Village');
});

test('placeName keeps the written name (cleaned, its article dropped) when no atlas name fits', () => {
    assert.equal(placeName('the Stray Oar', []), 'Stray Oar');
    assert.equal(placeName('  the Hollow  ', ['Stray Oar']), 'Hollow');
});

test('placeName is null for a blank name', () => {
    assert.equal(placeName('   ', ['Stray Oar']), null);
    assert.equal(placeName(undefined), null);
});
