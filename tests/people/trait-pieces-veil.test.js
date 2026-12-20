// A veil worn is clothing; hair "like a veil" or "a veil of" hair is the hair (modules/people/appearance/appearance-physical-parts/trait-pieces.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { traitPieces } from '../../modules/people/appearance/appearance-physical-parts/trait-pieces.js';

const hair = text => traitPieces(text).filter(piece => piece.keys.includes('hair')).map(piece => piece.text);

test('hair that falls like a veil, or a veil of hair, is still her hair', () => {
    assert.ok(hair('Silver hair falling like a veil to her waist; grey eyes.').some(text => /silver/i.test(text)));
    assert.ok(hair('A veil of silver hair; grey eyes.').some(text => /silver/i.test(text)));
});

test('a veil she wears is clothing, not her hair', () => {
    assert.deepEqual(hair('Black hair under a white veil.'), []);
});
